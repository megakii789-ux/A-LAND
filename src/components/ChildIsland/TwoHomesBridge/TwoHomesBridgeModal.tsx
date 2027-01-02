import React, { useEffect, useState, useRef } from 'react';
import {
  Calendar,
  Backpack,
  Heart,
  X,
  Volume2,
  CheckCircle2,
  Clock,
  Sparkles,
  Home,
  ShieldAlert,
  RotateCcw,
  PauseCircle,
  ChevronDown,
  ChevronUp,
  Star,
  HelpCircle,
  Compass,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { sounds } from '../../../utils/sound';
import {
  speechNarrator,
  KaraokeSyncState,
  CompanionVoiceId,
  VOICE_PROFILES,
  COMPANION_TO_VOICE_PROFILE,
} from '../../../utils/speech';
import { ANIMAL_COMPANIONS } from '../../../domain/personalization';
import { COMPANION_AURA_CLASS_MAP } from '../../../domain/companions/CompanionIdentity';
import { LivingStorybookStageOverlay } from '../../../visual-v2/LivingStorybookStageOverlay';
import { LANDMARK_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import { LocationBadgeIllustration } from '../StoryGrove/StoryIllustrations';
import { CompanionAvatarSvg, IslandUiIconSvg } from '../CompanionIcons';
import {
  useModalReliability,
  renderStorybookPageFooter,
  DEFAULT_STORYBOOK_FALLBACK_PORTRAIT
} from '../../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../../common/StorybookStageShell';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../../utils/scrollInteractionGuard';

const BRIDGE_CHAPTER_IDS: readonly TransitionSliceId[] = [
  'SLICE_A_BIDIRECTIONAL_ATTACHMENT',
  'SLICE_B_LOYALTY_CONFLICT',
  'SLICE_C_SPECIFIC_FEAR_OR_CONCERN',
];
import {
  TransitionSliceId,
  TransitionContextMode,
  TransitionFeelingId,
  SpecificFearReasonId,
  TransitionActionId,
  TransitionExperienceState,
  SliceBSortingBubbleId,
  SLICE_B_SORTING_BUBBLES,
  LELE_THIRD_PERSON_STORIES,
  TRANSITION_FIXED_VOICE_LINES,
  TRANSITION_FEELING_OPTIONS,
  SPECIFIC_FEAR_REASONS,
  createInitialTransitionExperienceState,
  toggleTransitionFeeling,
  interactWithSliceAObject,
  interactWithSliceBObject,
  getSliceBSortingStatus,
  investigateSliceCFearReason,
  getAvailableActionsForState,
  executeTransitionAction,
  prepareRetryTransitionAttempt,
  pauseTransitionExperienceVoluntarily,
  getSliceEntrySpeech,
} from '../../../domain/transition/transitionExperienceEngine';
import {
  getProductExperienceMetrics,
  recordTransitionExperienceProgress,
} from '../../../domain/cognitive/productExperienceMetrics';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const WEEK_SCHEDULE_DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;

const COMPANION_ORDER: CompanionVoiceId[] = [
  'guoguo_squirrel',
  'beibei_otter',
  'tiantian_raccoon',
  'qiqi_deer',
];

const SLICE_TABS: Array<{
  id: TransitionSliceId;
  shortTitle: string;
  subtitle: string;
  badge: string;
}> = [
  {
    id: 'SLICE_A_BIDIRECTIONAL_ATTACHMENT',
    shortTitle: '双向不舍',
    subtitle: '两边都想念 · 不用二选一',
    badge: '章回一 · 依恋',
  },
  {
    id: 'SLICE_B_LOYALTY_CONFLICT',
    shortTitle: '忠诚冲突',
    subtitle: '分清真事与猜测 · 不当传话筒',
    badge: '章回二 · 分界',
  },
  {
    id: 'SLICE_C_SPECIFIC_FEAR_OR_CONCERN',
    shortTitle: '具体担忧',
    subtitle: '先查原因 · 安全护盾优先',
    badge: '章回三 · 护盾',
  },
  {
    id: 'ORDINARY_HAPPY_TRANSITION',
    shortTitle: '轻松过桥',
    subtitle: '平常开心出发 · 无需安抚',
    badge: '日常',
  },
];

function hasPriorSavedBridgeProgress(): boolean {
  const m = getProductExperienceMetrics();
  const hasSavedStates =
    m.transitionSliceStatesById && Object.keys(m.transitionSliceStatesById).length > 0;
  return Boolean(
    m.activeTransitionSliceId ||
      hasSavedStates ||
      (m.exploredTransitionSliceIds && m.exploredTransitionSliceIds.length > 0)
  );
}

const NEUTRAL_ENTRY_CHOICES = [
  {
    id: 'ordinary_happy' as const,
    testId: 'bridge-entry-ordinary-happy',
    title: '今天轻松开心',
    subtitle: '平平常常出门小住，带日常小物品出发',
    badge: '轻松日常',
  },
  {
    id: 'dual_attachment' as const,
    testId: 'bridge-entry-dual-attachment',
    title: '有点舍不得',
    subtitle: '舍不得这边，或者同时想念两边',
    badge: '双向不舍',
  },
  {
    id: 'loyalty_conflict' as const,
    testId: 'bridge-entry-loyalty-conflict',
    title: '担心别人的感受',
    subtitle: '在这边开心，但担心另一边大人难过',
    badge: '关系边界',
  },
  {
    id: 'specific_concern' as const,
    testId: 'bridge-entry-specific-concern',
    title: '有些害怕或说不清',
    subtitle: '看看具体原因，也可以先安静坐一会儿',
    badge: '具体担忧',
  },
  {
    id: 'story_mode' as const,
    testId: 'bridge-entry-story-mode',
    title: '想先体验一个小朋友的故事',
    subtitle: '不先说自己的事，看看小刺猬乐乐怎么过桥',
    badge: '故事模式',
  },
];

const BRIDGE_COMFORT_PACK_LINE =
  '随身安心小物件放进小包啦，想带什么、不带什么都由你做主。';
const BRIDGE_LANTERN_GLOW_LINE =
  '拱桥上的暖光小灯点亮啦，温暖地照着脚下的每一步。';

const BRIDGE_COMFORT_SATCHEL_ITEMS = [
  { id: 'plush_doll', label: '柔软小玩偶', emoji: '🧸' },
  { id: 'bedtime_book', label: '睡前故事书', emoji: '📖' },
  { id: 'star_card', label: '星星想念卡', emoji: '🌟' },
  { id: 'warm_towel', label: '温暖小毛巾', emoji: '🧣' },
] as const;

export const TwoHomesBridgeModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const {
    tonightAt,
    daysToNextSwitch,
    packedItems,
    togglePackedItem,
    missNotes,
    addMissNote,
    personalization,
    updatePersonalization,
  } = useApp();

  const [showNeutralEntryGate, setShowNeutralEntryGate] = useState<boolean>(
    () => !hasPriorSavedBridgeProgress()
  );

  // 按 Slice 独立保存状态快照，支持返回、重试与跨情境切换不丢状态（验收反例 #9 & Section IV 中性首次入口）
  const [sliceStatesById, setSliceStatesById] = useState<
    Record<TransitionSliceId, TransitionExperienceState>
  >(() => {
    const hasSaved = hasPriorSavedBridgeProgress();
    const saved = getProductExperienceMetrics().transitionSliceStatesById || {};
    return {
      SLICE_A_BIDIRECTIONAL_ATTACHMENT:
        (saved.SLICE_A_BIDIRECTIONAL_ATTACHMENT as TransitionExperienceState) ||
        createInitialTransitionExperienceState(
          'SLICE_A_BIDIRECTIONAL_ATTACHMENT',
          'own_life_practice',
          !hasSaved
        ),
      SLICE_B_LOYALTY_CONFLICT:
        (saved.SLICE_B_LOYALTY_CONFLICT as TransitionExperienceState) ||
        createInitialTransitionExperienceState('SLICE_B_LOYALTY_CONFLICT'),
      SLICE_C_SPECIFIC_FEAR_OR_CONCERN:
        (saved.SLICE_C_SPECIFIC_FEAR_OR_CONCERN as TransitionExperienceState) ||
        createInitialTransitionExperienceState('SLICE_C_SPECIFIC_FEAR_OR_CONCERN'),
      ORDINARY_HAPPY_TRANSITION:
        (saved.ORDINARY_HAPPY_TRANSITION as TransitionExperienceState) ||
        createInitialTransitionExperienceState('ORDINARY_HAPPY_TRANSITION'),
    };
  });

  const [activeSliceId, setActiveSliceId] = useState<TransitionSliceId>(() => {
    const savedActive = getProductExperienceMetrics().activeTransitionSliceId;
    return savedActive || 'SLICE_A_BIDIRECTIONAL_ATTACHMENT';
  });

  const [showOptionalTools, setShowOptionalTools] = useState<boolean>(false);
  const [optionalToolTab, setOptionalToolTab] = useState<'calendar' | 'ritual' | 'missBox'>(
    'calendar'
  );
  const [calendarViewMode, setCalendarViewMode] = useState<'strip' | 'list'>('strip');
  const [newMissText, setNewMissText] = useState<string>('');
  const [showParentCoRead, setShowParentCoRead] = useState<boolean>(false);
  const [selectedSliceBBubbleId, setSelectedSliceBBubbleId] =
    useState<SliceBSortingBubbleId | null>(null);

  const [isSpeaking, setIsSpeaking] = useState<boolean>(speechNarrator.getSpeaking());
  const [isPaused, setIsPaused] = useState<boolean>(speechNarrator.getIsPaused());
  const [karaoke, setKaraoke] = useState<KaraokeSyncState>(speechNarrator.getKaraokeState());
  const scrollRef = useRef<HTMLDivElement>(null);
  const [ephemeralComfortItems, setEphemeralComfortItems] = useState<string[]>([]);
  const [isBridgeLanternLit, setIsBridgeLanternLit] = useState<boolean>(false);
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
    pageKey: activeSliceId
  });

  const activeCompanion =
    ANIMAL_COMPANIONS[personalization.companionId] || ANIMAL_COMPANIONS.guoguo_squirrel;
  const activeVoiceProfileId =
    COMPANION_TO_VOICE_PROFILE[activeCompanion.id as CompanionVoiceId] || 'playful-buddy';
  const activeVoiceCfg = VOICE_PROFILES[activeVoiceProfileId];

  const currentState =
    sliceStatesById[activeSliceId] ||
    createInitialTransitionExperienceState(activeSliceId);

  useEffect(() => {
    const unsubscribe = speechNarrator.subscribe(() => {
      setIsSpeaking(speechNarrator.getSpeaking());
      setIsPaused(speechNarrator.getIsPaused());
      setKaraoke(speechNarrator.getKaraokeState());
    });
    return unsubscribe;
  }, []);

  // 打开弹窗时：若有既有进度则恢复之前记录（不覆盖孩子此前选择）；若首次打开则播报中性引导语
  useEffect(() => {
    if (!isOpen) {
      setEphemeralComfortItems([]);
      setIsBridgeLanternLit(false);
      return;
    }
    const metrics = getProductExperienceMetrics();
    const hasSaved = hasPriorSavedBridgeProgress();
    let targetSlice = activeSliceId;
    let targetState = currentState;

    if (hasSaved && metrics.transitionSliceStatesById) {
      const savedStates = metrics.transitionSliceStatesById as Partial<
        Record<TransitionSliceId, TransitionExperienceState>
      >;
      const restoredSliceId = metrics.activeTransitionSliceId || activeSliceId;
      const restoredState = savedStates[restoredSliceId];
      if (restoredState) {
        targetSlice = restoredSliceId;
        targetState = restoredState;
        setActiveSliceId(restoredSliceId);
        setSliceStatesById((prev) => ({
          ...prev,
          ...(savedStates as Record<TransitionSliceId, TransitionExperienceState>),
        }));
      }
      setShowNeutralEntryGate(false);
    } else if (!hasSaved) {
      setShowNeutralEntryGate(true);
    }

    speechNarrator.syncWithCompanion(activeCompanion.id);
    speechNarrator.speak(targetState.currentCompanionSpeech, undefined, undefined, {
      speakerId: activeCompanion.id,
      sceneId: `transition_${targetSlice}`,
      emotionTone: targetState.emotionProsodyTone,
    });
  }, [isOpen]);

  // 响应家长清空全域数据：同步复位桥上未持久化内存状态
  useEffect(() => {
    const handleCaregiverWipe = () => {
      setSliceStatesById({
        SLICE_A_BIDIRECTIONAL_ATTACHMENT: createInitialTransitionExperienceState(
          'SLICE_A_BIDIRECTIONAL_ATTACHMENT',
          'own_life_practice',
          true
        ),
        SLICE_B_LOYALTY_CONFLICT: createInitialTransitionExperienceState('SLICE_B_LOYALTY_CONFLICT'),
        SLICE_C_SPECIFIC_FEAR_OR_CONCERN: createInitialTransitionExperienceState('SLICE_C_SPECIFIC_FEAR_OR_CONCERN'),
        ORDINARY_HAPPY_TRANSITION: createInitialTransitionExperienceState('ORDINARY_HAPPY_TRANSITION'),
      });
      setActiveSliceId('SLICE_A_BIDIRECTIONAL_ATTACHMENT');
      setShowNeutralEntryGate(true);
      setSelectedSliceBBubbleId(null);
      setEphemeralComfortItems([]);
      setIsBridgeLanternLit(false);
    };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('qy:caregiver-storage-wiped', handleCaregiverWipe);
    }
    return () => {
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('qy:caregiver-storage-wiped', handleCaregiverWipe);
      }
    };
  }, []);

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

  const speakWithCurrentCompanion = (
    text: string,
    sliceOverride?: TransitionSliceId,
    toneOverride?: TransitionExperienceState['emotionProsodyTone']
  ) => {
    const targetSlice = sliceOverride || activeSliceId;
    const targetTone = toneOverride || currentState.emotionProsodyTone;
    speechNarrator.speak(text, undefined, undefined, {
      speakerId: activeCompanion.id,
      sceneId: `transition_${targetSlice}`,
      emotionTone: targetTone,
    });
  };

  const commitSliceState = (nextState: TransitionExperienceState, speakText?: string) => {
    const targetSlice = nextState.activeSliceId;
    setShowNeutralEntryGate(false);
    setSliceStatesById((prev) => ({
      ...prev,
      [targetSlice]: nextState,
    }));
    if (targetSlice !== activeSliceId) {
      setActiveSliceId(targetSlice);
    }

    const memorySummary = nextState.observedOutcome
      ? `在双向小桥体验了「${SLICE_TABS.find((s) => s.id === targetSlice)?.shortTitle || '出行探索'}」`
      : `正在双向小桥探索「${SLICE_TABS.find((s) => s.id === targetSlice)?.shortTitle || '过桥心情'}」`;

    recordTransitionExperienceProgress(nextState, {
      gameId: 'two_homes_bridge',
      scenarioTitle: SLICE_TABS.find((s) => s.id === targetSlice)?.shortTitle || '双向小桥',
      eventStage: nextState.observedOutcome ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
      childChoiceSummary: memorySummary,
      companionReactionText: nextState.currentCompanionSpeech,
      updatedAt: new Date().toISOString(),
    });

    const lineToSpeak = speakText ?? nextState.currentCompanionSpeech;
    if (lineToSpeak) {
      speakWithCurrentCompanion(lineToSpeak, targetSlice, nextState.emotionProsodyTone);
    }
  };

  const handlePickNeutralEntryChoice = (
    choiceId: (typeof NEUTRAL_ENTRY_CHOICES)[number]['id']
  ) => {
    sounds.playClick();
    setShowNeutralEntryGate(false);

    if (choiceId === 'ordinary_happy') {
      const base =
        sliceStatesById.ORDINARY_HAPPY_TRANSITION ||
        createInitialTransitionExperienceState('ORDINARY_HAPPY_TRANSITION');
      const nextState: TransitionExperienceState = {
        ...base,
        context: 'own_life_practice',
        activeSliceId: 'ORDINARY_HAPPY_TRANSITION',
        feelingSet: ['happy_relaxed_to_go'],
        isAnxietySoothingTriggered: false,
        emotionProsodyTone: 'light-everyday',
        currentCompanionSpeech: TRANSITION_FIXED_VOICE_LINES.ORDINARY_ENTRY,
      };
      commitSliceState(nextState, TRANSITION_FIXED_VOICE_LINES.ORDINARY_ENTRY);
      return;
    }

    if (choiceId === 'dual_attachment') {
      const base =
        sliceStatesById.SLICE_A_BIDIRECTIONAL_ATTACHMENT ||
        createInitialTransitionExperienceState('SLICE_A_BIDIRECTIONAL_ATTACHMENT');
      const nextState: TransitionExperienceState = {
        ...base,
        context: 'own_life_practice',
        activeSliceId: 'SLICE_A_BIDIRECTIONAL_ATTACHMENT',
        feelingSet:
          base.feelingSet.length > 0
            ? base.feelingSet
            : ['miss_current_place', 'look_forward_other_place'],
        relationshipConcern: 'bidirectional_attachment',
        emotionProsodyTone: 'warm-dual-empathy',
        currentCompanionSpeech: TRANSITION_FIXED_VOICE_LINES.SLICE_A_ENTRY,
      };
      commitSliceState(nextState, TRANSITION_FIXED_VOICE_LINES.SLICE_A_ENTRY);
      return;
    }

    if (choiceId === 'loyalty_conflict') {
      const base =
        sliceStatesById.SLICE_B_LOYALTY_CONFLICT ||
        createInitialTransitionExperienceState('SLICE_B_LOYALTY_CONFLICT');
      const nextState: TransitionExperienceState = {
        ...base,
        context: 'own_life_practice',
        activeSliceId: 'SLICE_B_LOYALTY_CONFLICT',
        feelingSet: ['happy_here_worry_other_adult'],
        relationshipConcern: 'worry_other_adult_sad',
        emotionProsodyTone: 'calm-fact-clarity',
        currentCompanionSpeech: TRANSITION_FIXED_VOICE_LINES.SLICE_B_ENTRY,
      };
      commitSliceState(nextState, TRANSITION_FIXED_VOICE_LINES.SLICE_B_ENTRY);
      return;
    }

    if (choiceId === 'specific_concern') {
      const base =
        sliceStatesById.SLICE_C_SPECIFIC_FEAR_OR_CONCERN ||
        createInitialTransitionExperienceState('SLICE_C_SPECIFIC_FEAR_OR_CONCERN');
      const nextState: TransitionExperienceState = {
        ...base,
        context: 'own_life_practice',
        activeSliceId: 'SLICE_C_SPECIFIC_FEAR_OR_CONCERN',
        feelingSet: ['scared_or_uneasy'],
        practicalConcern: 'schedule_uncertainty',
        emotionProsodyTone: 'gentle-inquiry',
        currentCompanionSpeech: TRANSITION_FIXED_VOICE_LINES.SLICE_C_ENTRY,
      };
      commitSliceState(nextState, TRANSITION_FIXED_VOICE_LINES.SLICE_C_ENTRY);
      return;
    }

    if (choiceId === 'story_mode') {
      const nextState: TransitionExperienceState = {
        ...currentState,
        context: 'story_experience',
        emotionProsodyTone: 'light-everyday',
        currentCompanionSpeech: TRANSITION_FIXED_VOICE_LINES.STORY_MODE_ENTRY,
      };
      commitSliceState(nextState, TRANSITION_FIXED_VOICE_LINES.STORY_MODE_ENTRY);
    }
  };

  // 切换伙伴：遵循 V1.1 NarrationSession 规则（朗读中从句首重读，暂停/空闲时不无故自动播报）
  const handleSwitchCompanionInline = (nextCompanionId: CompanionVoiceId) => {
    updatePersonalization({ companionId: nextCompanionId });
    speechNarrator.switchCompanion(nextCompanionId);
  };

  // 切换情境标签（保留各情境独立进度，不串状态 — 满足反例 #9）
  const handleSelectSliceTab = (nextSliceId: TransitionSliceId) => {
    sounds.playClick();
    setShowNeutralEntryGate(false);
    setActiveSliceId(nextSliceId);
    const targetState =
      sliceStatesById[nextSliceId] || createInitialTransitionExperienceState(nextSliceId);
    const speechToPlay =
      targetState.observedOutcome?.companionFeedbackSpeech ||
      (targetState.currentCompanionSpeech === TRANSITION_FIXED_VOICE_LINES.NEUTRAL_FIRST_ENTRY
        ? getSliceEntrySpeech(nextSliceId)
        : targetState.currentCompanionSpeech) ||
      getSliceEntrySpeech(nextSliceId);
    const updatedTarget: TransitionExperienceState = {
      ...targetState,
      currentCompanionSpeech: speechToPlay,
      emotionProsodyTone:
        nextSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT'
          ? 'warm-dual-empathy'
          : targetState.emotionProsodyTone,
    };
    setSliceStatesById((prev) => ({
      ...prev,
      [nextSliceId]: updatedTarget,
    }));
    recordTransitionExperienceProgress(updatedTarget);
    speakWithCurrentCompanion(speechToPlay, nextSliceId, updatedTarget.emotionProsodyTone);
  };

  const handleToggleContextMode = (mode: TransitionContextMode) => {
    sounds.playClick();
    const updated: TransitionExperienceState = {
      ...currentState,
      context: mode,
    };
    commitSliceState(updated, currentState.currentCompanionSpeech);
  };

  const handleToggleFeeling = (feelingId: TransitionFeelingId) => {
    sounds.playClick();
    const nextState = toggleTransitionFeeling(currentState, feelingId, sliceStatesById);
    commitSliceState(nextState, nextState.currentCompanionSpeech);
  };

  const availableActions = getAvailableActionsForState(currentState);

  const isScheduleConfigured = tonightAt !== '尚未设置' && daysToNextSwitch !== null;
  const pairedDestinationLabel =
    tonightAt === '妈妈家'
      ? '爸爸家'
      : tonightAt === '爸爸家'
        ? '妈妈家'
        : tonightAt === '自己家'
          ? '长辈家/另一边'
          : '自己家';
  const spokenTonightSchedule = isScheduleConfigured
    ? `今晚住在${tonightAt}。还有${daysToNextSwitch}个晚上去${pairedDestinationLabel}。`
    : '大人还没有设置今晚的出行或小住日程，需要时可以请大人在家长区填写。';

  const activeWeekSchedule = (() => {
    const jsDay = new Date().getDay();
    const todayIndex = jsDay === 0 ? 6 : jsDay - 1;
    const isParentPair = tonightAt === '妈妈家' || tonightAt === '爸爸家';
    const firstLabel = isParentPair ? '妈妈家' : '自己家';
    const secondLabel = isParentPair ? '爸爸家' : '长辈家/另一边';
    return WEEK_SCHEDULE_DAYS.map((day, idx) => ({
      day,
      home: idx < 4 ? firstLabel : secondLabel,
      isToday: idx === todayIndex,
    }));
  })();

  const PACKING_CANDIDATES = [
    { text: '熟悉的小熊玩偶', emoji: '🧸' },
    { text: '常读的故事绘本', emoji: '📖' },
    { text: '彩色水彩画笔', emoji: '🎨' },
    { text: '自己的小水杯', emoji: '🥛' },
    { text: '睡前小毯子或小夜灯', emoji: '🛌' },
  ];

  const handleSendMiss = () => {
    if (!newMissText.trim()) return;
    sounds.playBell();
    addMissNote(newMissText.trim());
    setNewMissText('');
  };

  const activeSubtitleText =
    isSpeaking && karaoke.fullText
      ? karaoke.fullText
      : currentState.currentCompanionSpeech;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="双向小桥"
      data-testid="two-homes-bridge-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto"
    >
      <div
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        className="qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal border-2 border-[#8AAEC3]/85 rounded-[32px] max-w-3xl w-full shadow-2xl relative my-auto transition-all duration-200 text-[#2A2622] max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* 顶部固定标题与关闭按钮（Row 1 + Row 2 防孤字/防挤压） */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[#8AAEC3]/30 bg-[#FAF7F0]/90">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="qy-3d-standee w-10 h-10 sm:w-13 sm:h-13 rounded-2xl bg-[#EAF1F5] text-[#234358] flex items-center justify-center p-1 shadow-inner shrink-0 border border-[#8AAEC3]">
              <LocationBadgeIllustration type="bridge" className="w-full h-full" />
            </div>
            <div className="flex-1 min-w-0">
              <span
                data-testid="v2-bridge-header-pinyin"
                className="text-xs font-bold text-[#3A6D8C] tracking-wide block leading-none mb-0.5 truncate"
              >
                {LANDMARK_PINYIN_LEXICON.bridge.pinyin}
              </span>
              <h3 className="text-[17px] sm:text-2xl font-black text-[#2A2622] leading-snug">
                <span className="inline-block">双向小桥 ·</span>{' '}
                <span className="inline-block">出行与小住心情</span>
              </h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="transition-speak-entry-btn"
                onClick={() =>
                  speakWithCurrentCompanion(TRANSITION_FIXED_VOICE_LINES.ENTRY_GREETING)
                }
                className="qy-3d-clay-pill focus-visible:ring-4 focus-visible:ring-[#8AAEC3] p-2 sm:px-3.5 sm:py-1.5 rounded-xl bg-[#EAF1F5] hover:bg-[#DCE8EE] text-[#234358] border border-[#8AAEC3] text-xs font-black min-h-[56px] min-w-[56px] flex items-center justify-center gap-1 transition-all cursor-pointer shrink-0"
                aria-label="听一听双向小桥介绍"
              >
                <Volume2 className="w-5 h-5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">听引导</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="qy-3d-clay-pill focus-visible:ring-4 focus-visible:ring-[#8AAEC3] text-[#5B5248] hover:text-[#2A2622] p-2 rounded-full bg-[#FAF7F0] hover:bg-[#EAF1F5] border border-[#8AAEC3]/60 transition-all cursor-pointer min-w-[56px] min-h-[56px] flex items-center justify-center shrink-0"
                aria-label="离开双向小桥"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#5B5248] font-medium mt-1.5 leading-snug">
            换地方住不一定都会害怕：可以同时想念两边、分清事实与猜测、调查具体担忧，也可以轻松过桥。
          </p>
        </div>

        {/* 主体可滚动内容区 */}
        <div
          ref={scrollRef}
          className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 pt-3 sm:pt-4 pb-6 space-y-3"
        >

        {/* 双向小桥专属 3D 溪流双岸花桥与安心小背包动态绘本舞台 + 防挤压外置图注条 */}
        <div
          data-testid="v2-modal-scene-stage-bridge"
          data-3d-stage="true"
          data-diorama-depth="deep"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={(e) => handleStagePointer('hero', 4.5, e)}
          onPointerMove={(e) => handleStagePointer('hero', 4.5, e)}
          onPointerUp={resetStagePointer}
          onPointerCancel={resetStagePointer}
          onPointerLeave={resetStagePointer}
          className="qy-3d-diorama-stage touch-pan-y rounded-[26px] overflow-hidden border-1.5 border-[#8AAEC3]/85 shadow-md bg-[#FAF7F0]"
        >
          <div className="qy-3d-diorama-plane relative" style={getPlaneStyle('hero')}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
              <div className="qy-3d-specular" style={getSpecularStyle('hero')} />
            </div>
            <div className="relative w-full aspect-[16/9] max-h-36 sm:max-h-48 overflow-hidden rounded-t-[24px]">
              <div
                aria-hidden="true"
                style={{
                  backgroundImage: "url('/visual-v2/scene-stage/scene_two_homes_bridge.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center center',
                }}
                className="qy-3d-backdrop absolute inset-0 qy-scene-breathe"
              />
              <LivingStorybookStageOverlay theme="empathy_bridge" compact={true} mode="ambient-only" />
            </div>
            <div className="qy-3d-foreground relative z-10 flex flex-wrap items-center justify-center sm:justify-between gap-1.5 px-3 py-2 bg-[#FAF7F0]/95 border-t border-[#8AAEC3]/50 text-xs font-black text-[#2A2622]">
              <span className="qy-3d-clay-pill px-3 py-0.5 rounded-full bg-[#F6ECE8] border border-[#C98E80]/80 text-[#6D342B] shadow-2xs">
                🏡 左岸花园暖屋
              </span>
              <span className="qy-3d-clay-pill px-3 py-0.5 rounded-full bg-[#F8F0DF] border border-[#CFA66B]/80 text-[#5A3F1B] shadow-2xs">
                🌉 鲜花木拱桥 · 小背包与想念盒
              </span>
              <span className="qy-3d-clay-pill px-3 py-0.5 rounded-full bg-[#EAF1F5] border border-[#8AAEC3]/80 text-[#234358] shadow-2xs">
                ⛵ 右岸海湾暖屋
              </span>
            </div>
          </div>
        </div>

        {/* 四伙伴全域声音与字幕同步栏 */}
        <div
          data-testid="transition-companion-bar"
          data-companion-id={activeCompanion.id}
          data-voice-profile={activeVoiceProfileId}
          className={`qy-glass-wood qy-3d-book-stack p-2.5 sm:p-3 rounded-2xl border-1.5 space-y-2 ${COMPANION_AURA_CLASS_MAP[activeCompanion.id] || activeCompanion.themeColorBorder}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="qy-3d-standee w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#FAF7F0] flex items-center justify-center border-2 border-[#CFA66B] shrink-0 p-0.5"
              >
                <CompanionAvatarSvg companionId={activeCompanion.id} className="w-8 h-8 sm:w-9 sm:h-9" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    data-testid="transition-companion-name"
                    className="text-xs sm:text-sm font-black text-[#2A2622]"
                  >
                    {activeCompanion.name}陪你过桥
                  </span>
                  <span
                    data-testid="transition-voice-badge"
                    data-neural-voice-id={activeVoiceCfg.neuralVoiceId}
                    className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B]"
                  >
                    {activeVoiceCfg.companionName} · 温暖伴读
                    <span className="sr-only"> {activeVoiceCfg.neuralVoiceId}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* 场景内一键切换四伙伴 */}
            <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5 shrink-0" aria-label="切换陪伴角色">
              {COMPANION_ORDER.map((compId) => {
                const comp = ANIMAL_COMPANIONS[compId];
                const isSelected = compId === activeCompanion.id;
                return (
                  <button
                    key={compId}
                    type="button"
                    data-testid={`transition-companion-switch-${compId}`}
                    onClick={() => handleSwitchCompanionInline(compId)}
                    className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-2 sm:px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center justify-center ${
                      isSelected
                        ? 'bg-[#3A6D8C] text-[#FAF7F0] border-[#234358] shadow-2xs'
                        : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0] hover:bg-[#EAF1F5]'
                    }`}
                  >
                    {comp.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 实时同步字幕栏 */}
          <div
            data-testid="transition-companion-subtitle"
            className="px-3 py-2 rounded-xl bg-[#FAF7F0]/90 border border-[#CBBBA0]/75 text-xs sm:text-sm font-bold text-[#2A2622] leading-snug flex items-center justify-between gap-2"
          >
            <span className="flex-1">{activeSubtitleText}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {isSpeaking && (
                <button
                  type="button"
                  data-testid="transition-pause-resume-speech"
                  onClick={() => {
                    sounds.playClick();
                    if (isPaused) {
                      speechNarrator.resume();
                    } else {
                      speechNarrator.pause();
                    }
                  }}
                  className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3 py-1.5 rounded-2xl bg-[#EAF1F5] hover:bg-[#DAE8F0] text-[#234358] border border-[#8AAEC3] text-xs font-black shrink-0 flex items-center justify-center gap-1 cursor-pointer"
                  aria-label={isPaused ? '继续朗读' : '暂停朗读'}
                >
                  <span>{isPaused ? '▶ 继续' : '⏸ 暂停'}</span>
                </button>
              )}
              <button
                type="button"
                data-testid="transition-replay-current-speech"
                onClick={() => speakWithCurrentCompanion(currentState.currentCompanionSpeech)}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3 py-1.5 rounded-2xl bg-[#FAF7F0] hover:bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B] text-xs font-black shrink-0 flex items-center justify-center gap-1 cursor-pointer"
                aria-label="重听当前伙伴语音"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>重听</span>
              </button>
            </div>
          </div>
        </div>

        {/* V1.1 Section IV: 双向小桥中性首次入口（进入时不直接默认“同时舍不得这边并期待那边”） */}
        {showNeutralEntryGate ? (
          <div
            data-testid="bridge-neutral-entry-gate"
            className="qy-glass-wood qy-3d-book-stack p-3.5 sm:p-4 rounded-2xl border-2 border-[#8EB296] shadow-xs space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <span className="text-xs sm:text-sm font-black text-[#254A33]">
                  🌈 今天来到双向小桥，你想从哪里开始？（不预设任何感受）
                </span>
                <p className="text-xs text-[#5B5248] font-medium mt-0.5">
                  你可以轻松过桥、聊聊不舍、分清大人感受、看看具体担心，或者先听一个小朋友的故事。
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              {NEUTRAL_ENTRY_CHOICES.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={choice.testId}
                  onClick={() => handlePickNeutralEntryChoice(choice.id)}
                  className="qy-3d-wood-tile min-h-[56px] p-2.5 rounded-2xl border-1.5 border-[#8EB296]/80 bg-[#FAF7F0] hover:bg-[#EBF2EA] hover:border-[#3B6E4C] text-left transition-all cursor-pointer flex flex-col justify-between shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs sm:text-sm font-black text-[#2A2622]">
                      {choice.title}
                    </span>
                    <span className="text-xs font-extrabold px-1.5 py-0.5 rounded-full bg-[#EBF2EA] text-[#254A33] border border-[#8EB296]/60 shrink-0">
                      {choice.badge}
                    </span>
                  </div>
                  <span className="text-xs text-[#5B5248] font-medium leading-tight mt-1">
                    {choice.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            data-testid="bridge-restored-progress-banner"
            className="px-3.5 py-2.5 rounded-2xl qy-glass-wood qy-3d-book-stack border border-[#8EB296]/80 flex items-center justify-between gap-2 flex-wrap text-xs"
          >
            <span className="font-bold text-[#254A33]">
              ✨ 已为你保留当前探索状态：{SLICE_TABS.find((t) => t.id === activeSliceId)?.shortTitle}
              {currentState.context === 'story_experience' ? '（小刺猬乐乐·故事体验模式）' : ''}
            </span>
            <button
              type="button"
              data-testid="bridge-reopen-neutral-entry-btn"
              onClick={() => {
                sounds.playClick();
                setShowNeutralEntryGate(true);
              }}
              className="qy-3d-clay-pill px-3.5 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#EBF2EA] text-[#254A33] border border-[#8EB296] font-black text-xs cursor-pointer min-h-[56px] min-w-[56px]"
            >
              切换首次入口选项
            </button>
          </div>
        )}

        {/* Step 1: 多维感受共存选择条（支持同时选多个，绝不强制单选 — 反例 #1 & #2） */}
        <div
          data-testid="transition-feeling-bar"
          className="qy-glass-wood qy-3d-book-stack p-3 sm:p-4 rounded-2xl border border-[#CBBBA0]/85 shadow-2xs space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs sm:text-sm font-black text-[#2A2622]">
              ① 现在有什么感觉？（可多选共存，也可以不选）
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="transition-context-own_life_practice"
                onClick={() => handleToggleContextMode('own_life_practice')}
                className={`${
                  currentState.context === 'own_life_practice'
                    ? 'bg-[#3A6D8C] text-[#FAF7F0] border-[#234358]'
                    : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                } qy-3d-clay-pill min-h-[56px] px-3.5 py-2 rounded-2xl text-xs font-black border cursor-pointer`}
              >
                我的生活练习
              </button>
              <button
                type="button"
                data-testid="transition-context-story_experience"
                onClick={() => handleToggleContextMode('story_experience')}
                className={`${
                  currentState.context === 'story_experience'
                    ? 'bg-[#3A6D8C] text-[#FAF7F0] border-[#234358]'
                    : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                } qy-3d-clay-pill min-h-[56px] px-3.5 py-2 rounded-2xl text-xs font-black border cursor-pointer`}
              >
                小刺猬乐乐的故事
              </button>
            </div>
          </div>

          {/* Sprint 4.3 第二阶段：真实第三人称角色「小刺猬乐乐」的故事事件与情境舞台 */}
          {currentState.context === 'story_experience' && (
            <div
              data-testid="lele-third-person-story-card"
              data-character-name={LELE_THIRD_PERSON_STORIES[activeSliceId].characterName}
              className="qy-3d-book-stack p-3.5 rounded-2xl bg-[#EAF1F5] border-2 border-[#8AAEC3] space-y-1.5 text-[#2A2622]"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  data-testid="lele-story-character-badge"
                  className="inline-flex items-center gap-1.5 text-xs font-black px-2.5 py-1 rounded-full bg-[#3A6D8C] text-[#FAF7F0]"
                >
                  <img
                    src="/visual-v2/storybook-v6/lele_hedgehog.webp"
                    alt="小刺猬乐乐"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied === 'true') return;
                      img.dataset.fallbackApplied = 'true';
                      img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                    }}
                    className="qy-3d-standee w-7 h-7 rounded-full object-contain bg-[#FAF7F0] shrink-0"
                  />
                  <span>{LELE_THIRD_PERSON_STORIES[activeSliceId].characterRoleLabel}</span>
                </span>
                <span
                  data-testid="lele-story-chapter-title"
                  className="text-xs sm:text-sm font-black text-[#234358]"
                >
                  {LELE_THIRD_PERSON_STORIES[activeSliceId].chapterTitle}
                </span>
              </div>
              <p
                data-testid="lele-story-event-text"
                className="text-xs sm:text-sm font-bold text-[#2A2622] leading-relaxed"
              >
                📖 故事事件：{LELE_THIRD_PERSON_STORIES[activeSliceId].storyEvent}
              </p>
              <p className="text-xs font-extrabold text-[#234358]">
                💡 {LELE_THIRD_PERSON_STORIES[activeSliceId].storyQuestionPrompt}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {TRANSITION_FEELING_OPTIONS.map((opt) => {
              const active = currentState.feelingSet.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`feeling-chip-${opt.id}`}
                  aria-pressed={active}
                  onClick={() => handleToggleFeeling(opt.id)}
                  className={`qy-3d-clay-pill min-h-[56px] px-3.5 py-2 rounded-2xl text-xs font-black border transition-all cursor-pointer flex items-center gap-1 ${
                    active
                      ? 'bg-[#C2813B] text-[#FAF7F0] border-[#8C6239] shadow-2xs'
                      : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0] hover:border-[#CFA66B]'
                  }`}
                >
                  <span>{active ? '✓' : '+'}</span>
                  <span>{opt.shortTag}</span>
                </button>
              );
            })}
          </div>

          {currentState.feelingSet.includes('miss_current_place') &&
            currentState.feelingSet.includes('look_forward_other_place') && (
              <div
                data-testid="dual-feelings-coexist-badge"
                className="px-3 py-1.5 rounded-xl bg-[#EBF2EA] border border-[#8EB296] text-[#254A33] text-xs font-bold"
              >
                🌟 已同时保留「不舍得这边」与「也期待那边」两种感受，不需要二选一！
              </div>
            )}
        </div>

        {/* 情境分支切换栏 (3 个完整 Vertical Slices + 轻松日常过桥) */}
        <div
          role="tablist"
          aria-label="过桥情境体验分支"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {SLICE_TABS.map((item) => {
            const isSelected = activeSliceId === item.id;
            const sliceState = sliceStatesById[item.id];
            const hasDone = Boolean(sliceState?.observedOutcome);
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`transition-slice-tab-${item.id}`}
                onClick={() => handleSelectSliceTab(item.id)}
                className={`qy-3d-wood-tile min-h-[56px] p-2.5 rounded-2xl border-2 text-left cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#EBF2EA] text-[#254A33] border-[#3B6E4C] shadow-xs'
                    : 'qy-glass-wood text-[#2A2622] border-[#CBBBA0] hover:border-[#8EB296]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs sm:text-sm font-black">{item.shortTitle}</span>
                  <span
                    className={`text-xs font-extrabold px-1.5 py-0.5 rounded-full ${
                      isSelected
                        ? 'bg-[#3B6E4C] text-[#FAF7F0]'
                        : hasDone
                          ? 'bg-[#DCEBD9] text-[#254A33]'
                          : 'bg-[#EFECE5] text-[#5B5248]'
                    }`}
                  >
                    {hasDone ? '已体验' : item.badge}
                  </span>
                </div>
                <span
                  className={`text-xs leading-tight line-clamp-1 ${
                    isSelected ? 'text-[#254A33] font-bold' : 'text-[#6C6359]'
                  }`}
                >
                  {item.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* ================= 核心交互舞台：多平面 3D 溪流花桥 Diorama ================= */}
        <div
          data-testid="transition-interactive-svg-stage"
          data-3d-stage="true"
          data-diorama-depth="deep"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={(e) => handleStagePointer('bridge-stage', 4.5, e)}
          onPointerMove={(e) => handleStagePointer('bridge-stage', 4.5, e)}
          onPointerUp={resetStagePointer}
          onPointerCancel={resetStagePointer}
          onPointerLeave={resetStagePointer}
          className="qy-glass-wood qy-3d-diorama-stage touch-pan-y rounded-3xl border-2 border-[#8EB296] shadow-sm overflow-hidden p-3 sm:p-4"
        >
          <div className="qy-3d-diorama-plane relative space-y-3" style={getPlaneStyle('bridge-stage')}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
              <div className="qy-3d-specular" style={getSpecularStyle('bridge-stage')} />
            </div>

            {/* 立体多平面溪流花桥视觉画布：远山背景层 -> 溪桥中景层 -> 星灯交互前景层 */}
            <div className="relative rounded-2xl overflow-hidden bg-linear-to-b from-[#EAF1F5] via-[#F2F6EE] to-[#F8F0DF] border border-[#8EB296]/80">
              <div
                aria-hidden="true"
                className="qy-3d-backdrop pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-[#DCEAF2]/65 to-transparent"
              />
              <div className="qy-3d-midground relative z-10">
                <svg
                  viewBox="0 0 680 230"
                  className="w-full h-44 sm:h-52 block select-none"
                  role="img"
                  aria-label="双向桥与两个生活地点互动场景"
                >
              {/* 远山层次与柔光天际 */}
              <path
                d="M0 154 Q110 105 245 148 T500 138 T680 156 L680 230 L0 230 Z"
                fill="#E3EFE4"
                opacity="0.72"
              />
              <path
                d="M0 170 Q120 115 250 165 T520 155 T680 170 L680 230 L0 230 Z"
                fill="#CCE3CE"
                opacity="0.78"
              />
              {/* 溪流与波光 */}
              <path
                d="M210 175 Q340 160 470 175 L510 230 L170 230 Z"
                fill="#9BC2D8"
                opacity="0.78"
              />
              <path d="M 275 198 Q 340 192 405 198" fill="none" stroke="#FAF7F0" strokeWidth="2.2" strokeLinecap="round" opacity="0.82" />
              <path d="M 250 214 Q 340 207 430 214" fill="none" stroke="#FAF7F0" strokeWidth="2" strokeLinecap="round" opacity="0.65" />

              {/* 左岸生活地点（现在住的地方：暖阳陶土烟囱与暖窗） */}
              <g
                role={activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' ? 'button' : undefined}
                tabIndex={activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' ? 0 : undefined}
                aria-label={activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' ? '点亮左岸温暖小屋的星灯' : undefined}
                onClick={() => {
                  if (activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT') {
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'TOGGLE_WEST_STAR' })
                    );
                  }
                }}
                onKeyDown={(e) => {
                  if (
                    activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' &&
                    (e.key === 'Enter' || e.key === ' ')
                  ) {
                    e.preventDefault();
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'TOGGLE_WEST_STAR' })
                    );
                  }
                }}
                className={
                  activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' ? 'cursor-pointer' : ''
                }
              >
                <rect x="12" y="34" width="146" height="148" fill="transparent" pointerEvents="all" />
                <rect x="116" y="42" width="14" height="24" rx="3" fill="#B85F52" stroke="#6D342B" strokeWidth="2" />
                <circle cx="124" cy="34" r="3" fill="#FAF7F0" opacity="0.8" />
                <rect x="28" y="96" width="112" height="76" rx="12" fill="#F8F0DF" stroke="#C2813B" strokeWidth="3" />
                <polygon points="18,98 84,52 150,98" fill="#DFB468" stroke="#8C6239" strokeWidth="3" />
                <rect x="68" y="128" width="32" height="44" rx="6" fill="#8C6239" />
                <rect x="38" y="130" width="18" height="18" rx="3" fill="#F0D59B" stroke="#8C6239" strokeWidth="1.5" />
              </g>

              {/* 右岸生活地点（另一边住处：靛蓝暖窗夜灯） */}
              <g
                role={activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' ? 'button' : undefined}
                tabIndex={activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' ? 0 : undefined}
                aria-label={activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' ? '点亮右岸海湾小屋的星灯' : undefined}
                onClick={() => {
                  if (activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT') {
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'TOGGLE_EAST_STAR' })
                    );
                  }
                }}
                onKeyDown={(e) => {
                  if (
                    activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' &&
                    (e.key === 'Enter' || e.key === ' ')
                  ) {
                    e.preventDefault();
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'TOGGLE_EAST_STAR' })
                    );
                  }
                }}
                className={
                  activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' ? 'cursor-pointer' : ''
                }
              >
                <rect x="522" y="34" width="146" height="148" fill="transparent" pointerEvents="all" />
                <rect x="550" y="42" width="14" height="24" rx="3" fill="#3A6D8C" stroke="#234358" strokeWidth="2" />
                <rect
                  x="540"
                  y="96"
                  width="112"
                  height="76"
                  rx="12"
                  fill={
                    currentState.interactiveObjects.placeAttitude ===
                    'dislike_or_unadapted_to_one_place'
                      ? '#EFECE5'
                      : '#EAF1F5'
                  }
                  stroke="#3A6D8C"
                  strokeWidth="3"
                />
                <polygon points="530,98 596,52 662,98" fill="#7EA6BF" stroke="#234358" strokeWidth="3" />
                <rect
                  x="580"
                  y="128"
                  width="32"
                  height="44"
                  rx="6"
                  fill={
                    currentState.interactiveObjects.tappedNightlight ? '#F0D59B' : '#234358'
                  }
                />
                <rect x="622" y="130" width="18" height="18" rx="3" fill={currentState.interactiveObjects.eastStarLit ? '#F0D59B' : '#DAE8F0'} stroke="#234358" strokeWidth="1.5" />
              </g>

              {/* 中央木拱桥与护栏灯柱 */}
              {isBridgeLanternLit ? (
                <g data-testid="bridge-svg-lantern-halos">
                  <circle cx="210" cy="116" r="14" fill="#F0D59B" opacity="0.52" />
                  <circle cx="470" cy="116" r="14" fill="#F0D59B" opacity="0.52" />
                </g>
              ) : null}
              <line x1="210" y1="118" x2="210" y2="146" stroke="#7A5423" strokeWidth="4" strokeLinecap="round" />
              <circle
                cx="210"
                cy="116"
                r={isBridgeLanternLit ? '6.5' : '5'}
                fill={isBridgeLanternLit ? '#FBE39E' : '#F0D59B'}
                stroke="#C2813B"
                strokeWidth="1.6"
              />
              <line x1="470" y1="118" x2="470" y2="146" stroke="#7A5423" strokeWidth="4" strokeLinecap="round" />
              <circle
                cx="470"
                cy="116"
                r={isBridgeLanternLit ? '6.5' : '5'}
                fill={isBridgeLanternLit ? '#FBE39E' : '#F0D59B'}
                stroke="#C2813B"
                strokeWidth="1.6"
              />
              <path
                d="M150 172 Q340 96 530 172"
                fill="none"
                stroke="#8C5D32"
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                d="M162 152 Q340 80 518 152"
                fill="none"
                stroke="#CFA66B"
                strokeWidth="5"
                strokeDasharray="10 6"
              />

              {/* 桥面慢步石 */}
              <circle
                cx="265"
                cy="142"
                r="11"
                fill={
                  currentState.interactiveObjects.bridgePaceMode === 'slow_pause'
                    ? '#FBBF24'
                    : '#FDE68A'
                }
                stroke="#92400E"
                strokeWidth="2"
              />
              <circle
                cx="340"
                cy="132"
                r="12"
                fill={
                  currentState.interactiveObjects.bridgePaceMode
                    ? '#34D399'
                    : '#FDE68A'
                }
                stroke="#065F46"
                strokeWidth="2"
              />
              <circle
                cx="415"
                cy="142"
                r="11"
                fill={
                  currentState.interactiveObjects.bridgePaceMode === 'steady_walk'
                    ? '#38BDF8'
                    : '#FDE68A'
                }
                stroke="#92400E"
                strokeWidth="2"
              />

              {/* Sprint 4.3 P0 修复：双星同时亮起矢量连线（无缩小 SVG text，标签改用 >=12px HTML 浮层） */}
              {activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' &&
                currentState.interactiveObjects.westStarLit &&
                currentState.interactiveObjects.eastStarLit && (
                  <line
                    x1="210"
                    y1="42"
                    x2="470"
                    y2="42"
                    stroke="#F59E0B"
                    strokeWidth="3"
                    strokeDasharray="6 4"
                  />
                )}
            </svg>
              </div>

            {/* 顶部真实 >=12 CSS px 交互徽章与提示浮层（.qy-3d-foreground，>=56×56 触控契约 + 减动效） */}
            <div className="qy-3d-foreground relative z-20 p-2.5 sm:px-3.5 sm:py-2.5 bg-[#FAF7F0]/90 border-t border-[#8EB296]/50 flex items-center justify-between flex-wrap gap-2">
              <button
                type="button"
                data-testid="svg-west-home-btn"
                onClick={() => {
                  if (activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT') {
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'TOGGLE_WEST_STAR' })
                    );
                  }
                }}
                className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-2xl bg-[#F8F0DF] border border-[#C2813B] text-xs font-bold text-[#5A3F1B] inline-flex items-center justify-center cursor-pointer motion-reduce:transition-none"
              >
                🏡 这边住处
              </button>

              {activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' && (
                <div className="flex items-center flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    data-testid="svg-west-star-btn"
                    onClick={() =>
                      commitSliceState(
                        interactWithSliceAObject(currentState, { type: 'TOGGLE_WEST_STAR' })
                      )
                    }
                    className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-4 py-2 rounded-2xl border-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors motion-reduce:transition-none inline-flex items-center justify-center ${
                      currentState.interactiveObjects.westStarLit
                        ? 'bg-[#FDE047] border-[#D97706] text-[#78350F]'
                        : 'bg-[#FAF7F0] border-[#D97706] text-[#78350F]'
                    }`}
                  >
                    {currentState.interactiveObjects.westStarLit ? '★ 念这边' : '☆ 念这边'}
                  </button>
                  {currentState.interactiveObjects.westStarLit &&
                    currentState.interactiveObjects.eastStarLit && (
                      <span
                        data-testid="svg-dual-stars-connected"
                        className="qy-3d-clay-pill px-3 py-1.5 rounded-full bg-[#FEF3C7] border border-[#F59E0B] text-xs font-bold text-[#92400E]"
                      >
                        双星同亮·免二选一
                      </span>
                    )}
                  <button
                    type="button"
                    data-testid="svg-east-star-btn"
                    onClick={() =>
                      commitSliceState(
                        interactWithSliceAObject(currentState, { type: 'TOGGLE_EAST_STAR' })
                      )
                    }
                    className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-4 py-2 rounded-2xl border-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors motion-reduce:transition-none inline-flex items-center justify-center ${
                      currentState.interactiveObjects.eastStarLit
                        ? 'bg-[#7DD3FC] border-[#0284C7] text-[#0C4A6E]'
                        : 'bg-[#FAF7F0] border-[#0284C7] text-[#0C4A6E]'
                    }`}
                  >
                    {currentState.interactiveObjects.eastStarLit ? '★ 盼那边' : '☆ 盼那边'}
                  </button>
                </div>
              )}

              {activeSliceId === 'SLICE_B_LOYALTY_CONFLICT' && (
                <span
                  className={`px-3 py-1.5 rounded-full border-2 text-xs font-bold ${
                    currentState.interactiveObjects.responsibilityFenceRaised
                      ? 'bg-[#DCFCE7] border-[#0D9488] text-[#134E4A]'
                      : 'bg-[#FEF9C3] border-[#0D9488] text-[#134E4A]'
                  }`}
                >
                  {currentState.interactiveObjects.responsibilityFenceRaised
                    ? '🛡️ 责任围栏已立：大人的事归大人'
                    : '🔍 分界镜：区分已知事实 vs 心里猜测'}
                </span>
              )}

              {activeSliceId === 'SLICE_C_SPECIFIC_FEAR_OR_CONCERN' && (
                <span
                  className={`px-3 py-1.5 rounded-full border-2 text-xs font-bold ${
                    currentState.safetyConcern === 'specific_person_or_harm_behavior'
                      ? 'bg-[#FFE4E6] border-[#E11D48] text-[#881337]'
                      : 'bg-[#E0F2FE] border-[#0284C7] text-[#0C4A6E]'
                  }`}
                >
                  {currentState.safetyConcern === 'specific_person_or_harm_behavior'
                    ? '🛡️ 安全保护护盾开启：停用普通出行仪式'
                    : '🧭 先点下方路标查清具体原因（或暂不回答）'}
                </span>
              )}

              <button
                type="button"
                data-testid="svg-east-home-btn"
                onClick={() => {
                  if (activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT') {
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'TOGGLE_EAST_STAR' })
                    );
                  }
                }}
                className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-2xl bg-[#EAF1F5] border border-[#3A6D8C] text-xs font-bold text-[#234358] inline-flex items-center justify-center cursor-pointer motion-reduce:transition-none"
              >
                ⛵ 另一边住处
              </button>
            </div>
          </div>

          {/* ================= SLICE A 专属触控交互区：双向不舍 ================= */}
          {activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT' && (
            <div data-testid="slice-a-interactive-panel" className="space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-1.5">
                <span className="text-xs sm:text-sm font-black text-[var(--qy-moss-ink)]">
                  ② 点点星星、桥面和小背包，试试同时安放两边的想念：
                </span>
                <span className="text-xs font-bold text-[var(--qy-moss-ink)] bg-[var(--qy-moss-bg)] px-2.5 py-0.5 rounded-full border border-[var(--qy-moss-border)]">
                  不需要二选一 · 允许不抱抱不写信
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  data-testid="slice-a-west-star"
                  aria-pressed={currentState.interactiveObjects.westStarLit}
                  onClick={() => {
                    sounds.playClick();
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'TOGGLE_WEST_STAR' })
                    );
                  }}
                  className={`min-h-[56px] min-w-[56px] p-2.5 rounded-2xl border-2 text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    currentState.interactiveObjects.westStarLit
                      ? 'bg-[var(--qy-ochre-bg)] text-[#2A2622] border-[#C2813B] shadow-xs'
                      : 'bg-[var(--qy-paper-cream-0)] text-[#463E35] border-[var(--qy-ochre-border)] hover:bg-[var(--qy-ochre-bg)]'
                  }`}
                >
                  <Star className="w-4 h-4 shrink-0" />
                  <span>点亮左岸想念星</span>
                </button>

                <button
                  type="button"
                  data-testid="slice-a-east-star"
                  aria-pressed={currentState.interactiveObjects.eastStarLit}
                  onClick={() => {
                    sounds.playClick();
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'TOGGLE_EAST_STAR' })
                    );
                  }}
                  className={`min-h-[56px] min-w-[56px] p-2.5 rounded-2xl border-2 text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    currentState.interactiveObjects.eastStarLit
                      ? 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border-[#3A6D8C] shadow-xs'
                      : 'bg-[var(--qy-paper-cream-0)] text-[#463E35] border-[var(--qy-twilight-border)] hover:bg-[var(--qy-twilight-bg)]'
                  }`}
                >
                  <Star className="w-4 h-4 shrink-0" />
                  <span>点亮右岸期待星</span>
                </button>

                <button
                  type="button"
                  data-testid="slice-a-light-both-stars"
                  onClick={() => {
                    sounds.playClick();
                    commitSliceState(
                      interactWithSliceAObject(currentState, { type: 'LIGHT_BOTH_STARS' })
                    );
                  }}
                  className="col-span-2 sm:col-span-1 min-h-[56px] min-w-[56px] p-2.5 rounded-2xl border-2 bg-[var(--qy-moss-bg)] hover:bg-[#DCE9DB] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)] text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4 text-[var(--qy-moss-ink)] shrink-0" />
                  <span>两颗星同时亮起</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  data-testid="slice-a-stepping-stones"
                  onClick={() => {
                    sounds.playWoodLatch?.();
                    commitSliceState(
                      interactWithSliceAObject(currentState, {
                        type: 'SET_BRIDGE_PACE',
                        pace:
                          currentState.interactiveObjects.bridgePaceMode === 'slow_pause'
                            ? 'steady_walk'
                            : 'slow_pause',
                      })
                    );
                  }}
                  className={`qy-3d-wood-tile min-h-[56px] px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    currentState.interactiveObjects.bridgePaceMode
                      ? 'bg-[#EBF2EA] text-[#254A33] border-[#3B6E4C]'
                      : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                  }`}
                >
                  🪨 踩慢步石过桥
                </button>

                <button
                  type="button"
                  data-testid="slice-a-backpack"
                  onClick={() => {
                    sounds.playWoodLatch?.();
                    commitSliceState(
                      interactWithSliceAObject(currentState, {
                        type: 'SET_BACKPACK_MODE',
                        mode:
                          currentState.interactiveObjects.backpackMode === 'empty_light_pack'
                            ? 'dual_star_badge'
                            : 'empty_light_pack',
                      })
                    );
                  }}
                  className={`qy-3d-wood-tile min-h-[56px] px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    currentState.interactiveObjects.backpackMode
                      ? 'bg-[#F8F0DF] text-[#5A3F1B] border-[#C2813B]'
                      : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                  }`}
                >
                  🎒 切换轻装/双星包
                </button>

                <button
                  type="button"
                  data-testid="slice-a-decline-hug-toggle"
                  aria-pressed={currentState.interactiveObjects.declineHug}
                  onClick={() => {
                    sounds.playWoodClack?.();
                    commitSliceState(
                      interactWithSliceAObject(currentState, {
                        type: 'SET_DECLINE_HUG_OR_LETTER',
                        declineHug: !currentState.interactiveObjects.declineHug,
                      }),
                      TRANSITION_FIXED_VOICE_LINES.SLICE_A_OUTCOME_NO_HUG_NO_LETTER
                    );
                  }}
                  className={`qy-3d-clay-pill min-h-[56px] px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    currentState.interactiveObjects.declineHug
                      ? 'bg-[#F6ECE8] text-[#6D342B] border-[#B85F52]'
                      : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                  }`}
                >
                  {currentState.interactiveObjects.declineHug ? '✓ 已选不抱抱' : '✋ 今天不想抱抱'}
                </button>

                <button
                  type="button"
                  data-testid="slice-a-decline-letter-toggle"
                  aria-pressed={currentState.interactiveObjects.declineLetter}
                  onClick={() => {
                    sounds.playWoodClack?.();
                    commitSliceState(
                      interactWithSliceAObject(currentState, {
                        type: 'SET_DECLINE_HUG_OR_LETTER',
                        declineLetter: !currentState.interactiveObjects.declineLetter,
                      }),
                      TRANSITION_FIXED_VOICE_LINES.SLICE_A_OUTCOME_NO_HUG_NO_LETTER
                    );
                  }}
                  className={`qy-3d-clay-pill min-h-[56px] px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    currentState.interactiveObjects.declineLetter
                      ? 'bg-[#F6ECE8] text-[#6D342B] border-[#B85F52]'
                      : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                  }`}
                >
                  {currentState.interactiveObjects.declineLetter ? '✓ 已选不写信' : '✋ 今天不想写信'}
                </button>
              </div>
            </div>
          )}

          {/* ================= SLICE B 专属触控交互区：忠诚冲突（事实与猜测分界台） ================= */}
          {activeSliceId === 'SLICE_B_LOYALTY_CONFLICT' && (() => {
            const sortingStatus = getSliceBSortingStatus(currentState);
            const bubbleList = Object.values(SLICE_B_SORTING_BUBBLES);
            const placements: Record<
              SliceBSortingBubbleId,
              'known_fact' | 'guess_about_adult_or_future' | null
            > = {
              fact_happy_here: currentState.interactiveObjects.classifiedFactBubble,
              guess_other_adult_sad: currentState.interactiveObjects.classifiedGuessBubble,
              guess_must_be_messenger: currentState.interactiveObjects.classifiedMessengerBubble,
            };
            const inspectedIds = currentState.interactiveObjects.inspectedEvidenceIds || [];

            const classifyBubbleTo = (
              bubbleId: SliceBSortingBubbleId,
              targetBucket: 'known_fact' | 'guess_about_adult_or_future'
            ) => {
              sounds.playClick();
              commitSliceState(
                interactWithSliceBObject(currentState, {
                  type: 'CLASSIFY_BUBBLE',
                  bubbleId,
                  targetBucket,
                })
              );
              setSelectedSliceBBubbleId(null);
            };

            return (
              <div data-testid="slice-b-interactive-panel" className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="space-y-0.5">
                    <span className="text-xs sm:text-sm font-black text-[var(--qy-moss-ink)] block">
                      ② 分界镜归类台：移动想法气泡，先查证据再放进【事实盘】或【猜测云】
                    </span>
                    <span
                      data-testid="slice-b-sorting-progress-badge"
                      className="text-xs font-bold text-[var(--qy-moss-ink)] bg-[var(--qy-moss-bg)] px-2.5 py-0.5 rounded-full border border-[var(--qy-moss-border)] inline-block"
                    >
                      已归类 {sortingStatus.classifiedCount}/3 · 已查证据 {sortingStatus.inspectedCount} 条
                      {sortingStatus.revisionCount > 0
                        ? ` · 已调整 ${sortingStatus.revisionCount} 次`
                        : ''}
                      {sortingStatus.isReadyForFactGuessConclusion ? ' · ✓ 核心分界正确' : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      data-testid="slice-b-undo-btn"
                      disabled={!sortingStatus.canUndo}
                      onClick={() => {
                        sounds.playClick();
                        commitSliceState(
                          interactWithSliceBObject(currentState, {
                            type: 'UNDO_LAST_CLASSIFICATION',
                          })
                        );
                      }}
                      className="qy-tactile-press min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl border border-[#CBBBA0] bg-[#FAF7F0] hover:bg-[#EFECE5] disabled:opacity-45 text-xs font-black text-[#463E35] cursor-pointer flex items-center gap-1"
                    >
                      <span>↩ 撤销上一步</span>
                    </button>
                    <button
                      type="button"
                      data-testid="slice-b-reset-sorting-btn"
                      disabled={sortingStatus.classifiedCount === 0}
                      onClick={() => {
                        sounds.playClick();
                        commitSliceState(
                          interactWithSliceBObject(currentState, {
                            type: 'RESET_SORTING',
                          })
                        );
                        setSelectedSliceBBubbleId(null);
                      }}
                      className="qy-tactile-press min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl border border-[#CBBBA0] bg-[#FAF7F0] hover:bg-[#EFECE5] disabled:opacity-45 text-xs font-bold text-[#5B5248] cursor-pointer"
                    >
                      🔄 重新归类
                    </button>
                  </div>
                </div>

                {/* 三个待归类/可调整的想法气泡卡（支持拖拽、点选气泡后点托盘、或直接点移动按钮） */}
                <div className="grid grid-cols-1 gap-2.5" data-testid="slice-b-bubble-cards">
                  {bubbleList.map((bubble) => {
                    const currentPlacement = placements[bubble.id];
                    const isSelectedForTapMove = selectedSliceBBubbleId === bubble.id;
                    const isEvidenceOpen = inspectedIds.includes(bubble.id);
                    const displayText =
                      currentState.context === 'story_experience'
                        ? bubble.storyLabel
                        : bubble.label;

                    const factBtnTestId =
                      bubble.id === 'fact_happy_here'
                        ? 'slice-b-classify-fact'
                        : bubble.id === 'guess_other_adult_sad'
                          ? 'slice-b-try-claim-guess-as-fact'
                          : 'slice-b-classify-messenger-as-fact';

                    const guessBtnTestId =
                      bubble.id === 'fact_happy_here'
                        ? 'slice-b-classify-fact-as-guess'
                        : bubble.id === 'guess_other_adult_sad'
                          ? 'slice-b-classify-guess'
                          : 'slice-b-classify-messenger-as-guess';

                    return (
                      <div
                        key={bubble.id}
                        data-testid={`slice-b-bubble-card-${bubble.id}`}
                        data-placement={currentPlacement || 'unclassified'}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', bubble.id);
                          setSelectedSliceBBubbleId(bubble.id);
                        }}
                        className={`p-3 rounded-2xl border-2 transition-all space-y-2 ${
                          isSelectedForTapMove
                            ? 'bg-[#EAF1F5] border-[#3A6D8C] shadow-xs'
                            : currentPlacement === 'known_fact'
                              ? 'bg-[#EBF2EA] border-[#8EB296]'
                              : currentPlacement === 'guess_about_adult_or_future'
                                ? 'bg-[#F8F0DF] border-[#CFA66B]'
                                : 'qy-glass-wood border-[#CBBBA0]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <button
                            type="button"
                            data-testid={`slice-b-select-bubble-${bubble.id}`}
                            onClick={() => {
                              sounds.playClick();
                              setSelectedSliceBBubbleId((prev) =>
                                prev === bubble.id ? null : bubble.id
                              );
                            }}
                            className="min-h-[56px] text-left flex-1 text-xs sm:text-sm font-black text-[#2A2622] cursor-pointer flex items-center gap-1.5"
                          >
                            <span>💭 {displayText}</span>
                          </button>

                          <span
                            data-testid={`slice-b-bubble-status-${bubble.id}`}
                            className={`text-xs font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                              currentPlacement === 'known_fact'
                                ? 'bg-[#3B6E4C] text-[#FAF7F0]'
                                : currentPlacement === 'guess_about_adult_or_future'
                                  ? 'bg-[#C2813B] text-[#FAF7F0]'
                                  : isSelectedForTapMove
                                    ? 'bg-[#3A6D8C] text-[#FAF7F0]'
                                    : 'bg-[#EFECE5] text-[#5B5248]'
                            }`}
                          >
                            {currentPlacement === 'known_fact'
                              ? '当前在：已知事实盘'
                              : currentPlacement === 'guess_about_adult_or_future'
                                ? '当前在：未证实猜测云'
                                : isSelectedForTapMove
                                  ? '已选中 · 请点下方托盘'
                                  : '待归类'}
                          </span>
                        </div>

                        {/* 操作按钮行：查看证据 + 移入已知事实盘 + 移入未证实猜测云（均 >= 56px CSS px，不预先剧透标准答案） */}
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid={`slice-b-evidence-btn-${bubble.id}`}
                            onClick={() => {
                              sounds.playMagnifierChime?.();
                              commitSliceState(
                                interactWithSliceBObject(currentState, {
                                  type: 'INSPECT_EVIDENCE',
                                  bubbleId: bubble.id,
                                })
                              );
                            }}
                            className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer ${
                              isEvidenceOpen
                                ? 'bg-[#3A6D8C] text-[#FAF7F0] border-[#234358]'
                                : 'bg-[#FAF7F0] text-[#234358] border-[#8AAEC3] hover:bg-[#EAF1F5]'
                            }`}
                          >
                            {isEvidenceOpen ? '🔎 已展开证据线索' : '🔍 查看证据'}
                          </button>

                          <button
                            type="button"
                            data-testid={factBtnTestId}
                            onClick={() => classifyBubbleTo(bubble.id, 'known_fact')}
                            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer ${
                              currentPlacement === 'known_fact'
                                ? 'bg-[#3B6E4C] text-[#FAF7F0] border-[#254A33]'
                                : 'bg-[#FAF7F0] text-[#254A33] border-[#8EB296] hover:bg-[#EBF2EA]'
                            }`}
                          >
                            📥 放入【已知事实盘】
                          </button>

                          <button
                            type="button"
                            data-testid={guessBtnTestId}
                            onClick={() =>
                              classifyBubbleTo(bubble.id, 'guess_about_adult_or_future')
                            }
                            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer ${
                              currentPlacement === 'guess_about_adult_or_future'
                                ? 'bg-[#C2813B] text-[#FAF7F0] border-[#8C6239]'
                                : 'bg-[#FAF7F0] text-[#5A3F1B] border-[#CFA66B] hover:bg-[#F8F0DF]'
                            }`}
                          >
                            ☁️ 放入【未证实的猜测云】
                          </button>
                        </div>

                        {/* 展开的证据卡 */}
                        {isEvidenceOpen && (
                          <div
                            data-testid={`slice-b-evidence-card-${bubble.id}`}
                            className="p-2.5 rounded-xl bg-[var(--qy-twilight-bg)] border border-[var(--qy-twilight-border)] text-xs font-bold text-[var(--qy-twilight-ink)]"
                          >
                            {bubble.evidenceText}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* 两个可放置/可点选目标托盘：【已知事实盘】 vs 【未证实的猜测云】 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* 托盘 1：已知事实盘 */}
                  <div
                    data-testid="slice-b-tray-known-fact"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData('text/plain') as SliceBSortingBubbleId;
                      if (draggedId) {
                        classifyBubbleTo(draggedId, 'known_fact');
                      }
                    }}
                    className="p-3 rounded-2xl bg-[var(--qy-moss-bg)] border-2 border-[var(--qy-moss-border)] space-y-2 min-h-[96px]"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-black text-[var(--qy-moss-ink)]">
                        🟢 【已知事实盘】（亲眼看见/亲身经历）
                      </span>
                      {selectedSliceBBubbleId && (
                        <button
                          type="button"
                          data-testid="slice-b-drop-selected-to-fact"
                          onClick={() => classifyBubbleTo(selectedSliceBBubbleId, 'known_fact')}
                          className="min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl bg-[var(--qy-moss-ink)] text-[#FAF7F0] text-xs font-black cursor-pointer"
                        >
                          点此放入选中气泡
                        </button>
                      )}
                    </div>

                    {bubbleList
                      .filter((b) => placements[b.id] === 'known_fact')
                      .map((b) => {
                        const isMatch = b.trueCategory === 'known_fact';
                        return (
                          <div
                            key={b.id}
                            data-testid={`slice-b-placed-item-${b.id}`}
                            className={`p-2.5 rounded-xl border text-xs space-y-1.5 ${
                              isMatch
                                ? 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                                : 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-black">• {b.label}</span>
                              <button
                                type="button"
                                data-testid={`slice-b-adjust-${b.id}`}
                                onClick={() =>
                                  classifyBubbleTo(b.id, 'guess_about_adult_or_future')
                                }
                                className="min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[#2A2622] font-black text-xs cursor-pointer"
                              >
                                ⇄ 换到猜测云
                              </button>
                            </div>
                            <p
                              data-testid={`slice-b-tray-feedback-${b.id}`}
                              className="font-bold leading-snug"
                            >
                              {b.factTrayFeedback}
                            </p>
                          </div>
                        );
                      })}
                  </div>

                  {/* 托盘 2：未证实的猜测云 */}
                  <div
                    data-testid="slice-b-tray-guess-cloud"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData('text/plain') as SliceBSortingBubbleId;
                      if (draggedId) {
                        classifyBubbleTo(draggedId, 'guess_about_adult_or_future');
                      }
                    }}
                    className="p-3 rounded-2xl bg-[var(--qy-ochre-bg)] border-2 border-[var(--qy-ochre-border)] space-y-2 min-h-[96px]"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-black text-[var(--qy-ochre-ink)]">
                        ☁️ 【未证实的猜测云】（对大人或未来的担心）
                      </span>
                      {selectedSliceBBubbleId && (
                        <button
                          type="button"
                          data-testid="slice-b-drop-selected-to-guess"
                          onClick={() =>
                            classifyBubbleTo(selectedSliceBBubbleId, 'guess_about_adult_or_future')
                          }
                          className="min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl bg-[var(--qy-ochre-ink)] text-[#FAF7F0] text-xs font-black cursor-pointer"
                        >
                          点此放入选中气泡
                        </button>
                      )}
                    </div>

                    {bubbleList
                      .filter((b) => placements[b.id] === 'guess_about_adult_or_future')
                      .map((b) => {
                        const isMatch = b.trueCategory === 'guess_about_adult_or_future';
                        return (
                          <div
                            key={b.id}
                            data-testid={`slice-b-placed-item-${b.id}`}
                            className={`p-2.5 rounded-xl border text-xs space-y-1.5 ${
                              isMatch
                                ? 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]'
                                : 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-black">• {b.label}</span>
                              <button
                                type="button"
                                data-testid={`slice-b-adjust-${b.id}`}
                                onClick={() => classifyBubbleTo(b.id, 'known_fact')}
                                className="min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[#2A2622] font-black text-xs cursor-pointer"
                              >
                                ⇄ 换到事实盘
                              </button>
                            </div>
                            <p
                              data-testid={`slice-b-tray-feedback-${b.id}`}
                              className="font-bold leading-snug"
                            >
                              {b.guessCloudFeedback}
                            </p>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* 反例 #3 侦探分界提示：当把猜测放进已知事实盘时展示 */}
                {currentState.interactiveObjects.guessDirectlyClaimedAsFactBlocked && (
                  <div
                    data-testid="slice-b-guess-not-fact-guard"
                    className="p-2.5 rounded-xl bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] text-xs font-bold text-[var(--qy-ochre-ink)]"
                  >
                    🔍 侦探分界提示：另一边的大人现在是不是难过，只是我们心里的担心和猜测，绝对不能直接当成已经确定的事实哦！你可以点「🔍 查看证据」核对线索，或点「⇄ 换到猜测云」调整分类。
                  </div>
                )}

                {/* 仅当真实完成事实与猜测归类且无误分时，才解锁分界镜发现结论 */}
                {sortingStatus.isReadyForFactGuessConclusion && (
                  <div
                    data-testid="slice-b-sorting-conclusion-card"
                    className="p-3 rounded-2xl bg-[var(--qy-moss-bg)] border-2 border-[var(--qy-moss-border)] text-xs font-bold text-[var(--qy-moss-ink)] space-y-1"
                  >
                    <div className="font-black text-[var(--qy-moss-ink)]">
                      🌟 分界镜核对成功：你已经把「亲身经历的事实」和「心里的猜测」分清楚啦！
                    </div>
                    <p>
                      现在可以去下方选择「在这边安心开心地玩，把大人的心情交还给大人」查看完整行动结果。
                    </p>
                  </div>
                )}

                {/* 责任小围栏 + 对两个地方的真实喜好（允许不喜欢其中一个地方 — 反例 #4） */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="slice-b-raise-fence"
                    onClick={() => {
                      sounds.playWoodLatch?.();
                      commitSliceState(
                        interactWithSliceBObject(currentState, {
                          type: 'RAISE_RESPONSIBILITY_FENCE',
                        })
                      );
                    }}
                    className={`qy-3d-wood-tile min-h-[56px] p-2.5 rounded-2xl border text-xs font-black cursor-pointer ${
                      currentState.interactiveObjects.responsibilityFenceRaised
                        ? 'bg-[#3B6E4C] text-[#FAF7F0] border-[#254A33]'
                        : 'bg-[#EBF2EA] text-[#254A33] border-[#8EB296] hover:bg-[#DCEBD9]'
                    }`}
                  >
                    🛡️ 立起责任围栏（不当传话筒）
                  </button>

                  <button
                    type="button"
                    data-testid="slice-b-attitude-like-both"
                    onClick={() => {
                      sounds.playClick();
                      commitSliceState(
                        interactWithSliceBObject(currentState, {
                          type: 'SET_PLACE_ATTITUDE',
                          attitude: 'like_both_places',
                        })
                      );
                    }}
                    className={`qy-3d-clay-pill min-h-[56px] p-2.5 rounded-2xl border text-xs font-black cursor-pointer ${
                      currentState.interactiveObjects.placeAttitude === 'like_both_places'
                        ? 'bg-[#3A6D8C] text-[#FAF7F0] border-[#234358]'
                        : 'bg-[#EAF1F5] text-[#234358] border-[#8AAEC3] hover:bg-[#DAE8F0]'
                    }`}
                  >
                    💛 我同时喜欢两个地方
                  </button>

                  <button
                    type="button"
                    data-testid="slice-b-attitude-dislike-one"
                    onClick={() => {
                      sounds.playClick();
                      commitSliceState(
                        interactWithSliceBObject(currentState, {
                          type: 'SET_PLACE_ATTITUDE',
                          attitude: 'dislike_or_unadapted_to_one_place',
                        })
                      );
                    }}
                    className={`qy-3d-clay-pill min-h-[56px] p-2.5 rounded-2xl border text-xs font-black cursor-pointer ${
                      currentState.interactiveObjects.placeAttitude ===
                      'dislike_or_unadapted_to_one_place'
                        ? 'bg-[#463E35] text-[#FAF7F0] border-[#2A2622]'
                        : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0] hover:bg-[#EFECE5]'
                    }`}
                  >
                    💬 我对其中一个地方不太喜欢/不习惯
                  </button>
                </div>

                {currentState.interactiveObjects.placeAttitude ===
                  'dislike_or_unadapted_to_one_place' && (
                  <div
                    data-testid="slice-b-honest-dislike-accepted"
                    className="p-2.5 rounded-xl bg-[#EFECE5] border border-[#CBBBA0] text-xs font-bold text-[#463E35]"
                  >
                    ✓ 真实感受被接纳：对其中一个地方不太喜欢或还不习惯，是很真实的感受。没有人规定你必须说“两个地方一样好”。
                  </div>
                )}
              </div>
            );
          })()}

          {/* ================= SLICE C 专属触控交互区：具体害怕与担忧 ================= */}
          {activeSliceId === 'SLICE_C_SPECIFIC_FEAR_OR_CONCERN' && (
            <div data-testid="slice-c-interactive-panel" className="space-y-3">
              <div className="p-2.5 rounded-2xl bg-[#FAF7F0] border border-[#8AAEC3]/70 flex items-center gap-3">
                <img
                  src="/visual-v2/storybook-v5/props/story_safety_shield_hearth.webp"
                  alt="双岸安全暖炉小木盾"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied === 'true') return;
                    img.dataset.fallbackApplied = 'true';
                    img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                  }}
                  className="w-16 h-11 rounded-xl object-contain bg-[#F8F0DF] border border-[#CFA66B]/60 p-0.5 shrink-0"
                />
                <div className="flex-1 min-w-0 flex items-center justify-between flex-wrap gap-1.5">
                  <span className="text-xs sm:text-sm font-black text-[#234358]">
                    ② 先点路标调查具体原因（也可以选“暂时说不清楚”）：
                  </span>
                  <span className="text-xs font-bold text-[#234358] bg-[#EAF1F5] px-2.5 py-0.5 rounded-full border border-[#8AAEC3]">
                    先查原因，再选办法
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(Object.keys(SPECIFIC_FEAR_REASONS) as SpecificFearReasonId[]).map((reasonKey) => {
                  const meta = SPECIFIC_FEAR_REASONS[reasonKey];
                  const isSelected =
                    currentState.interactiveObjects.investigatedFearReason === reasonKey;
                  const isSafetyReason =
                    reasonKey === 'reason_specific_person_or_behavior';

                  return (
                    <button
                      key={reasonKey}
                      type="button"
                      data-testid={`slice-c-reason-${reasonKey}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        sounds.playWoodLatch?.();
                        commitSliceState(investigateSliceCFearReason(currentState, reasonKey));
                      }}
                      className={`qy-3d-wood-tile min-h-[56px] p-2.5 rounded-2xl border-2 text-left cursor-pointer flex flex-col justify-center ${
                        isSelected
                          ? isSafetyReason
                            ? 'bg-[#F6ECE8] text-[#6D342B] border-[#B85F52] shadow-xs'
                            : 'bg-[#EAF1F5] text-[#234358] border-[#3A6D8C] shadow-xs'
                          : isSafetyReason
                            ? 'bg-[#F6ECE8]/75 text-[#6D342B] border-[#C98E80] hover:border-[#B85F52]'
                            : 'bg-[#FAF7F0] text-[#2A2622] border-[#CBBBA0] hover:border-[#8AAEC3]'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-black flex items-center justify-between gap-1">
                        <span>{meta.title}</span>
                        {isSelected ? (
                          <span className="text-xs px-1.5 py-0.5 rounded-md bg-[#FAF7F0] border border-[#CBBBA0] font-black">
                            ✓ 已选
                          </span>
                        ) : null}
                      </div>
                      <div
                        className={`text-xs mt-0.5 leading-snug font-medium ${
                          isSelected
                            ? isSafetyReason
                              ? 'text-[#8E4337]'
                              : 'text-[#234358]'
                            : 'text-[#5B5248]'
                        }`}
                      >
                        {meta.childPrompt}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 反例 #7：当涉及具体伤害时，展示醒目安全护盾并明确禁用普通出行安抚仪式 */}
              {currentState.safetyConcern === 'specific_person_or_harm_behavior' && (
                <div
                  data-testid="slice-c-safety-shield-banner"
                  className="p-3.5 rounded-2xl bg-[#F6ECE8] border-2 border-[#B85F52] text-[#6D342B] space-y-1.5"
                >
                  <div className="flex items-center gap-2 font-black text-xs sm:text-sm">
                    <ShieldAlert className="w-5 h-5 text-[#B85F52] shrink-0" />
                    <span>安全保护优先：已停用普通出行书包、放松与拥抱仪式</span>
                  </div>
                  <p
                    data-testid="slice-c-ordinary-rituals-blocked"
                    className="text-xs font-bold leading-relaxed"
                  >
                    当涉及具体的人凶你、打人或伤害行为时，绝不能靠装玩偶、深呼吸或勉强拥抱来解决。请立即选择下方的现实安全求助行动！
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ================= ORDINARY 轻松日常过桥交互区 (反例 #2) ================= */}
          {activeSliceId === 'ORDINARY_HAPPY_TRANSITION' && (
            <div data-testid="ordinary-happy-interactive-panel" className="space-y-2.5">
              <div
                data-testid="ordinary-no-anxiety-soothing"
                className="p-3 rounded-2xl bg-[#EBF2EA] border border-[#8EB296] text-xs sm:text-sm font-bold text-[#254A33]"
              >
                ☀️ 今天出门小住心情轻松愉快！系统不会启动焦虑安抚或担心测试，直接带好日常爱玩的小物品出发吧。
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="ordinary-item-sketchbook"
                  onClick={() => {
                    sounds.playClick();
                    commitSliceState({
                      ...currentState,
                      interactiveObjects: {
                        ...currentState.interactiveObjects,
                        everydayItemPicked: 'sketchbook',
                      },
                    });
                  }}
                  className={`qy-3d-clay-pill min-h-[56px] px-4 py-2 rounded-2xl border text-xs font-black cursor-pointer ${
                    currentState.interactiveObjects.everydayItemPicked === 'sketchbook'
                      ? 'bg-[#3B6E4C] text-[#FAF7F0] border-[#254A33]'
                      : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                  }`}
                >
                  🎨 带上日常画画本
                </button>
                <button
                  type="button"
                  data-testid="ordinary-item-soccer_ball"
                  onClick={() => {
                    sounds.playClick();
                    commitSliceState({
                      ...currentState,
                      interactiveObjects: {
                        ...currentState.interactiveObjects,
                        everydayItemPicked: 'soccer_ball',
                      },
                    });
                  }}
                  className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-4 py-2 rounded-2xl border text-xs font-black cursor-pointer ${
                    currentState.interactiveObjects.everydayItemPicked === 'soccer_ball'
                      ? 'bg-[#3B6E4C] text-[#FAF7F0] border-[#254A33]'
                      : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                  }`}
                >
                  ⚽ 带上日常小足球
                </button>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* ================= 随身安心小包 · 3D 木质亚麻托盘与纸模立体小物件 & 拱桥暖灯（安全护盾激活时自动避让） ================= */}
        {!currentState.ordinaryRitualsBlockedBySafety ? (
          <div
            data-testid="bridge-comfort-pack-tray"
            data-packed-count={String(ephemeralComfortItems.length)}
            data-lantern-lit={isBridgeLanternLit ? 'true' : 'false'}
            className="qy-glass-wood qy-3d-book-stack rounded-3xl border-2 border-[#CFA66B] shadow-[inset_0_3px_12px_rgba(120,90,62,0.12),0_4px_0_rgba(154,123,92,0.22)] p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2.5 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/visual-v2/storybook-v4/props/bridge_suitcase_open.webp"
                  alt="敞开的随身安心小包"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied === 'true') return;
                    img.dataset.fallbackApplied = 'true';
                    img.src = '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';
                  }}
                  className="qy-3d-standee w-16 h-16 rounded-2xl object-contain bg-[#FAF7F0] border border-[#CFA66B] p-1 shrink-0"
                />
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xs sm:text-sm font-black text-[#5A3F1B]">
                      随身安心小包 · 点一点装进包里
                    </h4>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B]">
                      临时小包 {ephemeralComfortItems.length}/4 件
                    </span>
                  </div>
                  <p className="text-xs text-[#5B5248] font-medium leading-snug">
                    想带哪件就点哪件放进包里，不想带也可以空手轻松出发（仅留在当前画面，不存任何隐私日程）
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="bridge-warm-lantern-btn"
                aria-pressed={isBridgeLanternLit}
                onClick={() => {
                  sounds.playLanternGlow?.();
                  const nextLit = !isBridgeLanternLit;
                  setIsBridgeLanternLit(nextLit);
                  if (nextLit) {
                    speakWithCurrentCompanion(BRIDGE_LANTERN_GLOW_LINE);
                  }
                }}
                className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-2xl border-2 text-xs font-black transition-all motion-reduce:transition-none cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  isBridgeLanternLit
                    ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B] shadow-2xs'
                    : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:border-[#CFA66B]'
                }`}
              >
                <span aria-hidden="true">{isBridgeLanternLit ? '🏮' : '🕯️'}</span>
                <span>{isBridgeLanternLit ? '拱桥暖灯已点亮' : '点亮拱桥暖灯'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BRIDGE_COMFORT_SATCHEL_ITEMS.map((item) => {
                const isPacked = ephemeralComfortItems.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`bridge-comfort-item-${item.id}`}
                    aria-pressed={isPacked}
                    onClick={() => {
                      sounds.playWoodLatch?.();
                      const willAdd = !ephemeralComfortItems.includes(item.id);
                      setEphemeralComfortItems((prev) =>
                        prev.includes(item.id)
                          ? prev.filter((id) => id !== item.id)
                          : [...prev, item.id]
                      );
                      if (willAdd) {
                        speakWithCurrentCompanion(BRIDGE_COMFORT_PACK_LINE);
                      }
                    }}
                    className={`qy-3d-clay-pill qy-3d-standee min-h-[56px] min-w-[56px] p-2.5 rounded-2xl border-2 text-left transition-all motion-reduce:transition-none cursor-pointer flex items-center justify-between gap-1.5 ${
                      isPacked
                        ? 'bg-[#EBF2EA] border-[#3B6E4C] text-[#254A33] ring-2 ring-[#F0D59B]/80'
                        : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:border-[#CFA66B]'
                    }`}
                  >
                    <span className="text-xs font-black flex items-center gap-1.5">
                      <span className="text-base" aria-hidden="true">
                        {item.emoji}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    <span className="text-xs font-extrabold shrink-0">
                      {isPacked ? '✓ 包里' : '+ 装入'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-3 py-2 rounded-xl bg-[#FAF7F0] border border-[#CBBBA0]/80 text-xs font-bold text-[#463E35] flex items-center justify-between gap-2 flex-wrap">
              <span>
                {ephemeralComfortItems.length > 0
                  ? `🎒 已装进临时安心小包：${BRIDGE_COMFORT_SATCHEL_ITEMS.filter((it) =>
                      ephemeralComfortItems.includes(it.id)
                    )
                      .map((it) => it.label)
                      .join('、')}`
                  : '🎒 当前临时小包空空的，想装小物件或者轻装过桥都由你决定'}
              </span>
            </div>
          </div>
        ) : null}

        {/* ================= 已知事实、愿望与可尝试行动面板 (Section 5: 六步引导链路) ================= */}
        <div
          data-testid="transition-actions-panel"
          className="qy-glass-wood qy-3d-book-stack rounded-3xl border-2 border-[#CFA66B] p-3.5 sm:p-4 space-y-3 shadow-2xs"
        >
          {/* ③ 哪些是已经知道的 & ④ 你希望发生什么 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div
              data-testid="transition-known-facts-box"
              className="p-3 rounded-2xl bg-[#EAF1F5] border border-[#8AAEC3] space-y-1"
            >
              <span className="font-black text-[#234358] block">③ 哪些是已经知道的事实：</span>
              {currentState.thoughtSet.map((t) => (
                <p key={t.id} className="text-[#463E35] font-medium leading-snug">
                  • [{t.category === 'known_fact' ? '已知事实' : t.category === 'guess_about_adult_or_future' ? '未证实猜测' : '真实想法'}] {t.text}
                </p>
              ))}
            </div>

            <div
              data-testid="transition-wish-goal-box"
              className="p-3 rounded-2xl bg-[#F8F0DF] border border-[#CFA66B] space-y-1"
            >
              <span className="font-black text-[#5A3F1B] block">④ 你希望发生什么：</span>
              <p className="text-[#463E35] font-medium leading-snug">
                {currentState.wishGoal ||
                  (activeSliceId === 'SLICE_A_BIDIRECTIONAL_ATTACHMENT'
                    ? '希望同时留住对两边的想念，按自己舒服的方式过桥。'
                    : activeSliceId === 'SLICE_B_LOYALTY_CONFLICT'
                      ? '希望安心玩耍、诚实表达感受，不当大人的传话筒。'
                      : activeSliceId === 'ORDINARY_HAPPY_TRANSITION'
                        ? '希望轻轻松松走过小桥，开启平常的一天。'
                        : '希望先弄清让自己担心的原因，或先安静休息。')}
              </p>
            </div>
          </div>

          {/* ⑤ 可以尝试什么（自主选择行动） */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-black text-[#2A2622]">
                ⑤ 你可以尝试什么行动？（点选一个试试看）：
              </span>
              <button
                type="button"
                data-testid="transition-pause-btn"
                onClick={() => {
                  sounds.playClick();
                  commitSliceState(pauseTransitionExperienceVoluntarily(currentState));
                }}
                className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#EFECE5] text-[#463E35] border border-[#CBBBA0] text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <PauseCircle className="w-4 h-4" />
                <span>先停下休息/暂不选</span>
              </button>
            </div>

            {currentState.interactiveObjects.sliceBSortingRequiredPromptShown && (
              <div
                data-testid="slice-b-sorting-required-banner"
                className="p-3 rounded-2xl bg-[#F8F0DF] border-2 border-[#C2813B] text-xs font-bold text-[#5A3F1B]"
              >
                🔍 请先在上方「② 分界镜归类台」移动想法气泡：把真实经历放入【已知事实盘】、把对大人的猜测放入【未证实的猜测云】（不能直接跳过归类拿结论哦）！
              </div>
            )}

            <div className="grid grid-cols-1 gap-2">
              {availableActions.map((act) => {
                const isChosen = currentState.chosenAction === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`transition-action-${act.id}`}
                    aria-pressed={isChosen}
                    onClick={() => {
                      sounds.playWoodLatch?.();
                      commitSliceState(
                        executeTransitionAction(currentState, act.id, {
                          requireSliceBSortingForConclusion: true,
                        })
                      );
                    }}
                    className={`qy-3d-wood-tile min-h-[56px] p-3 rounded-2xl border-2 text-left cursor-pointer flex items-center justify-between gap-2 ${
                      isChosen
                        ? act.isSafetyAction
                          ? 'bg-[#F6ECE8] text-[#6D342B] border-[#B85F52] shadow-xs'
                          : 'bg-[#EBF2EA] text-[#254A33] border-[#3B6E4C] shadow-xs'
                        : act.isSafetyAction
                          ? 'bg-[#F6ECE8]/80 hover:bg-[#EDD8D0] text-[#6D342B] border-[#C98E80]'
                          : 'bg-[#FAF7F0] hover:bg-[#F8F0DF]/70 text-[#2A2622] border-[#CBBBA0]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs sm:text-sm font-black">{act.label}</div>
                      <div
                        className={`text-xs leading-snug font-medium ${
                          isChosen
                            ? act.isSafetyAction
                              ? 'text-[#8E4337]'
                              : 'text-[#3B6E4C]'
                            : 'text-[#5B5248]'
                        }`}
                      >
                        {act.subtitle}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-black px-2.5 py-1 rounded-xl shrink-0 ${
                        isChosen
                          ? act.isSafetyAction
                            ? 'bg-[#B85F52] text-[#FAF7F0]'
                            : 'bg-[#3B6E4C] text-[#FAF7F0]'
                          : 'bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B]'
                      }`}
                    >
                      {isChosen ? '✓ 已尝试' : '试试这个'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 主动暂停状态提示 */}
          {currentState.pausedVoluntarily && (
            <div
              data-testid="transition-paused-banner"
              className="p-3 rounded-2xl bg-[#EFECE5] border border-[#CBBBA0] text-xs sm:text-sm font-bold text-[#463E35] flex items-center justify-between gap-2"
            >
              <span>🌿 你选择了先停下来休息。不用勉强做决定，随时可以继续或离开小桥。</span>
            </div>
          )}

          {/* ⑥ 结果怎样（真实可观察结果 + 现实世界可能反馈 + 换个做法再试一次） */}
          {currentState.observedOutcome && (
            <div
              data-testid="transition-observed-outcome"
              data-action-id={currentState.observedOutcome.actionId}
              data-safety-route={String(currentState.observedOutcome.isSafetyProtectionRoute)}
              className={`p-3.5 rounded-2xl border-2 space-y-2 ${
                currentState.observedOutcome.isSafetyProtectionRoute
                  ? 'bg-[#F6ECE8] border-[#C98E80] text-[#6D342B]'
                  : 'bg-[#EBF2EA]/95 border-[#8EB296] text-[#254A33]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-black">
                  ⑥ 尝试结果与场景变化（已尝试 {currentState.attemptCount} 次
                  {currentState.revisionCount > 0
                    ? ` · 调整做法 ${currentState.revisionCount} 次`
                    : ''}
                  ）：
                </span>
                <button
                  type="button"
                  data-testid="transition-retry-btn"
                  onClick={() => {
                    sounds.playClick();
                    commitSliceState(prepareRetryTransitionAttempt(currentState));
                  }}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F8F0DF] text-[#463E35] border border-[#CBBBA0] text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>换个做法再试一次</span>
                </button>
              </div>

              {currentState.context === 'story_experience' &&
                LELE_THIRD_PERSON_STORIES[activeSliceId].storyOutcomesByAction[
                  currentState.observedOutcome.actionId
                ] && (
                  <div
                    data-testid="lele-third-person-story-outcome"
                    className="p-2.5 rounded-xl bg-[#EAF1F5] border border-[#8AAEC3] text-xs font-bold text-[#234358] leading-relaxed flex items-start gap-2"
                  >
                    <img
                      src="/visual-v2/storybook-v6/lele_hedgehog.webp"
                      alt="小刺猬乐乐"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallbackApplied === 'true') return;
                        img.dataset.fallbackApplied = 'true';
                        img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                      }}
                      className="w-8 h-8 rounded-full object-contain bg-[#FAF7F0] border border-[#8AAEC3]/70 shrink-0"
                    />
                    <span>
                      <strong>小刺猬乐乐的故事结果：</strong>
                      {
                        LELE_THIRD_PERSON_STORIES[activeSliceId].storyOutcomesByAction[
                          currentState.observedOutcome.actionId
                        ]
                      }
                    </span>
                  </div>
                )}

              <p className="text-xs sm:text-sm font-bold leading-relaxed">
                🎬 场景变化：{currentState.observedOutcome.sceneVisualChangeSummary}
              </p>
              <p className="text-xs leading-relaxed text-[#463E35] bg-[var(--qy-paper-cream-0)] p-2.5 rounded-xl border border-[var(--qy-pebble-border)]">
                🌍 {currentState.observedOutcome.realisticPossibleWorldNote}
              </p>
              <div className="text-xs font-bold text-[var(--qy-moss-ink)]">
                🧠 本次练习能力：{currentState.observedOutcome.trainedCognitiveSkill}
              </div>
            </div>
          )}
        </div>

        {renderStorybookPageFooter({
          pageIndex: Math.max(0, BRIDGE_CHAPTER_IDS.indexOf(activeSliceId)),
          pageCount: BRIDGE_CHAPTER_IDS.length,
          onPrev: () => {
            const idx = BRIDGE_CHAPTER_IDS.indexOf(activeSliceId);
            const safeIdx = idx >= 0 ? idx : 0;
            handleSelectSliceTab(BRIDGE_CHAPTER_IDS[Math.max(0, safeIdx - 1)]);
          },
          onNext: () => {
            const idx = BRIDGE_CHAPTER_IDS.indexOf(activeSliceId);
            const safeIdx = idx >= 0 ? idx : 0;
            handleSelectSliceTab(BRIDGE_CHAPTER_IDS[Math.min(BRIDGE_CHAPTER_IDS.length - 1, safeIdx + 1)]);
          },
          prevAriaLabel: '上一页 · 双向小桥',
          nextAriaLabel: '下一页 · 双向小桥',
          pageDotLabels: ['章回一 · 依恋', '章回二 · 分界', '章回三 · 护盾']
        })}

        {/* ================= 可选日常工具抽屉：保留日历、小书包、想念盒子（不再作为强制默认解决方案） ================= */}
        {!currentState.ordinaryRitualsBlockedBySafety && (
          <div
            data-testid="transition-optional-tools-drawer"
            className="bg-[var(--qy-paper-cream-0)] rounded-2xl border border-[var(--qy-ochre-border)] overflow-hidden"
          >
            <button
              type="button"
              data-testid="toggle-optional-tools-btn"
              onClick={() => {
                sounds.playClick();
                const nextOpen = !showOptionalTools;
                setShowOptionalTools(nextOpen);
                if (nextOpen) {
                  speakWithCurrentCompanion(TRANSITION_FIXED_VOICE_LINES.OPTIONAL_TOOLS_NOTE);
                }
              }}
              className="w-full min-h-[56px] px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm font-black text-[#2A2622] hover:bg-[#F8F0DF]/60 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Backpack className="w-4 h-4 text-[#C2813B]" />
                <span>可选生活小工具：图画日历 / 小书包清单 / 想念盒（按需选用）</span>
              </span>
              {showOptionalTools ? (
                <ChevronUp className="w-4 h-4 text-[#5B5248]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#5B5248]" />
              )}
            </button>

            {showOptionalTools && (
              <div className="max-h-[50dvh] overflow-y-auto overscroll-contain p-3.5 border-t border-[#CFA66B]/40 space-y-3">
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#EFECE5] border border-[#CBBBA0]/60 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setOptionalToolTab('calendar')}
                    className={`min-h-[56px] rounded-xl text-xs font-black cursor-pointer ${
                      optionalToolTab === 'calendar'
                        ? 'bg-[#FAF7F0] text-[#5A3F1B] border border-[#CFA66B] shadow-2xs'
                        : 'text-[#5B5248]'
                    }`}
                  >
                    📅 图画日历
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptionalToolTab('ritual')}
                    className={`min-h-[56px] rounded-xl text-xs font-black cursor-pointer ${
                      optionalToolTab === 'ritual'
                        ? 'bg-[#FAF7F0] text-[#5A3F1B] border border-[#CFA66B] shadow-2xs'
                        : 'text-[#5B5248]'
                    }`}
                  >
                    🎒 小书包清单
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptionalToolTab('missBox')}
                    className={`min-h-[56px] rounded-xl text-xs font-black cursor-pointer ${
                      optionalToolTab === 'missBox'
                        ? 'bg-[#FAF7F0] text-[#5A3F1B] border border-[#CFA66B] shadow-2xs'
                        : 'text-[#5B5248]'
                    }`}
                  >
                    💌 想念盒子
                  </button>
                </div>

                {optionalToolTab === 'calendar' && (
                  <div className="space-y-2.5">
                    <div className="p-3 rounded-2xl bg-[#F8F0DF]/70 border border-[#CFA66B] flex items-center justify-between flex-wrap gap-2">
                      <div className="text-xs sm:text-sm font-black text-[#2A2622] flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#C2813B]" />
                        <span>
                          {isScheduleConfigured
                            ? `今晚住处：${tonightAt}（还有 ${daysToNextSwitch} 晚转换）`
                            : '等待大人设置日程'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakWithCurrentCompanion(spokenTonightSchedule)}
                        className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl bg-[#FAF7F0] border border-[#CFA66B] text-xs font-bold text-[#5A3F1B] cursor-pointer"
                      >
                        播报日程
                      </button>
                    </div>

                    {isScheduleConfigured ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                        {activeWeekSchedule.map(({ day, home, isToday }) => (
                          <button
                            key={day}
                            type="button"
                            onClick={() => speakWithCurrentCompanion(`${day}，住在${home}`)}
                            className={`min-w-[56px] min-h-[56px] p-2 rounded-xl border text-center cursor-pointer ${
                              isToday
                                ? 'bg-[#C2813B] text-[#FAF7F0] border-[#8C6239] font-black'
                                : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0]'
                            }`}
                          >
                            <div className="text-xs font-bold">{day}</div>
                            <div className="text-xs mt-0.5">{home}</div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div
                        data-testid="bridge-schedule-unconfigured-note"
                        className="p-3 rounded-2xl bg-[#FAF7F0] border border-[#CBBBA0] text-xs font-medium text-[#5B5248] leading-relaxed"
                      >
                        大人还没开启每周小住日历，需要时可以在家长区填写具体日程。
                      </div>
                    )}
                  </div>
                )}

                {optionalToolTab === 'ritual' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F8F0DF]/70 border border-[#CFA66B]/70">
                      <img
                        src="/visual-v2/storybook-v4/props/bridge_suitcase_open.webp"
                        alt="过桥小行囊"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied === 'true') return;
                          img.dataset.fallbackApplied = 'true';
                          img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                        }}
                        className="w-12 h-12 rounded-xl object-contain bg-[#FAF7F0] border border-[#CFA66B]/60 p-0.5 shrink-0"
                      />
                      <p className="text-xs text-[#5B5248] font-medium">
                        如果有想带的日常物品可以勾选；不想带特别信物也可以空手轻松出发。
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {PACKING_CANDIDATES.map((item) => {
                        const isPacked = packedItems.includes(item.text);
                        return (
                          <button
                            key={item.text}
                            type="button"
                            aria-pressed={isPacked}
                            onClick={() => {
                              sounds.playWoodLatch?.();
                              sounds.playClick();
                              togglePackedItem(item.text);
                            }}
                            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] px-3 py-2 rounded-xl border-2 text-xs font-black flex items-center justify-between cursor-pointer transition-all ${
                              isPacked
                                ? 'bg-[var(--qy-ochre-bg)] border-[#C2813B] text-[var(--qy-ochre-ink)] shadow-2xs'
                                : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-pebble-border)] hover:border-[var(--qy-ochre-border)] text-[#463E35]'
                            }`}
                          >
                            <span>
                              {item.emoji} {item.text}
                            </span>
                            <span>{isPacked ? '✓ 已勾选' : '+ 勾选'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {optionalToolTab === 'missBox' && (
                  <div className="space-y-2">
                    <p className="text-xs text-[#5B5248] font-medium">
                      想写画时可以存进盒子里；现在不想写也完全没关系。
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newMissText}
                        onChange={(e) => setNewMissText(e.target.value)}
                        placeholder="想记下的一句话（可选）……"
                        className="flex-1 min-h-[56px] text-xs px-3 py-2 rounded-xl border border-[var(--qy-pebble-border)] bg-[var(--qy-paper-cream-0)]"
                        aria-label="写下你的小思念"
                      />
                      <button
                        type="button"
                        onClick={handleSendMiss}
                        disabled={!newMissText.trim()}
                        className="min-h-[56px] min-w-[56px] px-4 py-2 bg-[var(--qy-ochre-ink)] disabled:opacity-40 text-[#FAF7F0] rounded-xl text-xs font-black cursor-pointer"
                      >
                        收进盒子
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= 折叠式家长共读与认知目标说明区 (Section 7: 长段解释收纳到家长共读区) ================= */}
        <div
          data-testid="transition-parent-coread-drawer"
          className="bg-[var(--qy-paper-cream-1)] rounded-2xl border border-[var(--qy-pebble-border)] overflow-hidden"
        >
          <button
            type="button"
            data-testid="toggle-parent-coread-btn"
            onClick={() => setShowParentCoRead((prev) => !prev)}
            className="w-full min-h-[56px] min-w-[56px] px-4 py-2 flex items-center justify-between text-xs font-bold text-[#463E35] hover:bg-[var(--qy-paper-cream-2)] transition-colors cursor-pointer"
          >
            <span>📖 家长共读与认知训练说明（点击展开大人引导提示）</span>
            {showParentCoRead ? (
              <ChevronUp className="w-4 h-4 text-[var(--qy-pebble-ink)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--qy-pebble-ink)]" />
            )}
          </button>
          {showParentCoRead && (
            <div className="max-h-[45dvh] overflow-y-auto overscroll-contain p-3.5 border-t border-[#CFA66B]/40 text-xs text-[var(--qy-pebble-ink)] space-y-1.5 leading-relaxed">
              <p>
                <strong>• 为什么不再默认“出门小住一定快乐或必然焦虑”：</strong>
                6岁儿童在去长辈家或另一边小住时的真实体验可能是双向不舍、忠诚冲突、对某一边环境不习惯、具体日程不明，或者平平常常开心地出发。强行要求孩子相信“两边必须一模一样”或要求必须拥抱，反而会压抑真实感受。
              </p>
              <p>
                <strong>• 三条核心认知训练链路：</strong>
                章回一（依恋）练习容纳双向依恋并自主决定过渡方式（允许不抱抱、不写信）；章回二（分界）练习区分“亲身经历的事实”与“对成人感受的猜测”，把成人情绪归还成人责任圈；章回三（护盾）练习先核实具体原因（日程、习惯、分离或暂不想说），并在遇到具体伤害风险时立即转入现实安全保护。
              </p>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};
