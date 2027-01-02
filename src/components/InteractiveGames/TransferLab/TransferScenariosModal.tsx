import { StorybookStageShell, useReducedMotionFlag } from '../../common/StorybookStageShell';
import { loadPersonalizationProfile } from '../../../domain/personalization';
import { useOptionalApp } from '../../../context/AppContext';
import { StorybookCastPortrait, StorybookCompanionNote } from '../StorybookPresentation';
import { AdventureSmartCoach, deriveAdventureSmartCoachAdvice } from '../AdventureSmartCoach';
import React, { useState, useEffect, useRef } from 'react';
import { renderStorybookPageFooter, useModalReliability } from '../../common/StorybookPageDeck';
import {
  TRANSFER_SCENARIOS,
  evaluateTransferScenarioAttempt,
} from '../../../domain/games/transferScenariosLogic';
import { TransferScenarioDefinition } from '../../../domain/games/types';
import { sounds } from '../../../utils/sound';
import { speechNarrator, type KaraokeSyncState } from '../../../utils/speech';

import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';
import {
  TransferTaskStatus,
  recordTransferScenarioCompletion,
  recordUnknownHonestyChoice,
} from '../../../domain/cognitive/productExperienceMetrics';
import { LivingStorybookStageOverlay } from '../../../visual-v2/LivingStorybookStageOverlay';
import { MINI_GAME_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';

const TRANSFER_STATUS_LABELS: Record<TransferTaskStatus, string> = {
  NOT_STARTED: '尚未开始',
  ATTEMPTED: '已尝试选择',
  REFERENCE_VIEWED: '仅查看客观参考',
  COMPLETED_INDEPENDENT: '独立迁移完成',
  COMPLETED_WITH_PROMPT: '陪伴提示下完成',
  ENDED_EARLY: '已自主暂停退出',
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  isAdultPreview?: boolean;
}

/**
 * 原创矢量线索图标 (替代迁移情境中的 Unicode Emojis)
 */
const TransferCueIcon: React.FC<{
  cueId: string;
  categoryOrPath?: string;
  className?: string;
}> = ({ cueId, categoryOrPath, className = 'w-7 h-7' }) => {
  if (cueId.includes('crumbs')) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <circle cx="16" cy="16" r="10" fill="var(--qy-ochre-border)" stroke="var(--qy-ochre-ink)" strokeWidth="1.6" />
        <circle cx="13" cy="13" r="1.5" fill="var(--qy-ochre-ink)" />
        <circle cx="19" cy="14" r="1.5" fill="var(--qy-ochre-ink)" />
        <circle cx="15" cy="19" r="1.5" fill="var(--qy-ochre-ink)" />
        <circle cx="8" cy="24" r="1" fill="var(--qy-ochre-ink)" />
        <circle cx="24" cy="22" r="1" fill="var(--qy-ochre-ink)" />
      </svg>
    );
  }

  if (cueId.includes('dog') || cueId.includes('footprints')) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <ellipse cx="16" cy="18" rx="6" ry="4.5" fill="var(--qy-ochre-border)" />
        <circle cx="11" cy="12" r="2.2" fill="var(--qy-ochre-border)" />
        <circle cx="15" cy="10" r="2.2" fill="var(--qy-ochre-border)" />
        <circle cx="19" cy="10" r="2.2" fill="var(--qy-ochre-border)" />
        <circle cx="23" cy="12" r="2.2" fill="var(--qy-ochre-border)" />
      </svg>
    );
  }

  if (cueId.includes('brother') || cueId.includes('classes')) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <circle cx="16" cy="9" r="4" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-border)" strokeWidth="1.5" />
        <path d="M16 13V21L12 27M16 21L20 27" stroke="var(--qy-ochre-border)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11 17L16 15L21 17" stroke="var(--qy-ochre-border)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (cueId.includes('thought') || cueId.includes('blame') || categoryOrPath === 'INFERENCE') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path
          d="M8 15C6.5 15 5 16.5 5 18.5C5 20.8 7 22.5 9 22.5C9.5 22.5 10 22.3 10.5 22C11.5 23.5 13.5 24.5 16 24.5C19 24.5 21.5 23.2 22.5 21.2C24.5 21 26 19.5 26 17.5C26 15.2 24.2 13.5 22 13.5C21.8 13.5 21.5 13.5 21.2 13.6C20.5 10.5 17.5 8.5 14 8.5C9.5 8.5 6 11.5 6 15.5C6 15.8 6 16.2 6.1 16.5"
          fill="var(--qy-ochre-bg)"
          stroke="var(--qy-ochre-border)"
          strokeWidth="1.8"
        />
        <circle cx="15" cy="16" r="1.5" fill="var(--qy-ochre-border)" />
        <circle cx="18" cy="16" r="1.5" fill="var(--qy-ochre-border)" />
      </svg>
    );
  }

  if (cueId.includes('unknown') || cueId.includes('uncertainty') || categoryOrPath === 'UNKNOWN') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <rect x="7" y="10" width="18" height="17" rx="3.5" fill="var(--qy-twilight-bg)" stroke="var(--qy-twilight-ink)" strokeWidth="1.8" />
        <path d="M11 10V8C11 5.5 13 4 16 4C19 4 21 5.5 21 8V10" stroke="var(--qy-twilight-ink)" strokeWidth="1.8" />
        <path
          d="M14.2 15.8C14.2 14.7 15.1 14 16.1 14C17.2 14 18 14.8 18 15.8C18 16.7 17.2 17.3 16.3 17.9C15.9 18.2 15.8 18.5 15.8 19.3"
          stroke="var(--qy-twilight-ink)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="15.8" cy="22" r="1.1" fill="var(--qy-twilight-ink)" />
      </svg>
    );
  }

  if (cueId.includes('count') || categoryOrPath === 'TAKE_TURNS') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <circle cx="16" cy="17" r="10" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-border)" strokeWidth="1.8" />
        <line x1="16" y1="17" x2="16" y2="11" stroke="var(--qy-ochre-ink)" strokeWidth="2" strokeLinecap="round" />
        <line x1="16" y1="17" x2="20" y2="17" stroke="var(--qy-ochre-ink)" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="14" y="4" width="4" height="3" rx="1" fill="var(--qy-ochre-border)" />
      </svg>
    );
  }

  if (cueId.includes('seesaw') || categoryOrPath === 'ALTERNATIVE_TOGETHER') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <polygon points="16,21 12,27 20,27" fill="var(--qy-twilight-ink)" stroke="var(--qy-twilight-ink)" strokeWidth="1.2" />
        <line x1="6" y1="18" x2="26" y2="22" stroke="var(--qy-twilight-border)" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="8" cy="15" r="2.5" fill="var(--qy-hibiscus-border)" />
        <circle cx="24" cy="19" r="2.5" fill="var(--qy-moss-ink)" />
      </svg>
    );
  }

  if (cueId.includes('push') || categoryOrPath === 'COOPERATE_PUSH') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path d="M7 16C12 12 16 12 25 16" stroke="var(--qy-moss-ink)" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M11 20L15 15L20 20" stroke="var(--qy-moss-ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="16" cy="9" r="3" fill="var(--qy-moss-border)" />
      </svg>
    );
  }

  if (cueId.includes('loose_binding') || cueId.includes('readers')) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <rect x="6" y="6" width="20" height="20" rx="3" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-ink)" strokeWidth="1.8" />
        <line x1="12" y1="6" x2="12" y2="26" stroke="var(--qy-ochre-border)" strokeWidth="1.8" strokeDasharray="2 2" />
        <line x1="15" y1="12" x2="22" y2="12" stroke="var(--qy-pebble-ink)" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="15" y1="17" x2="21" y2="17" stroke="var(--qy-pebble-ink)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (categoryOrPath === 'STATE_BOUNDARY' || categoryOrPath === 'PAUSE_OR_ADULT') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path
          d="M16 4L25 8V15C25 21 21 25.5 16 28C11 25.5 7 21 7 15V8L16 4Z"
          fill="var(--qy-moss-bg)"
          stroke="var(--qy-moss-ink)"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <polyline points="12,16 15,19 20,13" stroke="var(--qy-moss-ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (categoryOrPath === 'LIMITATION_RECOGNIZED' || categoryOrPath === 'PARTIAL_SHARE') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <circle cx="16" cy="16" r="10" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-ink)" strokeWidth="1.8" />
        <path d="M16 6A10 10 0 0 1 16 26Z" fill="var(--qy-ochre-border)" opacity="0.65" />
      </svg>
    );
  }

  if (categoryOrPath === 'UNFAIR_MONOPOLY' || categoryOrPath === 'FORCED_PRYING' || categoryOrPath === 'SHAME_REACTION') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <circle cx="16" cy="16" r="10" fill="var(--qy-hibiscus-bg)" stroke="var(--qy-hibiscus-ink)" strokeWidth="1.8" />
        <line x1="11" y1="11" x2="21" y2="21" stroke="var(--qy-hibiscus-ink)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <circle cx="16" cy="16" r="11" fill="var(--qy-moss-bg)" stroke="var(--qy-moss-ink)" strokeWidth="1.8" />
      <polyline points="11,16 15,20 22,12" stroke="var(--qy-moss-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const TransferScenariosModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const app = useOptionalApp();
  const personalization = app?.personalization ?? loadPersonalizationProfile();
  const speakerId = personalization.companionId || 'guoguo_squirrel';
  const [selectedScenarioIndex, setSelectedScenarioIndex] = useState<number>(0);
  const [activeFoldStep, setActiveFoldStep] = useState<0 | 1 | 2>(0);
  const [flippedCueIds, setFlippedCueIds] = useState<string[]>([]);
  const [adultPromptCount, setAdultPromptCount] = useState<number>(0);
  const [chosenOptionIds, setChosenOptionIds] = useState<string[]>([]);
  const [taskStatus, setTaskStatus] = useState<TransferTaskStatus>('NOT_STARTED');
  const [showOutcome, setShowOutcome] = useState<boolean>(false);
  const [evaluationNote, setEvaluationNote] = useState<string | null>(null);
  const [hasPriorReferenceOrErrorByScenario, setHasPriorReferenceOrErrorByScenario] = useState<
    Record<string, boolean>
  >({});
  const [isNarrating, setIsNarrating] = useState<boolean>(
    typeof speechNarrator.getSpeaking === 'function' ? speechNarrator.getSpeaking() : false
  );
  const [karaokeState, setKaraokeState] = useState<KaraokeSyncState | null>(
    typeof speechNarrator.getKaraokeState === 'function' ? speechNarrator.getKaraokeState() : null
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotionFlag();

  useEffect(() => {
    if (typeof speechNarrator.subscribe !== 'function') return;
    return speechNarrator.subscribe(() => {
      if (typeof speechNarrator.getSpeaking === 'function') {
        setIsNarrating(speechNarrator.getSpeaking());
      }
      if (typeof speechNarrator.getKaraokeState === 'function') {
        setKaraokeState(speechNarrator.getKaraokeState());
      }
    });
  }, []);

  const handleCloseModal = () => {
    speechNarrator.stop();
    setTaskStatus((prev) => (prev === 'NOT_STARTED' || prev === 'ATTEMPTED' ? 'ENDED_EARLY' : prev));
    onClose();
  };

  const handleCloseModalRef = useRef(handleCloseModal);
  handleCloseModalRef.current = handleCloseModal;
  const stableCloseModalRef = useRef(() => {
    handleCloseModalRef.current();
  });

  useModalReliability({
    isOpen,
    onClose: stableCloseModalRef.current,
    scrollRef,
    suppressEscapeWhenNestedOpen: false,
    pageKey: selectedScenarioIndex,
  });

  if (!isOpen) return null;

  const currentScenario: TransferScenarioDefinition = TRANSFER_SCENARIOS[selectedScenarioIndex];
  const isScenarioApproved = ContentAuditRegistry.getAuditRecord(currentScenario.id)
    ? ContentAuditRegistry.canRenderContent(currentScenario.id)
    : true;
  const hadPriorReferenceOrError = Boolean(hasPriorReferenceOrErrorByScenario[currentScenario.id]);
  const unflippedCueCount = Math.max(0, 2 - flippedCueIds.length);
  const coachAdvice = deriveAdventureSmartCoachAdvice({
    gameId: 'transfer',
    companionId: speakerId,
    transferChosenCount: chosenOptionIds.length,
    transferOutcomeShown: showOutcome,
    transferTaskStatus: taskStatus,
    unflippedCueCount,
  });

  const handleToggleClueFlap = (flapId: 'flap_1' | 'flap_2') => {
    sounds.playPaperFold?.();
    setFlippedCueIds((prev) =>
      prev.includes(flapId) ? prev.filter((id) => id !== flapId) : [...prev, flapId]
    );
  };

  const handleToggleOption = (optionId: string) => {
    sounds.playClick();
    setEvaluationNote(null);
    setChosenOptionIds((prev) => {
      const next = prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId];
      if (next.length > 0 && (taskStatus === 'NOT_STARTED' || taskStatus === 'REFERENCE_VIEWED' || taskStatus === 'ENDED_EARLY')) {
        setTaskStatus('ATTEMPTED');
      } else if (next.length === 0 && taskStatus === 'ATTEMPTED') {
        setTaskStatus('NOT_STARTED');
      }
      return next;
    });
  };

  const handleIncrementAdultPrompt = () => {
    sounds.playClick();
    setAdultPromptCount((prev) => prev + 1);
  };

  /**
   * Sprint 1.2 任务四：修复迁移实验的伪独立完成
   * 1. 若 0 选择直接点击“看一看客观结果”，仅记为 REFERENCE_VIEWED，并标记已看过参考；
   * 2. 调用 evaluateTransferScenarioAttempt 检查特定任务目标（事实辨析需同时包含事实与未知、协商需可执行安排与限制认识、不确定性任务允许“现在无法确定”）；
   * 3. 提前查看参考答案或提交错误判断后看过完整解析，后续重做通过一律记为 COMPLETED_WITH_PROMPT，不得记为 COMPLETED_INDEPENDENT。
   */
  const handleCompleteScenario = () => {
    sounds.playClick();

    if (chosenOptionIds.length === 0) {
      setShowOutcome(true);
      setTaskStatus('REFERENCE_VIEWED');
      setHasPriorReferenceOrErrorByScenario((prev) => ({
        ...prev,
        [currentScenario.id]: true,
      }));
      setEvaluationNote(
        '你还没有勾选任何线索或方案就打开了参考结果，本次仅记录为「参考查看」，不会计入迁移完成哦！即使随后重做，也将诚实记为「参考/提示后完成」。'
      );
      recordTransferScenarioCompletion(currentScenario.id, adultPromptCount, {
        status: 'REFERENCE_VIEWED',
        selectedOptionCount: 0,
        isGoalMet: false,
        hadPriorReferenceOrErrorExplanation: true,
      });
      speechNarrator.speak(currentScenario.objectiveOutcome, undefined, undefined, { speakerId, sceneId: 'camp_transfer' });
      return;
    }

    const attemptEval = evaluateTransferScenarioAttempt(currentScenario, chosenOptionIds);

    if (attemptEval.hasSelectedUnknownOption) {
      recordUnknownHonestyChoice(`transfer:${currentScenario.id}`);
    }

    if (!attemptEval.isGoalMet) {
      setShowOutcome(true);
      setTaskStatus('ATTEMPTED');
      setHasPriorReferenceOrErrorByScenario((prev) => ({
        ...prev,
        [currentScenario.id]: true,
      }));
      setEvaluationNote(attemptEval.feedbackMessage);
      recordTransferScenarioCompletion(currentScenario.id, adultPromptCount, {
        status: 'ATTEMPTED',
        selectedOptionCount: chosenOptionIds.length,
        isGoalMet: false,
        hadPriorReferenceOrErrorExplanation: true,
      });
      speechNarrator.speak(attemptEval.feedbackMessage, undefined, undefined, { speakerId, sceneId: 'camp_transfer' });
      return;
    }

    setShowOutcome(true);
    const finalStatus: TransferTaskStatus =
      adultPromptCount === 0 && !hadPriorReferenceOrError
        ? 'COMPLETED_INDEPENDENT'
        : 'COMPLETED_WITH_PROMPT';
    setTaskStatus(finalStatus);
    setEvaluationNote(null);
    recordTransferScenarioCompletion(
      currentScenario.id,
      adultPromptCount,
      {
        status: finalStatus,
        selectedOptionCount: chosenOptionIds.length,
        isGoalMet: true,
        hadPriorReferenceOrErrorExplanation: hadPriorReferenceOrError,
      },
      {
        gameId: 'transfer_lab',
        scenarioTitle: currentScenario.title,
        eventStage: 'COMPLETED_OBSERVED',
        childChoiceSummary: `在「${currentScenario.title}」完成了生活小挑战`,
        companionReactionText: `我们刚刚在「${currentScenario.title}」用自己的眼睛和思考完成了小挑战！`,
        updatedAt: new Date().toISOString(),
      }
    );
    app?.unlockMedal?.('detective-listener');
    speechNarrator.speak(currentScenario.objectiveOutcome, undefined, undefined, { speakerId, sceneId: 'camp_transfer' });
  };

  const handleEndEarly = () => {
    sounds.playClick();
    setTaskStatus('ENDED_EARLY');
    setShowOutcome(false);
    setEvaluationNote('已记录为「自主暂停 / 暂不作答」，不计入迁移完成统计。');
  };

  // 修复跨任务提示次数污染：切换或重置情境时同步清空当前勾选，但保留同一任务已看过参考/错误解析的记录
  const handleResetScenario = () => {
    sounds.playClick();
    setChosenOptionIds([]);
    setFlippedCueIds([]);
    setShowOutcome(false);
    setEvaluationNote(null);
    setAdultPromptCount(0);
    setTaskStatus('NOT_STARTED');
    setActiveFoldStep(0);
  };

  const switchScenarioTo = (idx: number) => {
    const clampedIdx = Math.max(0, Math.min(TRANSFER_SCENARIOS.length - 1, idx));
    sounds.playClick();
    setSelectedScenarioIndex(clampedIdx);
    handleResetScenario();
  };

  const isTargetBeingNarrated = (text: string): boolean =>
    Boolean(isNarrating && karaokeState && karaokeState.fullText === text);

  const renderNarrationSyncedText = (text: string) => {
    if (!isTargetBeingNarrated(text) || !karaokeState || karaokeState.tokens.length === 0) {
      return text;
    }
    return karaokeState.tokens.map((tok, idx) => (
      <span
        key={`${idx}-${tok.offsetMs}`}
        data-active={tok.isActive ? 'true' : 'false'}
        className={`rounded px-0.5 transition-colors duration-100 ${
          tok.isActive
            ? 'bg-[var(--qy-ochre-border)]/45 text-[var(--qy-ink)] font-black'
            : tok.isPast
              ? 'text-[var(--qy-ochre-ink)] font-bold'
              : ''
        }`}
      >
        {tok.text}
      </span>
    ));
  };

  return (
    <div
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="独立生活小情境"
        data-3d-book-stack="true"
        className="qy-book-cover qy-storybook-parchment qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal bg-[var(--qy-pebble-bg)] rounded-3xl max-w-2xl w-full max-h-[92dvh] flex flex-col border-2 border-[var(--qy-pebble-border)] shadow-[var(--qy-shadow-lift-3)] overflow-hidden"
      >
        {/* 紧凑顶部标题栏（<= 68px 移动端） */}
        <div className="shrink-0 bg-[#FAF7F0] px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-2 justify-between min-w-0 border-b border-[var(--qy-pebble-border)]">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-2xl bg-[var(--qy-ochre-bg)]/90 flex items-center justify-center text-[var(--qy-ochre-ink)] font-black shadow-xs">
              <svg viewBox="0 0 32 32" className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" fill="none">
                <path d="M16 27V12" stroke="var(--qy-moss-ink)" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M16 14C12 11 8 13 8 18C13 18 15 16 16 14Z" fill="var(--qy-moss-border)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
                <path d="M16 17C20 14 24 16 24 21C19 21 17 19 16 17Z" fill="var(--qy-moss-ink)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <span
                data-testid="v2-game-transfer-lab-pinyin"
                className="hidden sm:block text-xs font-bold text-[var(--qy-moss-ink)]/90 tracking-wide leading-tight truncate"
              >
                {MINI_GAME_PINYIN_LEXICON.game_transfer_lab.pinyin}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <h2 className="text-base sm:text-xl font-black text-[var(--qy-pebble-ink)] whitespace-nowrap">
                  {MINI_GAME_PINYIN_LEXICON.game_transfer_lab.title}
                </h2>
                <span
                  data-testid="transfer-task-status-badge"
                  data-status={taskStatus}
                  className={`text-xs font-black px-2 py-0.5 rounded-full whitespace-nowrap ${
                    taskStatus === 'COMPLETED_INDEPENDENT' || taskStatus === 'COMPLETED_WITH_PROMPT'
                      ? 'bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)]'
                      : taskStatus === 'REFERENCE_VIEWED' || taskStatus === 'ENDED_EARLY'
                        ? 'bg-[var(--qy-pebble-bg)] text-[var(--qy-pebble-ink)]'
                        : 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)]'
                  }`}
                >
                  {TRANSFER_STATUS_LABELS[taskStatus]}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            className="qy-3d-clay-pill min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] p-2 rounded-xl bg-[var(--qy-pebble-bg)]/70 hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] text-lg font-black flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="关闭情境"
          >
            ✕
          </button>
        </div>

        {/* 内容滚动区 */}
        <div ref={scrollRef} className="qy-modal-scroll-body overscroll-contain px-3 sm:px-5 pt-2 pb-6 overflow-y-auto min-h-0 flex-1 space-y-2.5 sm:space-y-3.5">
          {/* Stage 11.3: 独立迁移挑战专属 2.5D 彩虹树屋露台与生活画轴立体绘本舞台横幅 */}
          <div
            data-testid="v2-game-stage-transfer-lab"
            data-3d-stage="true"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            className="qy-3d-diorama-stage relative w-full h-14 sm:h-20 rounded-2xl overflow-hidden border border-[var(--qy-moss-border)]/80"
          >
            <div className="qy-3d-diorama-plane relative w-full h-full">
              <div
                aria-hidden="true"
                style={{
                  backgroundImage: "url('/visual-v2/scene-stage/game_transfer_lab.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center 50%',
                }}
                className="qy-3d-backdrop absolute inset-0 qy-scene-breathe"
              />
              <LivingStorybookStageOverlay theme="game_transfer_lab" compact={true} mode="ambient-only" />
              <div className="qy-3d-foreground absolute bottom-1.5 inset-x-2.5 z-25 flex items-center justify-between text-xs font-black text-[var(--qy-moss-ink)] pointer-events-none">
                <span className="px-2 py-0.5 rounded-full bg-[var(--qy-moss-bg)]/92 border border-[var(--qy-moss-border)]/80 text-[var(--qy-moss-ink)] shadow-2xs truncate">
                  🌈 彩虹树屋露台 · 独立生活小情境
                </span>
                <span className="hidden sm:inline px-2.5 py-0.5 rounded-full bg-[var(--qy-ochre-bg)]/92 border border-[var(--qy-ochre-border)]/80 text-[var(--qy-ochre-ink)] shadow-2xs">
                  带着罗盘走进生活
                </span>
              </div>
            </div>
          </div>

          {/* 情境切换 Tab（全视口单行横滑不折行，确保手机端舞台顶边 y <= 360px） */}
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 sm:gap-2 pb-0.5">
            {TRANSFER_SCENARIOS.map((sc, idx) => (
              <button
                key={sc.id}
                type="button"
                data-testid={`transfer-scenario-tab-${idx + 1}`}
                aria-pressed={selectedScenarioIndex === idx}
                onClick={() => switchScenarioTo(idx)}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] shrink-0 focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-h-[56px] px-3 py-1.5 rounded-2xl text-xs font-black cursor-pointer flex items-center justify-center ${
                  selectedScenarioIndex === idx
                    ? 'bg-[var(--qy-ochre-ink)] hover:bg-[#463013] text-[var(--qy-paper-cream-0)] shadow-xs'
                    : 'bg-[var(--qy-paper-cream-0)] border-2 border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] hover:bg-[var(--qy-paper-cream-2)]'
                }`}
              >
                <span className="whitespace-nowrap">
                  情境 {idx + 1} · {sc.title}
                </span>
              </button>
            ))}
          </div>

          {!isScenarioApproved ? (
            <div data-testid="audit-gate-blocked" className="p-6 bg-[var(--qy-ochre-bg)] rounded-2xl border-2 border-[var(--qy-ochre-border)] text-center space-y-3">
              <div className="w-14 h-14 bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true" fill="none">
                  <path d="M16 27V12" stroke="var(--qy-moss-ink)" strokeWidth="2.5" strokeLinecap="round" />
                  <path d="M16 14C12 11 8 13 8 18C13 18 15 16 16 14Z" fill="var(--qy-moss-border)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
                  <path d="M16 17C20 14 24 16 24 21C19 21 17 19 16 17Z" fill="var(--qy-moss-ink)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
                </svg>
              </div>
              <h3 className="text-base sm:text-lg font-black text-[var(--qy-ochre-ink)]">这个小情境暂时休息中</h3>
              <p className="text-xs sm:text-sm text-[var(--qy-pebble-ink)] font-medium leading-relaxed">
                身边的大人在家庭设置里暂时收起了「{currentScenario.title}」，你可以先回小岛去玩其他开放的活动哦！
              </p>
              <div className="pt-2 flex flex-col sm:flex-row justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-6 py-3 bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-md text-[var(--qy-paper-cream-0)] font-black rounded-2xl text-xs sm:text-sm cursor-pointer shadow-sm flex items-center justify-center active:scale-[0.97] transition-all motion-reduce:transition-none"
                >
                  回小岛玩其他活动
                </button>
              </div>
            </div>
          ) : (
            <>
              <StorybookStageShell
                testId="transfer-3d-stage"
                backdropUrl="/visual-v2/scene-stage/game_transfer_lab.webp"
                dioramaDepth="deep"
                className="min-w-0"
              >
                <div className="qy-diorama-floor-grid rounded-2xl p-2 sm:p-3 space-y-3 min-w-0">
                  {/* 情境描述 3D 纸卡 */}
                  <div
                    className={`qy-case-card rounded-2xl border-2 bg-[#FAF7F0]/94 p-3 sm:p-4 space-y-2 shadow-xs min-w-0 transition-all ${
                      isTargetBeingNarrated(currentScenario.promptSpokenText)
                        ? 'border-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)]'
                        : 'border-[#C6A982]/80'
                    }`}
                  >
                    <div className="flex flex-wrap sm:flex-nowrap items-start gap-2.5 sm:gap-3.5 min-w-0">
                      {currentScenario.castPortraitSrc ? (
                        <span
                          className={`qy-cast-portrait qy-3d-standee ${
                            showOutcome ? 'qy-cast-calm' : chosenOptionIds.length > 0 ? 'qy-cast-waiting' : 'qy-cast-calm'
                          } w-14 h-14 sm:w-16 sm:h-16 shrink-0`}
                          data-active={chosenOptionIds.length > 0 || showOutcome}
                        >
                          <img
                            data-testid="transfer-scenario-cast-img"
                            src={currentScenario.castPortraitSrc}
                            alt={currentScenario.castPortraitAlt || currentScenario.title}
                            draggable={false}
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.dataset.fallbackApplied === 'true') return;
                              img.dataset.fallbackApplied = 'true';
                              img.src = '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';
                            }}
                          />
                        </span>
                      ) : null}
                      <StorybookCastPortrait
                        cast={currentScenario.id.includes('rainy') ? 'guagua_frog' : currentScenario.id.includes('swing') || currentScenario.id.includes('library') || currentScenario.id.includes('friend') ? 'peer_friend_warm' : currentScenario.id.includes('camp') ? 'rongrong_hedgehog' : 'peer_friend_curious'}
                        mood={showOutcome ? 'calm' : chosenOptionIds.length > 0 ? 'waiting' : 'calm'}
                        active={chosenOptionIds.length > 0 || showOutcome}
                        className="w-14 h-14 sm:w-16 sm:h-16 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full bg-[var(--qy-ochre-ink)] shrink-0" />
                            <h3 className="text-base sm:text-lg font-black text-[var(--qy-pebble-ink)]">
                              {currentScenario.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            data-testid="transfer-listen-prompt-btn"
                            onClick={() => {
                              sounds.playClick();
                              speechNarrator.speak(currentScenario.promptSpokenText, undefined, undefined, {
                                speakerId,
                                sceneId: 'camp_transfer',
                              });
                            }}
                            className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3 py-1.5 rounded-xl bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] text-xs font-black cursor-pointer shrink-0"
                          >
                            {isTargetBeingNarrated(currentScenario.promptSpokenText) ? '🔊 朗读中…' : '🔊 听情境'}
                          </button>
                        </div>
                        <p className="text-sm sm:text-base text-[var(--qy-pebble-ink)] font-bold leading-relaxed">
                          {currentScenario.surfaceSituation}
                        </p>
                        <p
                          data-testid="transfer-prompt-spoken-line"
                          className="text-xs sm:text-sm text-[var(--qy-pebble-ink)] font-medium leading-relaxed"
                        >
                          {renderNarrationSyncedText(currentScenario.promptSpokenText)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 立体现场线索小翻盖（点击折纸翻开，不泄露答案） */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      {
                        id: 'flap_1' as const,
                        testId: 'transfer-clue-flap-1',
                        closedLabel: '📄 翻开第一张立体线索盖',
                        openLabel: `👀 现场细节：${currentScenario.surfaceSituation}`,
                      },
                      {
                        id: 'flap_2' as const,
                        testId: 'transfer-clue-flap-2',
                        closedLabel: '📄 翻开第二张立体线索盖',
                        openLabel: `🌿 思考小提醒：${
                          currentScenario.underlyingStructure === 'FACT_VS_INFERENCE'
                            ? '先看眼睛拍到的痕迹，再看证据够不够下结论'
                            : currentScenario.underlyingStructure === 'PRIVACY_BOUNDARY_CHOICE'
                              ? '合上的东西自己做主，不用勉强满足别人的好奇'
                              : '想想两边的心愿，再看清每种办法的小小代价'
                        }`,
                      },
                    ].map((flap) => {
                      const isFlipped = flippedCueIds.includes(flap.id);
                      return (
                        <button
                          key={flap.id}
                          type="button"
                          data-testid={flap.testId}
                          data-flipped={isFlipped ? 'true' : 'false'}
                          aria-expanded={isFlipped}
                          aria-pressed={isFlipped}
                          onClick={() => handleToggleClueFlap(flap.id)}
                          className={`qy-paper-card qy-3d-clay-pill min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3 py-2 rounded-2xl border-2 text-left text-xs font-black cursor-pointer flex items-center justify-between gap-2 ${
                            isFlipped
                              ? 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border-[var(--qy-ochre-ink)] text-[var(--qy-ochre-ink)] shadow-xs'
                              : 'bg-[#FAF7F0]/95 hover:bg-[#F3EEE3] border-[var(--qy-ochre-border)] text-[var(--qy-pebble-ink)]'
                          }`}
                        >
                          <span className="min-w-0 break-words leading-snug">
                            {isFlipped ? flap.openLabel : flap.closedLabel}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--qy-paper-cream-0)] border border-[var(--qy-ochre-border)] shrink-0">
                            {isFlipped ? '已翻开' : '点翻'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 选项与分类交互 3D 木牌 */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)]">
                      选一选你看到的事情，或你想试的办法：
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {currentScenario.cluesOrChoices.map((item, itemIdx) => {
                        const isSelected = chosenOptionIds.includes(item.id);
                        const shouldPulseHint =
                          !reducedMotion &&
                          coachAdvice.pulseTarget === 'transfer-option' &&
                          chosenOptionIds.length === 0 &&
                          itemIdx === 0;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`transfer-option-${item.id}`}
                            aria-pressed={isSelected}
                            onClick={() => handleToggleOption(item.id)}
                            className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] w-full min-h-[56px] p-3 rounded-2xl border-2 text-left flex flex-wrap items-center justify-between gap-2 cursor-pointer shadow-sm ${
                              isSelected
                                ? 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border-[var(--qy-ochre-border)] shadow-xs ring-2 ring-[var(--qy-ochre-border)]'
                                : 'bg-[#FAF7F0]/95 hover:bg-[#F3EEE3] border-[#C6A982]/80 hover:border-[var(--qy-ochre-border)]'
                            } ${shouldPulseHint ? 'qy-3d-coach-pulse' : ''}`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1 basis-[9rem]">
                              <div className="w-9 h-9 rounded-xl bg-[var(--qy-pebble-bg)] flex items-center justify-center shrink-0">
                                <TransferCueIcon cueId={item.id} categoryOrPath={item.categoryOrPath} className="w-6 h-6" />
                              </div>
                              <span className="text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] leading-snug min-w-0 break-words">
                                {item.label}
                              </span>
                            </div>
                            <span className={`text-xs font-black px-2.5 py-1 rounded-xl shrink-0 flex items-center gap-1 ${
                              isSelected
                                ? 'bg-[var(--qy-ochre-ink)] text-[var(--qy-paper-cream-0)]'
                                : 'bg-[var(--qy-pebble-bg)] text-[var(--qy-pebble-ink)]'
                            }`}>
                              {isSelected ? '✓ 已标' : '标一下'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </StorybookStageShell>

              {/* 本地智能小伙伴步步引导条 */}
              <AdventureSmartCoach
                gameId="transfer"
                companionId={personalization.companionId}
                transferChosenCount={chosenOptionIds.length}
                transferOutcomeShown={showOutcome}
                transferTaskStatus={taskStatus}
                unflippedCueCount={unflippedCueCount}
              />

              {/* 三步翻折小手账条（置入舞台下方，保持可滚动可见） */}
              <div
                data-testid="transfer-foldable-steps-bar"
                data-active-step={activeFoldStep + 1}
                data-3d-book-stack="true"
                className="qy-3d-book-stack bg-[var(--qy-paper-cream-0)] rounded-2xl border-2 border-[var(--qy-ochre-border)] p-3 sm:p-4 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-black text-[var(--qy-ochre-ink)]">
                    📒 翻折小手账：看一看事实 → 想一想两边 → 试一个小办法
                  </span>
                  <span className="text-xs font-bold text-[var(--qy-pebble-ink)]">
                    点手账折页慢慢想
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      idx: 0 as const,
                      label: '1 · 看一看事实',
                    },
                    {
                      idx: 1 as const,
                      label: '2 · 想一想两边',
                    },
                    {
                      idx: 2 as const,
                      label: '3 · 试一个小办法',
                    },
                  ].map((step) => {
                    const isCurrent = activeFoldStep === step.idx;
                    return (
                      <button
                        key={step.idx}
                        type="button"
                        data-testid={`transfer-fold-step-${step.idx + 1}`}
                        aria-pressed={isCurrent}
                        onClick={() => {
                          sounds.playPaperFold?.();
                          setActiveFoldStep(step.idx);
                        }}
                        className={`qy-paper-card qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3 py-2 rounded-xl border-2 text-left cursor-pointer flex items-center justify-between gap-2 ${
                          isCurrent
                            ? 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border-[var(--qy-ochre-ink)] text-[var(--qy-ochre-ink)] font-black shadow-2xs'
                            : 'bg-[var(--qy-pebble-bg)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] font-bold hover:bg-[var(--qy-paper-cream-2)] hover:border-[var(--qy-ochre-border)]'
                        }`}
                      >
                        <span className="text-xs sm:text-sm">{step.label}</span>
                        <span className="text-xs shrink-0">{isCurrent ? '展开中' : '翻开'}</span>
                      </button>
                    );
                  })}
                </div>
                <p
                  data-testid="transfer-fold-step-note"
                  className="text-xs sm:text-sm leading-relaxed font-bold text-[var(--qy-pebble-ink)] bg-[var(--qy-ochre-bg)]/65 px-3 py-2 rounded-xl border border-[var(--qy-ochre-border)]"
                >
                  {activeFoldStep === 0
                    ? '先找找现场真正看到的痕迹，不急着猜是谁做的。'
                    : activeFoldStep === 1
                      ? '分清哪些只是脑子里的念头，照顾好自己和伙伴的感受。'
                      : '挑一个温和可执行、不冤枉人的小行动试试看！'}
                </p>
              </div>

              <StorybookCompanionNote companionId={personalization.companionId}>
                {showOutcome
                  ? '故事的结果翻开啦。你可以慢慢看，也可以休息一会儿。'
                  : `${activeFoldStep === 0
                      ? '我们一起看故事，你先按自己的想法试试。'
                      : activeFoldStep === 1
                        ? '不着急，你可以多想一会儿。'
                        : '准备好了就试一试，也可以先不作答。'}${chosenOptionIds.length > 0 ? ` 你已经选了 ${chosenOptionIds.length} 张卡，想改就改。` : ''}`}
              </StorybookCompanionNote>

              {/* 成人提示次数计数器 */}
              <div className="bg-[var(--qy-pebble-bg)]/90 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--qy-pebble-ink)] border border-[var(--qy-pebble-border)]">
                <div className="flex items-center gap-2">
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-[var(--qy-ochre-ink)] shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                  <div>
                    <span className="font-bold">大人陪伴提示记录：</span>
                    <span data-testid="adult-prompt-count-value" className="ml-1 text-sm font-black text-[var(--qy-ochre-ink)]">{adultPromptCount} 次</span>
                    <span className="text-[var(--qy-pebble-ink)] ml-2">（仅作客观观察记录）</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleIncrementAdultPrompt}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3.5 py-2 bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] rounded-xl font-bold text-[var(--qy-pebble-ink)] cursor-pointer shadow-2xs flex items-center justify-center"
                >
                  + 记录一次大人提示
                </button>
              </div>

              {evaluationNote && (
                <div
                  data-testid="transfer-evaluation-note"
                  className={`p-3.5 sm:p-4 bg-[var(--qy-ochre-bg)] border-2 rounded-2xl text-xs sm:text-sm leading-relaxed font-bold text-[var(--qy-ochre-ink)] transition-all ${
                    isTargetBeingNarrated(evaluationNote)
                      ? 'border-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)]'
                      : 'border-[var(--qy-ochre-border)]'
                  }`}
                >
                  💡 {renderNarrationSyncedText(evaluationNote)}
                </div>
              )}

              {/* 客观发现呈现（严格区分 REFERENCE_VIEWED / ATTEMPTED / COMPLETED_INDEPENDENT / COMPLETED_WITH_PROMPT） */}
              {showOutcome && (
                <div
                  className={`p-4 sm:p-5 bg-[var(--qy-moss-bg)] border-2 rounded-2xl space-y-3 animate-in fade-in transition-all ${
                    isTargetBeingNarrated(currentScenario.objectiveOutcome)
                      ? 'border-[var(--qy-moss-ink)] ring-2 ring-[var(--qy-moss-border)]'
                      : 'border-[var(--qy-moss-border)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="font-black text-[var(--qy-moss-ink)] text-sm flex items-center gap-2">
                      <svg viewBox="0 0 24 24" className="w-5 h-5 text-[var(--qy-moss-ink)]" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      <span>客观探索发现：</span>
                      {isTargetBeingNarrated(currentScenario.objectiveOutcome) && (
                        <span
                          data-testid="transfer-narration-sync-active"
                          className="text-xs px-2 py-0.5 rounded-full bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)] font-black"
                        >
                          🔊 伴读同步中
                        </span>
                      )}
                    </h5>
                    {taskStatus === 'REFERENCE_VIEWED' || taskStatus === 'ATTEMPTED' ? (
                      <span
                        data-testid="transfer-reference-only-badge"
                        className="text-xs font-extrabold px-2.5 py-1 rounded-full border bg-[var(--qy-pebble-bg)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)]"
                      >
                        📖 仅查看参考（未计入迁移完成）
                      </span>
                    ) : (
                      <span
                        data-testid="transfer-independence-badge"
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-full border ${
                          taskStatus === 'COMPLETED_INDEPENDENT'
                            ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
                            : 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)]'
                        }`}
                      >
                        {taskStatus === 'COMPLETED_INDEPENDENT'
                          ? '🌟 独立迁移完成（0 次提示）'
                          : `🤝 陪伴提示下完成（${adultPromptCount} 次提示）`}
                      </span>
                    )}
                  </div>
                  <p
                    data-testid="transfer-outcome-text"
                    className="text-xs sm:text-sm text-[var(--qy-moss-ink)] leading-[1.7] font-bold"
                  >
                    {renderNarrationSyncedText(currentScenario.objectiveOutcome)}
                  </p>
                  <div className="text-xs text-[var(--qy-moss-ink)] bg-[var(--qy-paper-cream-0)]/80 p-3 rounded-xl border border-[var(--qy-moss-border)] font-medium leading-relaxed">
                    研究记录说明：此情境仅作为未提示迁移能力的开放性观察，不自动认定孩子已稳固掌握此心理能力。
                  </div>
                </div>
              )}

              {renderStorybookPageFooter({
                pageIndex: selectedScenarioIndex,
                pageCount: TRANSFER_SCENARIOS.length,
                onPrev: selectedScenarioIndex > 0 ? () => switchScenarioTo(selectedScenarioIndex - 1) : undefined,
                onNext: selectedScenarioIndex < TRANSFER_SCENARIOS.length - 1 ? () => switchScenarioTo(selectedScenarioIndex + 1) : undefined,
                prevLabel: '← 上一情境',
                nextLabel: '下一情境 →',
                prevAriaLabel: '上一页 · 独立迁移',
                nextAriaLabel: '下一页 · 独立迁移',
                pageDotLabels: TRANSFER_SCENARIOS.map((s) => s.title),
              })}
            </>
          )}
        </div>

        {/* 紧凑底部按钮栏（<= 76px） */}
        <div className="shrink-0 bg-[var(--qy-pebble-bg)] px-2.5 sm:px-4 py-2 border-t border-[var(--qy-pebble-border)] grid grid-cols-3 sm:flex sm:items-center sm:justify-between gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleResetScenario}
            className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2 sm:px-3.5 py-2 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-center whitespace-nowrap"
          >
            重置选择
          </button>
          <button
            type="button"
            data-testid="transfer-end-early-btn"
            onClick={handleEndEarly}
            className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2 sm:px-3.5 py-2 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-center whitespace-nowrap"
          >
            暂不作答
          </button>

          <button
            type="button"
            data-testid="transfer-submit-or-view-btn"
            aria-label={chosenOptionIds.length > 0 ? '确认选择并看客观结果' : '看一看客观结果'}
            onClick={handleCompleteScenario}
            className="qy-3d-wood-tile min-h-[56px] min-w-[56px] sm:ml-auto focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 sm:px-5 py-2 rounded-2xl bg-[var(--qy-ochre-ink)] hover:bg-[#463013] hover:shadow-lg text-[var(--qy-paper-cream-0)] text-xs sm:text-sm font-black shadow-md cursor-pointer flex items-center justify-center whitespace-nowrap"
          >
            {chosenOptionIds.length > 0 ? '确认看结果' : '看客观结果'}
          </button>
        </div>
      </div>
    </div>
  );
};
