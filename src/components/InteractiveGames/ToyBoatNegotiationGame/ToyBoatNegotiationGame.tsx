import { loadPersonalizationProfile } from '../../../domain/personalization';
import { useOptionalApp } from '../../../context/AppContext';
import { StorybookCastPortrait, StorybookSymbol } from '../StorybookPresentation';
import { AdventureSmartCoach, deriveAdventureSmartCoachAdvice } from '../AdventureSmartCoach';
import { renderStorybookPageFooter, useModalReliability } from '../../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../../common/StorybookStageShell';
import React, { useState, useEffect, useRef } from 'react';
import {
  TOY_BOAT_TASKS,
  ALL_TOY_BOAT_TASKS,
  SLUICE_COOP_SUCCESS_SPOKEN,
  WAITING_ACTIVITY_OPTIONS,
  BoatPositionZone,
  FirstTurnActor,
  PlanStrategyType,
  WaitingActivityId,
  NeedSatisfactionLevel,
  getToyBoatTaskById,
  evaluateNegotiationPlan,
} from '../../../domain/games/toyBoatNegotiationLogic';
import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';
import {
  getProductExperienceMetrics,
  recordToyBoatSessionProgress,
  ToyBoatCompletionMode,
  ToyBoatTaskProgressSnapshot,
} from '../../../domain/cognitive/productExperienceMetrics';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../../utils/scrollInteractionGuard';
import { LivingStorybookStageOverlay } from '../../../visual-v2/LivingStorybookStageOverlay';
import { MINI_GAME_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';

interface Props {
  onExit: () => void;
  isAdultPreview?: boolean;
  previewSessionToken?: string | null;
  embeddedInHub?: boolean;
}

const BOAT_TASK_CHILD_COPY: Record<string, { shortHint: string; sceneCue: string }> = {
  task_turn_and_waiting: {
    shortHint: '谁先开船 · 等的时候做什么',
    sceneCue: '⛵ 只有 1 条红帆船，轮流或一起玩才开心',
  },
  task_limited_resource_coop: {
    shortHint: '只有1支桨 · 分工运松果',
    sceneCue: '🪵 只有 1 支船桨，分工装运或挖水渠不卡船',
  },
  task_rain_canal_sluice_coop: {
    shortHint: '上下游双木闸 · 一起放水通航',
    sceneCue: '🌊 雨后水渠两道木闸，小兔小熊一起拨才通航',
  },
  task_waterwheel_mill_coop: {
    shortHint: '拨动水车轮 · 送松果进磨坊',
    sceneCue: '🎡 拨动岸边水车木拨轮，水波推着小船去磨坊',
  },
  task_rainbow_ferry_order: {
    shortHint: '排好两班船 · 等船有事做',
    sceneCue: '🌈 彩虹渡船一次一位船长，约好班次一起开心',
  },
  task_twilight_lighthouse_escort: {
    shortHint: '点亮小灯塔 · 暮色稳稳靠岸',
    sceneCue: '🏮 点亮岸边小灯塔光束，陪小船穿过薄雾回港',
  },
};

/** Watercolor portraits retain every negotiation-state cue. */
const AnimalFriendPortrait: React.FC<{
  type: 'rabbit' | 'bear';
  satisfaction: NeedSatisfactionLevel;
  isActiveTurn: boolean;
  isUsingAltProp?: boolean;
  className?: string;
}> = ({ type, satisfaction, isActiveTurn, isUsingAltProp = false, className = 'w-20 h-20' }) => (
  <span className="qy-3d-standee relative inline-flex" data-alt-prop={isUsingAltProp}>
    <StorybookCastPortrait
      cast={type === 'rabbit' ? 'timo_rabbit' : 'bobo_bear'}
      mood={satisfaction === 'LOW_FRUSTRATED' ? 'concerned' : satisfaction === 'MODERATE_WAITING' ? 'waiting' : 'calm'}
      active={isActiveTurn}
      className={className}
    />
    {!isActiveTurn && isUsingAltProp && <StorybookSymbol kind="boat" className="absolute -left-2 -bottom-1 w-6 h-6 rounded-full bg-[var(--qy-paper-cream-0)]" />}
  </span>
);

/** Painted prop; cargo and sailing remain visibly distinct without changing dock state. */
const ToySailboatPortrait: React.FC<{
  hasCargo?: boolean;
  isSailing?: boolean;
  className?: string;
}> = ({ hasCargo = false, isSailing = false, className = 'w-14 h-14' }) => (
  <span className={`qy-3d-standee relative inline-flex items-center justify-center ${className}`} data-cargo={hasCargo} data-sailing={isSailing} aria-hidden="true">
    <img src="/visual-v2/storybook-v5/props/game_wooden_sailboat_and_bell.webp"
      alt="" draggable={false} className="w-full h-full object-contain drop-shadow-sm" />
    {hasCargo && <span aria-hidden="true" className="absolute top-0 right-0 rounded-lg border border-[#C6A982] bg-[#FAF7F0] px-1 text-xs font-bold text-[var(--qy-ochre-ink)]">载货</span>}
    {isSailing && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-2 rounded-full border-b-2 border-[var(--qy-twilight-ink)]" />}
  </span>
);

const BOAT_ZONE_META: ReadonlyArray<{
  zone: BoatPositionZone;
  label: string;
  shortHint: string;
}> = [
  {
    zone: 'RABBIT_DOCK',
    label: '左岸 · 小兔码头',
    shortHint: '停靠小兔身边',
  },
  {
    zone: 'CENTER_POND',
    label: '池塘中央航道',
    shortHint: '水塘正中间',
  },
  {
    zone: 'BEAR_DOCK',
    label: '右岸 · 小熊码头',
    shortHint: '停靠小熊身边',
  },
  {
    zone: 'CANAL_HARBOR',
    label: '浅滩水渠新港',
    shortHint: '通往挖掘机水渠',
  },
];

function createDefaultTaskProgress(taskId: string): ToyBoatTaskProgressSnapshot {
  const isCoopTask =
    taskId === 'task_limited_resource_coop' ||
    taskId === 'task_rain_canal_sluice_coop' ||
    taskId === 'task_waterwheel_mill_coop' ||
    taskId === 'task_twilight_lighthouse_escort';
  return {
    taskId,
    firstTurnActor: isCoopTask ? 'both' : 'rabbit',
    turnDurationSeconds: 3,
    planStrategy: isCoopTask ? 'COOPERATE_ROLES' : 'TURN_WAIT',
    waitingActivityId: isCoopTask ? 'wait_cargo_crane' : 'wait_ring_bell',
    boatPositionZone: isCoopTask ? 'CENTER_POND' : 'RABBIT_DOCK',
    executionPhase: 'PLANNING',
    completedRoundCount: 0,
    completionMode: null,
    waterwheelOpen: false,
    lighthouseLit: false,
  };
}

export const ToyBoatNegotiationGame: React.FC<Props> = ({
  onExit,
  embeddedInHub = false,
}) => {
  const app = useOptionalApp();
  const personalization = app?.personalization ?? loadPersonalizationProfile();
  const speakerId = personalization.companionId || 'guoguo_squirrel';
  const isApproved = ContentAuditRegistry.canRenderContent('game_toy_boat');

  const initialMetrics = getProductExperienceMetrics();
  const savedSnapshot = initialMetrics.toyBoatSessionState;
  const initialTask = getToyBoatTaskById(savedSnapshot?.activeTaskId || TOY_BOAT_TASKS[0].id);

  // P0-B: 每个协商任务独立维护自己的执行状态与完成轮数，避免任务一的完成数污染任务二/任务三
  const initialTaskMap: Record<string, ToyBoatTaskProgressSnapshot> = {};
  for (const t of ALL_TOY_BOAT_TASKS) {
    const fromMap = savedSnapshot?.taskStatesById?.[t.id];
    if (fromMap) {
      initialTaskMap[t.id] = fromMap;
    } else if (savedSnapshot && savedSnapshot.activeTaskId === t.id) {
      const verifiedForThisTask =
        savedSnapshot.executionPhase === 'OBSERVED_RESULT' &&
        savedSnapshot.completedRoundCount >= 2 &&
        (!savedSnapshot.completedForTaskId || savedSnapshot.completedForTaskId === t.id);
      initialTaskMap[t.id] = {
        taskId: t.id,
        firstTurnActor: savedSnapshot.firstTurnActor || 'rabbit',
        turnDurationSeconds: savedSnapshot.turnDurationSeconds === 5 ? 5 : 3,
        planStrategy: savedSnapshot.planStrategy || 'TURN_WAIT',
        waitingActivityId: savedSnapshot.waitingActivityId || 'wait_ring_bell',
        boatPositionZone: savedSnapshot.boatPositionZone || 'RABBIT_DOCK',
        executionPhase: verifiedForThisTask ? 'OBSERVED_RESULT' : 'PLANNING',
        completedRoundCount: verifiedForThisTask ? savedSnapshot.completedRoundCount : 0,
        completionMode:
          savedSnapshot.completionMode ||
          initialMetrics.toyBoatTaskCompletionModes?.[t.id] ||
          null,
        waterwheelOpen: Boolean(savedSnapshot.waterwheelOpen),
        lighthouseLit: Boolean(savedSnapshot.lighthouseLit),
      };
    } else {
      initialTaskMap[t.id] = createDefaultTaskProgress(t.id);
    }
  }

  const initialActiveState = initialTaskMap[initialTask.id] || createDefaultTaskProgress(initialTask.id);

  const [activeTaskId, setActiveTaskId] = useState<string>(initialTask.id);
  const [taskStatesById, setTaskStatesById] =
    useState<Record<string, ToyBoatTaskProgressSnapshot>>(initialTaskMap);
  const [boatPositionZone, setBoatPositionZone] = useState<BoatPositionZone>(
    initialActiveState.boatPositionZone
  );
  const [firstTurnActor, setFirstTurnActor] = useState<FirstTurnActor>(
    initialActiveState.firstTurnActor
  );
  const [turnDurationSeconds, setTurnDurationSeconds] = useState<3 | 5>(
    initialActiveState.turnDurationSeconds === 5 ? 5 : 3
  );
  const [planStrategy, setPlanStrategy] = useState<PlanStrategyType>(
    initialActiveState.planStrategy
  );
  const [waitingActivityId, setWaitingActivityId] = useState<WaitingActivityId>(
    initialActiveState.waitingActivityId as WaitingActivityId
  );
  const [executionPhase, setExecutionPhase] = useState<'PLANNING' | 'RUNNING' | 'OBSERVED_RESULT'>(
    initialActiveState.executionPhase === 'OBSERVED_RESULT' ? 'OBSERVED_RESULT' : 'PLANNING'
  );
  const [activeExecutionRound, setActiveExecutionRound] = useState<1 | 2>(1);
  const [secondsLeftInRound, setSecondsLeftInRound] = useState<number>(
    initialActiveState.turnDurationSeconds === 5 ? 5 : 3
  );
  const [completedRoundCount, setCompletedRoundCount] = useState<number>(
    initialActiveState.completedRoundCount
  );
  const [completionMode, setCompletionMode] = useState<ToyBoatCompletionMode | null>(
    initialActiveState.completionMode ?? null
  );
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>(
    () => initialMetrics.completedToyBoatTaskIds
  );
  // Sprint 3 A4: 规划阶段先做结果预测，运行后再观察真实角色反应并对比修正
  const [predictedOutcome, setPredictedOutcome] = useState<
    'BOTH_HAPPY' | 'WAITING_IMPATIENT' | 'NEED_COOPERATION' | null
  >(null);
  // Wave 14：双木闸上下游协同拨杆机关状态
  const [upstreamSluiceOpen, setUpstreamSluiceOpen] = useState<boolean>(false);
  const [downstreamSluiceOpen, setDownstreamSluiceOpen] = useState<boolean>(false);
  // Wave 27：岸边水车木拨轮与小灯塔光束开关（独立按任务保存）
  const [waterwheelOpen, setWaterwheelOpen] = useState<boolean>(
    Boolean(initialActiveState.waterwheelOpen)
  );
  const [lighthouseLit, setLighthouseLit] = useState<boolean>(
    Boolean(initialActiveState.lighthouseLit)
  );

  // P0-A: 单次执行幂等锁与提前交接标记，防止倒计时与手动按钮并发重复触发完成记录
  const executionRunCompletedRef = useRef<boolean>(
    initialActiveState.executionPhase === 'OBSERVED_RESULT'
  );
  const hadManualEarlyHandoffRef = useRef<boolean>(false);

  const reducedMotion = useReducedMotionFlag();
  const riverStageRef = useRef<HTMLDivElement | null>(null);
  const [riverTilt, setRiverTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [riverSpecular, setRiverSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });

  const resetRiverTilt = () => {
    setRiverTilt({ x: 0, y: 0 });
    setRiverSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  useEffect(() => {
    if (reducedMotion) {
      resetRiverTilt();
    }
  }, [reducedMotion]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      resetRiverTilt();
    });
  }, []);

  const updateRiverTiltFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !riverStageRef.current || isScrollActivityLocked() || isTouchPointerEvent(e)) {
      if (isScrollActivityLocked() || isTouchPointerEvent(e)) {
        resetRiverTilt();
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
    const rect = riverStageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setRiverTilt({
      x: Number((-ny * 4).toFixed(3)) || 0,
      y: Number((nx * 4).toFixed(3)) || 0,
    });
    setRiverSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  const task = getToyBoatTaskById(activeTaskId);
  const evaluation = evaluateNegotiationPlan({
    taskId: activeTaskId,
    boatPositionZone,
    firstTurnActor,
    turnDurationSeconds,
    planStrategy,
    waitingActivityId,
    waterwheelOpen,
    lighthouseLit,
  });

  useEffect(() => {
    if (!isApproved) return;
    speechNarrator.speak(
      task.openingSpokenText
        ? task.openingSpokenText
        : `${task.title}。${task.sceneSummary} 请先移动小船位置、设置轮流秒数或合作方案，再点开始执行观察实验结果吧！`, undefined, undefined, { speakerId, sceneId: 'toy_boat_negotiation' }
    );
    return () => {
      speechNarrator.stop();
    };
  }, [activeTaskId]);

  /**
   * 统一持久化当前任务与全局会话状态（支持 P0-A、P0-B、P1-B）
   */
  const persistSnapshot = (
    nextOverrides: Partial<{
      activeTaskId: string;
      boatPositionZone: BoatPositionZone;
      firstTurnActor: FirstTurnActor;
      turnDurationSeconds: 3 | 5;
      planStrategy: PlanStrategyType;
      waitingActivityId: WaitingActivityId;
      executionPhase: 'PLANNING' | 'RUNNING' | 'OBSERVED_RESULT';
      completedRoundCount: number;
      completionMode: ToyBoatCompletionMode | null;
      completedForTaskId: string | null;
      waterwheelOpen: boolean;
      lighthouseLit: boolean;
      taskStatesOverride: Record<string, ToyBoatTaskProgressSnapshot>;
    }>,
    memoryEventStage?: 'ARRANGED_OR_STARTED' | 'COMPLETED_OBSERVED'
  ) => {
    const targetTaskId = nextOverrides.activeTaskId ?? activeTaskId;
    const nextTask = getToyBoatTaskById(targetTaskId);
    const nextBoatZone = nextOverrides.boatPositionZone ?? boatPositionZone;
    const nextActor = nextOverrides.firstTurnActor ?? firstTurnActor;
    const nextDuration = nextOverrides.turnDurationSeconds ?? turnDurationSeconds;
    const nextStrategy = nextOverrides.planStrategy ?? planStrategy;
    const nextWaitAct = nextOverrides.waitingActivityId ?? waitingActivityId;
    const nextPhase = nextOverrides.executionPhase ?? executionPhase;
    const nextRounds = nextOverrides.completedRoundCount ?? completedRoundCount;
    const nextCompMode =
      nextOverrides.completionMode !== undefined ? nextOverrides.completionMode : completionMode;
    const nextWaterwheelOpen =
      nextOverrides.waterwheelOpen !== undefined ? nextOverrides.waterwheelOpen : waterwheelOpen;
    const nextLighthouseLit =
      nextOverrides.lighthouseLit !== undefined ? nextOverrides.lighthouseLit : lighthouseLit;
    const nextCompletedForTaskId =
      nextOverrides.completedForTaskId !== undefined
        ? nextOverrides.completedForTaskId
        : nextPhase === 'OBSERVED_RESULT' && nextRounds >= 2
          ? nextTask.id
          : null;

    const updatedTaskEntry: ToyBoatTaskProgressSnapshot = {
      taskId: nextTask.id,
      boatPositionZone: nextBoatZone,
      firstTurnActor: nextActor,
      turnDurationSeconds: nextDuration,
      planStrategy: nextStrategy,
      waitingActivityId: nextWaitAct,
      executionPhase: nextPhase,
      completedRoundCount: nextRounds,
      completionMode: nextCompMode,
      waterwheelOpen: nextWaterwheelOpen,
      lighthouseLit: nextLighthouseLit,
    };

    const nextTaskMap: Record<string, ToyBoatTaskProgressSnapshot> = {
      ...(nextOverrides.taskStatesOverride ?? taskStatesById),
      [nextTask.id]: updatedTaskEntry,
    };
    setTaskStatesById(nextTaskMap);

    const strategyText =
      nextStrategy === 'COOPERATE_ROLES'
        ? '分工合作运货'
        : nextStrategy === 'EXCHANGE_ALT'
          ? '交换玩具与修水渠'
          : `每轮 ${nextDuration} 秒轮流玩`;

    const actorText =
      nextActor === 'both'
        ? '小兔和小熊一起配合'
        : nextActor === 'rabbit'
          ? '小兔提莫先玩'
          : '小熊波波先玩';

    // P1-B: 伙伴只能记住已经实际发生的事件！未完成观察前绝不提前宣告结果已经发生
    const companionMemory =
      memoryEventStage === 'COMPLETED_OBSERVED'
        ? {
            gameId: 'toy_boat' as const,
            scenarioTitle: nextTask.title,
            eventStage: 'COMPLETED_OBSERVED' as const,
            childChoiceSummary: `在「${nextTask.title}」观察到双方合作结果：【${actorText} · ${strategyText}】`,
            companionReactionText: `我们刚刚在「${nextTask.title}」亲眼观察到双方怎样合作：${actorText}、${strategyText}！`,
            updatedAt: new Date().toISOString(),
          }
        : memoryEventStage === 'ARRANGED_OR_STARTED'
          ? {
              gameId: 'toy_boat' as const,
              scenarioTitle: nextTask.title,
              eventStage: 'ARRANGED_OR_STARTED' as const,
              childChoiceSummary: `刚才在「${nextTask.title}」安排了【${actorText} · ${strategyText}】（正在执行实验）`,
              companionReactionText: `我记得你刚才在「${nextTask.title}」安排了「${actorText}、${strategyText}」，快看看执行起来会发生什么吧！`,
              updatedAt: new Date().toISOString(),
            }
          : undefined;

    const updated = recordToyBoatSessionProgress(
      {
        activeTaskId: nextTask.id,
        boatPositionZone: nextBoatZone,
        firstTurnActor: nextActor,
        turnDurationSeconds: nextDuration,
        planStrategy: nextStrategy,
        waitingActivityId: nextWaitAct,
        executionPhase: nextPhase,
        completedRoundCount: nextRounds,
        completionMode: nextCompMode,
        completedForTaskId: nextCompletedForTaskId,
        waterwheelOpen: nextWaterwheelOpen,
        lighthouseLit: nextLighthouseLit,
        taskStatesById: nextTaskMap,
      },
      companionMemory
    );
    setCompletedTaskIds(updated.completedToyBoatTaskIds);
  };

  /**
   * P0-A: 统一的执行完成函数（真实倒计时自然结束与手动提前交接均通过此函数持久化，且单次执行严格只记录一次）
   */
  const finalizeCurrentExecution = (triggerSource: 'TIMER_NATURAL' | 'MANUAL_BUTTON') => {
    if (executionRunCompletedRef.current) {
      return;
    }
    executionRunCompletedRef.current = true;

    const resolvedMode: ToyBoatCompletionMode =
      triggerSource === 'MANUAL_BUTTON' || hadManualEarlyHandoffRef.current
        ? 'MANUAL_EARLY_HANDOFF'
        : 'FULL_WAIT_TIMER';

    const finalZone: BoatPositionZone =
      firstTurnActor === 'rabbit'
        ? 'BEAR_DOCK'
        : firstTurnActor === 'bear'
          ? 'RABBIT_DOCK'
          : 'CANAL_HARBOR';

    setBoatPositionZone(finalZone);
    setExecutionPhase('OBSERVED_RESULT');
    setCompletedRoundCount(2);
    setCompletionMode(resolvedMode);
    setSecondsLeftInRound(0);

    persistSnapshot(
      {
        boatPositionZone: finalZone,
        executionPhase: 'OBSERVED_RESULT',
        completedRoundCount: 2,
        completionMode: resolvedMode,
        completedForTaskId: activeTaskId,
      },
      'COMPLETED_OBSERVED'
    );

    sounds.playKalimbaBloom();
    speechNarrator.speak(
      evaluation.executionOutcomeNarrative,
      undefined,
      undefined,
      { speakerId, sceneId: 'toy_boat_negotiation' }
    );
  };

  const finalizeExecutionRef = useRef(finalizeCurrentExecution);
  finalizeExecutionRef.current = finalizeCurrentExecution;

  // P0-A: 真实秒数倒计时引擎（与孩子设定的 3 秒或 5 秒严格一致，自然倒数结束后调用统一完成函数持久化）
  useEffect(() => {
    if (executionPhase !== 'RUNNING') return;

    const timer = setInterval(() => {
      if (secondsLeftInRound <= 1) {
        if (activeExecutionRound === 1) {
          const round2Zone: BoatPositionZone =
            firstTurnActor === 'rabbit'
              ? 'BEAR_DOCK'
              : firstTurnActor === 'bear'
                ? 'RABBIT_DOCK'
                : 'CANAL_HARBOR';
          setActiveExecutionRound(2);
          setBoatPositionZone(round2Zone);
          setSecondsLeftInRound(turnDurationSeconds);
        } else {
          clearInterval(timer);
          finalizeExecutionRef.current('TIMER_NATURAL');
        }
      } else {
        setSecondsLeftInRound((prev) => Math.max(0, prev - 1));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [executionPhase, activeExecutionRound, secondsLeftInRound, turnDurationSeconds, firstTurnActor]);

  /**
   * P0-B: 切换冲突任务时，恢复目标任务自己的独立进度（未执行过的任务保持 PLANNING 且 completedRoundCount = 0，绝不继承上一任务的完成数）
   */
  const handleSelectTask = (nextTaskId: string) => {
    sounds.playClick();
    const targetTask = getToyBoatTaskById(nextTaskId);
    const savedTargetState =
      taskStatesById[targetTask.id] || createDefaultTaskProgress(targetTask.id);
    const restoredDuration: 3 | 5 = savedTargetState.turnDurationSeconds === 5 ? 5 : 3;
    const restoredPhase =
      savedTargetState.executionPhase === 'OBSERVED_RESULT' &&
      savedTargetState.completedRoundCount >= 2
        ? 'OBSERVED_RESULT'
        : 'PLANNING';
    const restoredRounds = restoredPhase === 'OBSERVED_RESULT' ? savedTargetState.completedRoundCount : 0;
    const restoredMode = restoredPhase === 'OBSERVED_RESULT' ? savedTargetState.completionMode ?? null : null;
    const restoredWaterwheel = Boolean(savedTargetState.waterwheelOpen);
    const restoredLighthouse = Boolean(savedTargetState.lighthouseLit);

    executionRunCompletedRef.current = restoredPhase === 'OBSERVED_RESULT';
    hadManualEarlyHandoffRef.current = false;

    setActiveTaskId(targetTask.id);
    setUpstreamSluiceOpen(false);
    setDownstreamSluiceOpen(false);
    setWaterwheelOpen(restoredWaterwheel);
    setLighthouseLit(restoredLighthouse);
    setBoatPositionZone(savedTargetState.boatPositionZone);
    setFirstTurnActor(savedTargetState.firstTurnActor);
    setTurnDurationSeconds(restoredDuration);
    setPlanStrategy(savedTargetState.planStrategy);
    setWaitingActivityId(savedTargetState.waitingActivityId as WaitingActivityId);
    setExecutionPhase(restoredPhase);
    setActiveExecutionRound(1);
    setSecondsLeftInRound(restoredDuration);
    setCompletedRoundCount(restoredRounds);
    setCompletionMode(restoredMode);

    persistSnapshot({
      activeTaskId: targetTask.id,
      boatPositionZone: savedTargetState.boatPositionZone,
      firstTurnActor: savedTargetState.firstTurnActor,
      turnDurationSeconds: restoredDuration,
      planStrategy: savedTargetState.planStrategy,
      waitingActivityId: savedTargetState.waitingActivityId as WaitingActivityId,
      executionPhase: restoredPhase,
      completedRoundCount: restoredRounds,
      completionMode: restoredMode,
      completedForTaskId: restoredPhase === 'OBSERVED_RESULT' ? targetTask.id : null,
      waterwheelOpen: restoredWaterwheel,
      lighthouseLit: restoredLighthouse,
    });
  };

  // 直接移动玩具船到不同水域/码头
  const handleMoveBoatToZone = (zone: BoatPositionZone) => {
    sounds.playWaterSplash?.();
    executionRunCompletedRef.current = false;
    setBoatPositionZone(zone);
    setExecutionPhase('PLANNING');
    setCompletedRoundCount(0);
    setCompletionMode(null);
    const zoneMeta = BOAT_ZONE_META.find((z) => z.zone === zone);
    persistSnapshot({
      boatPositionZone: zone,
      executionPhase: 'PLANNING',
      completedRoundCount: 0,
      completionMode: null,
      completedForTaskId: null,
    });
    if (zoneMeta) {
      speechNarrator.speak(`你把小木船移到了「${zoneMeta.label}」。`, undefined, undefined, { speakerId, sceneId: 'toy_boat_negotiation' });
    }
  };

  // 设置谁先玩
  const handleSetFirstTurnActor = (actor: FirstTurnActor) => {
    sounds.playClick();
    executionRunCompletedRef.current = false;
    setFirstTurnActor(actor);
    const autoZone: BoatPositionZone =
      actor === 'rabbit' ? 'RABBIT_DOCK' : actor === 'bear' ? 'BEAR_DOCK' : 'CENTER_POND';
    const nextStrategy: PlanStrategyType =
      actor === 'both' ? 'COOPERATE_ROLES' : planStrategy;
    setBoatPositionZone(autoZone);
    setPlanStrategy(nextStrategy);
    setExecutionPhase('PLANNING');
    setCompletedRoundCount(0);
    setCompletionMode(null);

    persistSnapshot({
      firstTurnActor: actor,
      boatPositionZone: autoZone,
      planStrategy: nextStrategy,
      executionPhase: 'PLANNING',
      completedRoundCount: 0,
      completionMode: null,
      completedForTaskId: null,
    });
  };

  // 设置真实轮流秒数 (3秒 或 5秒)
  const handleSetTurnDuration = (seconds: 3 | 5) => {
    sounds.playClick();
    executionRunCompletedRef.current = false;
    setTurnDurationSeconds(seconds);
    setSecondsLeftInRound(seconds);
    setExecutionPhase('PLANNING');
    setCompletedRoundCount(0);
    setCompletionMode(null);
    persistSnapshot({
      turnDurationSeconds: seconds,
      executionPhase: 'PLANNING',
      completedRoundCount: 0,
      completionMode: null,
      completedForTaskId: null,
    });
    speechNarrator.speak(`已设置每轮真实倒计时 ${seconds} 秒，到点就摇铃交接！`, undefined, undefined, { speakerId, sceneId: 'toy_boat_negotiation' });
  };

  // 选择协商方案类型
  const handleSelectPlanStrategy = (strategy: PlanStrategyType) => {
    sounds.playClick();
    executionRunCompletedRef.current = false;
    setPlanStrategy(strategy);
    let nextWait = waitingActivityId;
    let nextActor = firstTurnActor;
    if (strategy === 'COOPERATE_ROLES') {
      nextActor = 'both';
      nextWait = 'wait_cargo_crane';
    } else if (strategy === 'EXCHANGE_ALT') {
      if (nextActor === 'both') nextActor = 'rabbit';
      nextWait = 'wait_sand_digger';
    } else if (strategy === 'TURN_WAIT' && nextActor === 'both') {
      nextActor = 'rabbit';
    }
    setFirstTurnActor(nextActor);
    setWaitingActivityId(nextWait);
    setExecutionPhase('PLANNING');
    setCompletedRoundCount(0);
    setCompletionMode(null);

    persistSnapshot({
      planStrategy: strategy,
      firstTurnActor: nextActor,
      waitingActivityId: nextWait,
      executionPhase: 'PLANNING',
      completedRoundCount: 0,
      completionMode: null,
      completedForTaskId: null,
    });
  };

  // 选择等待方的具体活动/替代道具
  const handleSelectWaitingActivity = (actId: WaitingActivityId) => {
    sounds.playClick();
    executionRunCompletedRef.current = false;
    setWaitingActivityId(actId);
    setExecutionPhase('PLANNING');
    setCompletedRoundCount(0);
    setCompletionMode(null);
    persistSnapshot({
      waitingActivityId: actId,
      executionPhase: 'PLANNING',
      completedRoundCount: 0,
      completionMode: null,
      completedForTaskId: null,
    });
  };

  // 点击开始执行方案：进入可观察实验阶段（P1-B：此时伙伴只记忆“你刚才安排了什么”，绝不提前宣告结果已发生）
  const handleExecutePlan = () => {
    sounds.playKalimbaBloom();
    executionRunCompletedRef.current = false;
    hadManualEarlyHandoffRef.current = false;

    const startZone: BoatPositionZone =
      firstTurnActor === 'rabbit'
        ? 'RABBIT_DOCK'
        : firstTurnActor === 'bear'
          ? 'BEAR_DOCK'
          : 'CENTER_POND';

    setActiveExecutionRound(1);
    setSecondsLeftInRound(turnDurationSeconds);
    setBoatPositionZone(startZone);
    setExecutionPhase('RUNNING');
    setCompletedRoundCount(0);
    setCompletionMode(null);

    persistSnapshot(
      {
        boatPositionZone: startZone,
        executionPhase: 'RUNNING',
        completedRoundCount: 0,
        completionMode: null,
        completedForTaskId: null,
      },
      'ARRANGED_OR_STARTED'
    );
    speechNarrator.speak(
      `开始执行你的协商方案！${evaluation.round1ActionText}。看一看水塘里的小船和两只小动物的动作吧！`,
      undefined,
      undefined,
      { speakerId, sceneId: 'toy_boat_negotiation' }
    );
  };

  // Wave 14：拨动上下游双木闸机关（提莫兔开上游木闸 + 波波熊接下游水湾）
  const handleToggleSluiceLever = (which: 'upstream' | 'downstream') => {
    sounds.playWoodLatch?.();
    const nextUp = which === 'upstream' ? !upstreamSluiceOpen : upstreamSluiceOpen;
    const nextDown = which === 'downstream' ? !downstreamSluiceOpen : downstreamSluiceOpen;
    setUpstreamSluiceOpen(nextUp);
    setDownstreamSluiceOpen(nextDown);

    if (nextUp && nextDown) {
      sounds.playWaterSplash?.();
      setBoatPositionZone('CANAL_HARBOR');
      if (executionPhase === 'PLANNING') {
        setFirstTurnActor('both');
        setPlanStrategy('COOPERATE_ROLES');
        persistSnapshot({
          boatPositionZone: 'CANAL_HARBOR',
          firstTurnActor: 'both',
          planStrategy: 'COOPERATE_ROLES',
        });
      }
      speechNarrator.speak(SLUICE_COOP_SUCCESS_SPOKEN, undefined, undefined, { speakerId, sceneId: 'toy_boat_negotiation' });
    }
  };

  // Wave 27：拨动岸边水车木拨轮
  const handleToggleWaterwheel = () => {
    const nextOpen = !waterwheelOpen;
    sounds.playWaterSplash?.();
    setWaterwheelOpen(nextOpen);
    persistSnapshot({ waterwheelOpen: nextOpen });
  };

  // Wave 27：开关岸边小灯塔光束
  const handleToggleLighthouse = () => {
    const nextLit = !lighthouseLit;
    sounds.playLanternGlow?.();
    setLighthouseLit(nextLit);
    persistSnapshot({ lighthouseLit: nextLit });
  };

  // 手动提前摇铃交接（P0-A：明确标记为 MANUAL_EARLY_HANDOFF 主动提前交接，不得冒充完整等待）
  const handleAdvanceRoundOrComplete = () => {
    if (executionPhase !== 'RUNNING' || executionRunCompletedRef.current) return;
    sounds.playClick();
    hadManualEarlyHandoffRef.current = true;

    if (activeExecutionRound === 1) {
      const nextZone: BoatPositionZone =
        firstTurnActor === 'rabbit'
          ? 'BEAR_DOCK'
          : firstTurnActor === 'bear'
            ? 'RABBIT_DOCK'
            : 'CANAL_HARBOR';
      setActiveExecutionRound(2);
      setSecondsLeftInRound(turnDurationSeconds);
      setBoatPositionZone(nextZone);
      persistSnapshot(
        {
          boatPositionZone: nextZone,
          executionPhase: 'RUNNING',
          completedRoundCount: 1,
          completionMode: null,
          completedForTaskId: null,
        },
        'ARRANGED_OR_STARTED'
      );
      speechNarrator.speak(
        `主动提前摇铃交接！现在进入第 2 轮：${evaluation.round2ActionText}`,
        undefined,
        undefined,
        { speakerId, sceneId: 'toy_boat_negotiation' }
      );
      return;
    }

    finalizeCurrentExecution('MANUAL_BUTTON');
  };

  // 随时重新协商修改安排
  const handleRenegotiate = () => {
    sounds.playClick();
    executionRunCompletedRef.current = false;
    hadManualEarlyHandoffRef.current = false;
    setExecutionPhase('PLANNING');
    setUpstreamSluiceOpen(false);
    setDownstreamSluiceOpen(false);
    setWaterwheelOpen(false);
    setLighthouseLit(false);
    setActiveExecutionRound(1);
    setSecondsLeftInRound(turnDurationSeconds);
    setCompletedRoundCount(0);
    setCompletionMode(null);
    persistSnapshot({
      executionPhase: 'PLANNING',
      completedRoundCount: 0,
      completionMode: null,
      completedForTaskId: null,
      waterwheelOpen: false,
      lighthouseLit: false,
    });
    speechNarrator.speak('我们停下来重新商量！你可以调整谁先玩、每轮几秒或者换成合作方案。', undefined, undefined, { speakerId, sceneId: 'toy_boat_negotiation' });
  };

  const handleExitGame = () => {
    speechNarrator.stop();
    onExit();
  };

  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const stableExitBoatRef = useRef(() => {
    speechNarrator.stop();
    onExitRef.current?.();
  });

  useModalReliability({
    isOpen: Boolean(onExit) && !embeddedInHub,
    onClose: stableExitBoatRef.current,
  });

  if (!isApproved) {
    return (
      <div
        data-testid="audit-gate-blocked"
        className="qy-book-surface qy-storybook-parchment qy-paper-cream p-6 sm:p-8 bg-[var(--qy-ochre-bg)] rounded-3xl border-2 border-[var(--qy-ochre-border)] text-[var(--qy-pebble-ink)] text-center space-y-4 my-4 max-w-xl mx-auto"
      >
        <div className="w-16 h-16 bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] rounded-2xl flex items-center justify-center mx-auto shadow-inner">
          <svg viewBox="0 0 32 32" className="w-9 h-9" aria-hidden="true" fill="none">
            <path d="M16 27V12" stroke="var(--qy-moss-ink)" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M16 14C12 11 8 13 8 18C13 18 15 16 16 14Z" fill="var(--qy-moss-border)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
            <path d="M16 17C20 14 24 16 24 21C19 21 17 19 16 17Z" fill="var(--qy-moss-ink)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
          </svg>
        </div>
        <h3 className="text-lg sm:text-xl font-black text-[var(--qy-ochre-ink)]">这个小游戏暂时休息中</h3>
        <p className="text-xs sm:text-sm text-[var(--qy-pebble-ink)] leading-relaxed font-medium">
          身边的大人在家庭设置里暂时收起了「小船协商」，你可以先回小岛去呼吸角、晴雨气象台或玩别的小剧场哦！
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleExitGame}
            className="min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-6 py-3 bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-md text-[var(--qy-paper-cream-0)] font-black rounded-2xl text-sm active:scale-[0.97] transition-all motion-reduce:transition-none cursor-pointer shadow-sm flex items-center justify-center"
          >
            回小岛玩其他活动
          </button>
        </div>
      </div>
    );
  }

  const renderSatisfactionBadge = (level: NeedSatisfactionLevel, text: string) => {
    const colorClass =
      level === 'HIGH_SATISFIED'
        ? 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)]'
        : level === 'MODERATE_WAITING'
          ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
          : 'bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border-[var(--qy-hibiscus-border)]';
    return (
      <span className={`inline-block text-xs font-black px-2 py-0.5 rounded-full border ${colorClass}`}>
        {text}
      </span>
    );
  };

  // 计算当前轮次谁正在开船、谁在岸上配合/等待（用于 RUNNING 阶段动态展示）
  const isRabbitOnBoatNow =
    firstTurnActor === 'both' ||
    (executionPhase === 'RUNNING' && activeExecutionRound === 1 && firstTurnActor === 'rabbit') ||
    (executionPhase === 'RUNNING' && activeExecutionRound === 2 && firstTurnActor === 'bear') ||
    (executionPhase !== 'RUNNING' && firstTurnActor === 'rabbit');

  const isBearOnBoatNow =
    firstTurnActor === 'both' ||
    (executionPhase === 'RUNNING' && activeExecutionRound === 1 && firstTurnActor === 'bear') ||
    (executionPhase === 'RUNNING' && activeExecutionRound === 2 && firstTurnActor === 'rabbit') ||
    (executionPhase !== 'RUNNING' && firstTurnActor === 'bear');

  const currentWaitActivityMeta =
    WAITING_ACTIVITY_OPTIONS.find((w) => w.id === waitingActivityId) || WAITING_ACTIVITY_OPTIONS[0];

  const isSluiceTask = task.id === 'task_rain_canal_sluice_coop';
  const isWaterwheelTask = task.id === 'task_waterwheel_mill_coop';
  const isLighthouseTask = task.id === 'task_twilight_lighthouse_escort';
  const coachAdvice = deriveAdventureSmartCoachAdvice({
    gameId: 'toy_boat',
    companionId: personalization.companionId,
    boatExecutionPhase: executionPhase,
    hasPredictedOutcome: Boolean(predictedOutcome),
    upstreamSluiceOpen: isSluiceTask ? upstreamSluiceOpen : undefined,
    downstreamSluiceOpen: isSluiceTask ? downstreamSluiceOpen : undefined,
    waterwheelOpen: isWaterwheelTask ? waterwheelOpen : undefined,
    lighthouseLit: isLighthouseTask ? lighthouseLit : undefined,
  });

  const activeTaskChildCopy = BOAT_TASK_CHILD_COPY[task.id] ?? {
    shortHint: task.title,
    sceneCue: '⛵ 一起商量怎么开小船吧',
  };

  return (
    <div
      data-testid="toy-boat-negotiation-game"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface qy-storybook-parchment qy-paper-cream w-full min-w-0 max-w-4xl mx-auto bg-[var(--qy-moss-bg)]/40 rounded-3xl border-2 border-[var(--qy-moss-border)] shadow-[var(--qy-shadow-lift-2)] overflow-hidden flex flex-col my-1"
    >
      {/* 仅独立打开时展示 2.5D 外层剧场横幅与完整顶栏；嵌入游戏集时改用紧凑状态条 */}
      {!embeddedInHub ? (
        <>
          {/* Stage 11.3: 玩具小船协商记专属 2.5D 林间溪流双木码头与红金帆船动态绘本横幅 */}
          <div
            data-testid="v2-game-stage-toy-boat"
            data-3d-stage="true"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            className="qy-3d-diorama-stage relative w-full h-32 sm:h-40 overflow-hidden border-b-2 border-[var(--qy-moss-border)]/80"
          >
            <div className="qy-3d-diorama-plane relative w-full h-full">
              <div
                aria-hidden="true"
                style={{
                  backgroundImage: "url('/visual-v2/scene-stage/game_toy_boat.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center 55%',
                }}
                className="qy-3d-backdrop absolute inset-0 qy-scene-breathe"
              />
              <LivingStorybookStageOverlay theme="game_toy_boat" compact={true} mode="ambient-only" />
              <div className="qy-3d-foreground absolute bottom-2 inset-x-3.5 z-25 flex items-center justify-between text-xs font-black text-[var(--qy-twilight-ink)] pointer-events-none">
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--qy-twilight-bg)]/92 border border-[var(--qy-twilight-border)]/80 text-[var(--qy-twilight-ink)] shadow-2xs">
                  ⛵ 玩具小船协商记 · 阳光溪流双岸码头剧场
                </span>
                <span className="hidden sm:inline px-2.5 py-0.5 rounded-full bg-[var(--qy-ochre-bg)]/92 border border-[var(--qy-ochre-border)]/80 text-[var(--qy-ochre-ink)] shadow-2xs">
                  沙漏轮流开船 · 双岸合作共赢
                </span>
              </div>
            </div>
          </div>

          {/* 顶部紧凑标题栏 */}
          <div className="bg-linear-to-r from-[var(--qy-moss-bg)] via-[var(--qy-twilight-bg)] to-[var(--qy-twilight-bg)] px-3 sm:px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 border-b border-[var(--qy-moss-border)] min-w-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[var(--qy-moss-bg)]/90 flex items-center justify-center shrink-0 shadow-xs">
                <ToySailboatPortrait className="w-7 h-7" />
              </div>
              <div className="min-w-0 flex-1">
                <span
                  data-testid="v2-game-toy-boat-pinyin"
                  className="text-xs font-bold text-[var(--qy-moss-ink)]/90 tracking-wide block leading-snug mb-0.5 break-words"
                >
                  {MINI_GAME_PINYIN_LEXICON.game_toy_boat.pinyin}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-sm sm:text-xl font-black text-[var(--qy-moss-ink)]">
                    {MINI_GAME_PINYIN_LEXICON.game_toy_boat.title}
                  </h2>
                  <span
                    data-testid="toy-boat-completed-count"
                    className="text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] px-2 py-0.5 rounded-full font-black"
                  >
                    已完成 {completedTaskIds.filter((id) => TOY_BOAT_TASKS.some((t) => t.id === id)).length}/{TOY_BOAT_TASKS.length} 个协商任务
                    {' · '}全扩展 {completedTaskIds.filter((id) => ALL_TOY_BOAT_TASKS.some((t) => t.id === id)).length}/{ALL_TOY_BOAT_TASKS.length} 关
                    {completedTaskIds.includes('task_rain_canal_sluice_coop')
                      ? ' · 双闸挑战已通航'
                      : ' · 含雨后双闸挑战'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExitGame}
              className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] sm:min-h-[56px] px-3 py-1.5 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border border-[var(--qy-moss-border)] text-xs font-bold cursor-pointer flex items-center justify-center shrink-0"
              aria-label="离开游戏"
            >
              离开小岛
            </button>
          </div>
        </>
      ) : (
        <div className="bg-linear-to-r from-[var(--qy-moss-bg)] via-[var(--qy-twilight-bg)] to-[var(--qy-twilight-bg)] px-2.5 py-0.5 flex items-center justify-between gap-2 border-b border-[var(--qy-moss-border)] min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            <span
              data-testid="toy-boat-completed-count"
              className="text-xs bg-[var(--qy-paper-cream-0)]/90 text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] px-2.5 py-0.5 rounded-full font-black whitespace-nowrap shrink-0"
            >
              已完成 {completedTaskIds.filter((id) => TOY_BOAT_TASKS.some((t) => t.id === id)).length}/{TOY_BOAT_TASKS.length}
              {' · '}全扩展 {completedTaskIds.filter((id) => ALL_TOY_BOAT_TASKS.some((t) => t.id === id)).length}/{ALL_TOY_BOAT_TASKS.length} 关
            </span>
            <span className="hidden sm:inline text-xs font-bold text-[var(--qy-twilight-ink)] whitespace-nowrap shrink-0">
              {completedTaskIds.includes('task_rain_canal_sluice_coop')
                ? '· 双闸挑战已通航'
                : '· 含雨后双闸挑战'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRenegotiate}
            className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-2.5 py-1 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border border-[var(--qy-moss-border)] text-xs font-bold cursor-pointer flex items-center justify-center shrink-0"
            aria-label="重新布置小船协商"
          >
            重来
          </button>
        </div>
      )}

      <div className="p-2 sm:p-3.5 space-y-2.5 sm:space-y-3 min-w-0">
        {/* 六个任务单排横滑卡片条（全视口单行紧凑横滑不折行，确保手机端舞台顶边 y <= 360px） */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 pb-0.5">
          {ALL_TOY_BOAT_TASKS.map((t) => {
            const isSelected = t.id === task.id;
            const isDone = completedTaskIds.includes(t.id);
            const childHint = BOAT_TASK_CHILD_COPY[t.id]?.shortHint ?? t.title;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`boat-task-tab-${t.id}`}
                onClick={() => handleSelectTask(t.id)}
                className={`qy-paper-card qy-3d-wood-tile focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] min-w-[56px] shrink-0 px-2.5 py-1.5 rounded-2xl border-2 text-left cursor-pointer flex flex-col justify-center ${
                  isSelected
                    ? 'bg-[var(--qy-moss-bg)] hover:bg-[#DBE8DA] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] shadow-xs ring-2 ring-[var(--qy-moss-border)]'
                    : 'bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] border-[var(--qy-pebble-border)] hover:border-[var(--qy-moss-border)] text-[var(--qy-pebble-ink)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span className="text-xs font-black whitespace-nowrap">{t.badge}：{t.title}</span>
                  {isDone && (
                    <span
                      data-testid={`boat-task-done-badge-${t.id}`}
                      className="text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] px-1.5 py-0.5 rounded-full font-black shrink-0"
                    >
                      已验证
                    </span>
                  )}
                </div>
                <span className="text-xs text-[var(--qy-pebble-ink)] font-bold whitespace-nowrap mt-0.5">
                  {childHint}
                </span>
              </button>
            );
          })}
        </div>

        {/* 1. 核心视觉中心：可移动玩具船水塘立体 3D 分层溪流与双闸舞台 */}
        <div
          ref={riverStageRef}
          data-testid="toy-boat-3d-stage"
          data-3d-stage="true"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={updateRiverTiltFromPointer}
          onPointerMove={updateRiverTiltFromPointer}
          onPointerUp={resetRiverTilt}
          onPointerCancel={resetRiverTilt}
          onPointerLeave={resetRiverTilt}
          className="qy-river-stage qy-3d-diorama-stage touch-pan-y relative overflow-hidden rounded-2xl border-2 border-[var(--qy-moss-border)] p-2.5 sm:p-3 shadow-inner min-w-0 bg-[#FAF7F0]"
        >
          <div
            className="qy-3d-diorama-plane relative space-y-2.5"
            style={
              reducedMotion
                ? undefined
                : { transform: `rotateX(${riverTilt.x}deg) rotateY(${riverTilt.y}deg)` }
            }
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 overflow-hidden rounded-[inherit]"
            >
              <div
                className="qy-3d-backdrop absolute inset-0"
                style={{
                  backgroundImage:
                    "linear-gradient(to bottom, rgba(250,247,240,0.22), rgba(250,247,240,0.84)), url('/visual-v2/scene-stage/game_toy_boat.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center top',
                }}
              />
              <div className="qy-3d-water-wave pointer-events-none absolute inset-x-0 top-10 bottom-0 opacity-75" />
              <div
                aria-hidden="true"
                className="qy-3d-specular"
                style={
                  {
                    '--qy-specular-x': `${riverSpecular.x}%`,
                    '--qy-specular-y': `${riverSpecular.y}%`,
                    opacity: reducedMotion || !riverSpecular.active ? 0 : 1,
                  } as React.CSSProperties
                }
              />
            </div>

            <div className="qy-3d-foreground relative z-10 flex flex-wrap items-center justify-between gap-1.5">
              <div className="text-xs font-black text-[var(--qy-moss-ink)] bg-[var(--qy-paper-cream-0)]/92 px-2.5 py-1 rounded-xl border border-[var(--qy-moss-border)]">
                {activeTaskChildCopy.sceneCue}
              </div>
              <div
                data-testid="boat-execution-status-badge"
                data-phase={executionPhase}
                className="text-xs font-black bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)] px-2.5 py-1 rounded-xl"
              >
                {executionPhase === 'PLANNING'
                  ? '🛠️ 阶段 1：布置协商计划'
                  : executionPhase === 'RUNNING'
                    ? `⏱️ 阶段 2：正在执行第 ${activeExecutionRound}/2 轮（剩余 ${secondsLeftInRound} 秒）`
                    : '✅ 阶段 3：已观察实验结果'}
              </div>
            </div>

            {/* 立体分层溪流码头槽位 */}
            <div className="qy-3d-midground qy-3d-water-wave relative z-10 bg-[var(--qy-twilight-bg)]/55 rounded-2xl border-2 border-[var(--qy-twilight-border)] p-2.5 space-y-2 min-w-0 shadow-inner">
              <div className="flex items-center justify-between text-xs font-black text-[var(--qy-twilight-ink)]">
                <span>
                  ⛵ 点选码头移船（当前：{BOAT_ZONE_META.find((z) => z.zone === boatPositionZone)?.label}）
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BOAT_ZONE_META.map((z) => {
                  const hasBoatHere = boatPositionZone === z.zone;
                  const isWoodBank = z.zone === 'RABBIT_DOCK' || z.zone === 'BEAR_DOCK';
                  return (
                    <button
                      key={z.zone}
                      type="button"
                      data-testid={`move-boat-zone-${z.zone}`}
                      aria-pressed={hasBoatHere}
                      data-has-boat={hasBoatHere ? 'true' : 'false'}
                      onClick={() => handleMoveBoatToZone(z.zone)}
                      className={`qy-3d-wood-tile focus-visible:ring-4 focus-visible:ring-[var(--qy-twilight-border)] qy-dock min-h-[64px] min-w-[56px] p-2 rounded-xl border-2 cursor-pointer flex flex-col items-center justify-center relative overflow-hidden ${
                        hasBoatHere
                          ? 'bg-[var(--qy-paper-cream-0)] hover:bg-[#F3EEE3] border-[var(--qy-moss-border)] shadow-md ring-2 ring-[var(--qy-moss-border)] scale-102'
                          : isWoodBank
                            ? 'bg-[var(--qy-ochre-bg)]/85 border-[var(--qy-ochre-border)] hover:bg-[var(--qy-paper-cream-0)]/95 text-[var(--qy-ochre-ink)]'
                            : 'bg-[var(--qy-twilight-bg)]/85 border-[var(--qy-twilight-border)] hover:bg-[var(--qy-paper-cream-0)]/90 text-[var(--qy-twilight-ink)]'
                      }`}
                    >
                    {hasBoatHere ? (
                      <div className="relative flex items-center justify-center">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -inset-1 rounded-full border border-[#3A6D8C]/45 qy-water-ripple-ring"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -bottom-1 inset-x-2 h-2 rounded-full bg-[var(--qy-twilight-ink)]/20 blur-[1px]"
                        />
                        <ToySailboatPortrait
                          hasCargo={
                            planStrategy === 'COOPERATE_ROLES' ||
                            waitingActivityId === 'wait_cargo_crane'
                          }
                          isSailing={executionPhase === 'RUNNING'}
                          className="w-16 h-16 sm:w-20 sm:h-20 relative z-10"
                        />
                      </div>
                    ) : (
                      <div className="px-2 py-1 rounded-full border-2 border-dashed border-[var(--qy-twilight-border)] flex items-center justify-center text-xs font-black text-[var(--qy-twilight-ink)]">
                        {isWoodBank ? '木头泊位' : '溪流水道'}
                      </div>
                    )}
                    <span className="text-xs font-black text-[var(--qy-pebble-ink)] mt-1 break-words max-w-full">
                      {z.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wave 14：雨后水渠双木闸上下游协同拨杆机关 */}
          <div
            data-testid="boat-dual-sluice-stage"
            data-both-open={upstreamSluiceOpen && downstreamSluiceOpen ? 'true' : 'false'}
            className={`qy-3d-midground relative z-10 bg-[var(--qy-paper-cream-0)]/92 rounded-2xl border-2 border-[var(--qy-ochre-border)] p-3 space-y-2.5 shadow-2xs ${
              !reducedMotion && coachAdvice.pulseTarget === 'sluice-lever' ? 'qy-3d-coach-pulse' : ''
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="qy-3d-standee w-24 h-20 sm:w-28 sm:h-20 rounded-xl overflow-hidden border border-[var(--qy-ochre-border)] bg-[var(--qy-twilight-bg)] shrink-0 flex items-center justify-center">
                <img
                  src="/visual-v2/storybook-v4/props/river_sluice_gate.webp"
                  alt="雨后水渠双木闸门"
                  draggable={false}
                  className="w-full h-full object-contain p-1"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied === 'true') return;
                    img.dataset.fallbackApplied = 'true';
                    img.src = '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';
                  }}
                />
              </div>

              <div className="flex-1 min-w-0 space-y-1 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  <span className="text-xs sm:text-sm font-black text-[var(--qy-ochre-ink)]">
                    🪵 双木闸协同拨杆台
                  </span>
                  {upstreamSluiceOpen && downstreamSluiceOpen ? (
                    <span
                      data-testid="boat-dual-sluice-sailing-badge"
                      className="text-xs font-black px-2.5 py-0.5 rounded-full bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)]"
                    >
                      ⛵ 双闸齐开 · 小木船顺着清澈水波平稳通航啦
                    </span>
                  ) : (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border border-[var(--qy-twilight-border)]">
                      点按两支木拨杆，让上下游默契配合
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--qy-pebble-ink)] font-medium leading-relaxed">
                  单开一道木闸水波还不够通畅；当提莫兔和波波熊一起拨开上下游木闸，小木船就能顺流驶进水渠港湾！
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="boat-sluice-lever-upstream"
                data-lever-state={upstreamSluiceOpen ? 'open' : 'closed'}
                aria-pressed={upstreamSluiceOpen}
                onClick={() => handleToggleSluiceLever('upstream')}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3.5 py-2.5 rounded-xl border-2 border-b-4 text-left cursor-pointer flex items-center justify-between gap-2 ${
                  upstreamSluiceOpen
                    ? 'bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] text-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] shadow-xs'
                    : 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)] hover:border-[var(--qy-ochre-ink)]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`inline-block w-3 h-6 rounded-full border transition-transform duration-200 motion-reduce:transition-none shrink-0 ${
                      upstreamSluiceOpen
                        ? 'bg-[var(--qy-ochre-bg)] border-[var(--qy-paper-cream-0)] -rotate-18'
                        : 'bg-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)] rotate-12'
                    }`}
                  />
                  <span className="text-xs font-black">🐰 提莫兔开上游木闸</span>
                </span>
                <span
                  className={`text-xs font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                    upstreamSluiceOpen
                      ? 'bg-[var(--qy-paper-cream-0)]/20 text-[var(--qy-paper-cream-0)]'
                      : 'bg-[var(--qy-paper-cream-0)]/85 text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)]'
                  }`}
                >
                  {upstreamSluiceOpen ? '已拉起 ✓' : '点击拨杆'}
                </span>
              </button>

              <button
                type="button"
                data-testid="boat-sluice-lever-downstream"
                data-lever-state={downstreamSluiceOpen ? 'open' : 'closed'}
                aria-pressed={downstreamSluiceOpen}
                onClick={() => handleToggleSluiceLever('downstream')}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3.5 py-2.5 rounded-xl border-2 border-b-4 text-left cursor-pointer flex items-center justify-between gap-2 ${
                  downstreamSluiceOpen
                    ? 'bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] text-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] shadow-xs'
                    : 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)] hover:border-[var(--qy-ochre-ink)]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`inline-block w-3 h-6 rounded-full border transition-transform duration-200 motion-reduce:transition-none shrink-0 ${
                      downstreamSluiceOpen
                        ? 'bg-[var(--qy-ochre-bg)] border-[var(--qy-paper-cream-0)] rotate-18'
                        : 'bg-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)] -rotate-12'
                    }`}
                  />
                  <span className="text-xs font-black">🐻 波波熊接下游水湾</span>
                </span>
                <span
                  className={`text-xs font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                    downstreamSluiceOpen
                      ? 'bg-[var(--qy-paper-cream-0)]/20 text-[var(--qy-paper-cream-0)]'
                      : 'bg-[var(--qy-paper-cream-0)]/85 text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)]'
                  }`}
                >
                  {downstreamSluiceOpen ? '已接应 ✓' : '点击拨杆'}
                </span>
              </button>
            </div>

            {/* Wave 27：水车木拨轮与岸边小灯塔光束开关 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-[var(--qy-pebble-border)]">
              <button
                type="button"
                data-testid="boat-waterwheel-toggle"
                data-waterwheel-open={waterwheelOpen ? 'true' : 'false'}
                aria-pressed={waterwheelOpen}
                onClick={handleToggleWaterwheel}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-twilight-border)] px-3.5 py-2.5 rounded-xl border-2 border-b-4 text-left cursor-pointer flex items-center justify-between gap-2 ${
                  waterwheelOpen
                    ? 'bg-[var(--qy-twilight-ink)] hover:bg-[#193242] text-[var(--qy-paper-cream-0)] border-[var(--qy-twilight-border)] shadow-xs'
                    : 'bg-[var(--qy-twilight-bg)] hover:bg-[#DCE7EE] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)]'
                } ${!reducedMotion && coachAdvice.pulseTarget === 'boat-waterwheel' ? 'qy-3d-coach-pulse' : ''}`}
              >
                <span className="text-xs font-black">🎡 岸边水车木拨轮</span>
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-[var(--qy-paper-cream-0)]/90 text-[var(--qy-twilight-ink)] shrink-0">
                  {waterwheelOpen ? '水车转动中 ✓' : '拨动水车'}
                </span>
              </button>

              <button
                type="button"
                data-testid="boat-lighthouse-toggle"
                data-lighthouse-lit={lighthouseLit ? 'true' : 'false'}
                aria-pressed={lighthouseLit}
                onClick={handleToggleLighthouse}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3.5 py-2.5 rounded-xl border-2 border-b-4 text-left cursor-pointer flex items-center justify-between gap-2 ${
                  lighthouseLit
                    ? 'bg-[var(--qy-ochre-ink)] hover:bg-[#463013] text-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)] shadow-xs'
                    : 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
                } ${!reducedMotion && coachAdvice.pulseTarget === 'boat-lighthouse' ? 'qy-3d-coach-pulse' : ''}`}
              >
                <span className="text-xs font-black">🏮 岸边小灯塔光束开关</span>
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-[var(--qy-paper-cream-0)]/90 text-[var(--qy-ochre-ink)] shrink-0">
                  {lighthouseLit ? '暖光亮起 ✓' : '点亮灯塔'}
                </span>
              </button>
            </div>
          </div>

          {/* 执行阶段实时动态实验画面条（P1-A：执行阶段重点展示谁在玩、谁在等、时间流逝） */}
          {executionPhase === 'RUNNING' && (
            <div
              data-testid="running-experiment-live-stage"
              className="bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)] rounded-2xl p-3 space-y-2 shadow-md"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-black">
                <span>
                  🌊 第 {activeExecutionRound}/2 轮实验进行中：
                  {activeExecutionRound === 1
                    ? evaluation.round1ActionText
                    : evaluation.round2ActionText}
                </span>
                <span
                  data-testid="running-countdown-seconds"
                  className="bg-[var(--qy-ochre-bg)] text-[var(--qy-pebble-ink)] px-2.5 py-0.5 rounded-full font-black shrink-0"
                >
                  倒数 {secondsLeftInRound} 秒
                </span>
              </div>
              <div className="w-full h-2.5 bg-[var(--qy-moss-ink)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--qy-ochre-bg)] transition-all duration-500"
                  style={{
                    width: `${Math.max(10, Math.round((secondsLeftInRound / turnDurationSeconds) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* 两个角色的实时需求状态与动作表情卡片（Sprint 3 A4：规划时只展示愿望与可能影响，运行后才由角色动作、表情与结果体现满意度） */}
          <div className="qy-3d-foreground relative z-10 grid grid-cols-2 gap-2.5">
            {/* 小兔提莫 */}
            <div
              data-testid="rabbit-reaction-card"
              data-satisfaction={
                executionPhase === 'OBSERVED_RESULT'
                  ? evaluation.rabbitSatisfaction
                  : 'PENDING_OBSERVATION'
              }
              className="qy-3d-book-stack bg-[var(--qy-paper-cream-0)]/95 rounded-2xl border-2 border-[var(--qy-hibiscus-border)] p-2.5 flex flex-col sm:flex-row items-center sm:items-start gap-2 shadow-2xs min-w-0"
            >
              <div className="flex flex-col items-center shrink-0">
                <AnimalFriendPortrait
                  type="rabbit"
                  satisfaction={
                    executionPhase === 'OBSERVED_RESULT'
                      ? evaluation.rabbitSatisfaction
                      : 'MODERATE_WAITING'
                  }
                  isActiveTurn={isRabbitOnBoatNow}
                  isUsingAltProp={waitingActivityId !== 'wait_empty_hands'}
                  className="w-20 h-20 sm:w-24 sm:h-24"
                />
                <span className="text-xs font-black text-[var(--qy-pebble-ink)] mt-0.5">小兔提莫</span>
              </div>
              <div className="flex-1 min-w-0 space-y-1 text-center sm:text-left">
                <div className="text-xs font-bold text-[var(--qy-pebble-ink)]">{task.rabbitNeedLabel}</div>
                {executionPhase === 'OBSERVED_RESULT' ? (
                  renderSatisfactionBadge(
                    evaluation.rabbitSatisfaction,
                    evaluation.rabbitStatusLabel
                  )
                ) : (
                  <span
                    data-testid="rabbit-planning-wish-badge"
                    className="inline-block text-xs font-black px-2 py-0.5 rounded-full border bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)]"
                  >
                    {executionPhase === 'PLANNING'
                      ? '🌱 愿望与可能影响（待运行观察）'
                      : '⏱️ 正在试航观察反应…'}
                  </span>
                )}
                <p className="text-xs font-black text-[var(--qy-pebble-ink)] leading-snug">
                  {executionPhase === 'PLANNING'
                    ? isRabbitOnBoatNow
                      ? '心愿：想快点开小船看荷叶！如果我先上船，岸上的小熊会怎么等呢？'
                      : waitingActivityId === 'wait_empty_hands'
                        ? '可能的影响：如果让我空手在岸边干等太久，我可能会着急跺脚哦！'
                        : `可能的影响：在岸上玩「${currentWaitActivityMeta.label}」，也许等待会更有趣？`
                    : executionPhase === 'RUNNING'
                      ? isRabbitOnBoatNow
                        ? '正在小船上掌舵航行中…'
                        : `正在岸边等待交接（${currentWaitActivityMeta.label}）…`
                      : evaluation.rabbitSpokenReaction}
                </p>
              </div>
            </div>

            {/* 小熊波波 */}
            <div
              data-testid="bear-reaction-card"
              data-satisfaction={
                executionPhase === 'OBSERVED_RESULT'
                  ? evaluation.bearSatisfaction
                  : 'PENDING_OBSERVATION'
              }
              className="qy-3d-book-stack bg-[var(--qy-paper-cream-0)]/95 rounded-2xl border-2 border-[var(--qy-ochre-border)] p-2.5 flex flex-col sm:flex-row items-center sm:items-start gap-2 shadow-2xs min-w-0"
            >
              <div className="flex flex-col items-center shrink-0">
                <AnimalFriendPortrait
                  type="bear"
                  satisfaction={
                    executionPhase === 'OBSERVED_RESULT'
                      ? evaluation.bearSatisfaction
                      : 'MODERATE_WAITING'
                  }
                  isActiveTurn={isBearOnBoatNow}
                  isUsingAltProp={waitingActivityId !== 'wait_empty_hands'}
                  className="w-20 h-20 sm:w-24 sm:h-24"
                />
                <span className="text-xs font-black text-[var(--qy-pebble-ink)] mt-0.5">小熊波波</span>
              </div>
              <div className="flex-1 min-w-0 space-y-1 text-center sm:text-left">
                <div className="text-xs font-bold text-[var(--qy-pebble-ink)]">{task.bearNeedLabel}</div>
                {executionPhase === 'OBSERVED_RESULT' ? (
                  renderSatisfactionBadge(evaluation.bearSatisfaction, evaluation.bearStatusLabel)
                ) : (
                  <span
                    data-testid="bear-planning-wish-badge"
                    className="inline-block text-xs font-black px-2 py-0.5 rounded-full border bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]"
                  >
                    {executionPhase === 'PLANNING'
                      ? '🌱 愿望与可能影响（待运行观察）'
                      : '⏱️ 正在试航观察反应…'}
                  </span>
                )}
                <p className="text-xs font-black text-[var(--qy-pebble-ink)] leading-snug">
                  {executionPhase === 'PLANNING'
                    ? isBearOnBoatNow
                      ? '心愿：想用小船运松果！如果我先开船，小兔在岸边会怎么等呢？'
                      : waitingActivityId === 'wait_empty_hands'
                        ? '可能的影响：如果让我空手在岸边干等太久，我也会坐不住哦！'
                        : `可能的影响：在岸上用「${currentWaitActivityMeta.label}」配合，看看能不能一起玩？`
                    : executionPhase === 'RUNNING'
                      ? isBearOnBoatNow
                        ? '正在小船上运送松果航行中…'
                        : `正在岸边等待交接（${currentWaitActivityMeta.label}）…`
                      : evaluation.bearSpokenReaction}
                </p>
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* 本地智能小伙伴步步引导条（紧随立体溪流舞台下方） */}
        <AdventureSmartCoach
          gameId="toy_boat"
          companionId={personalization.companionId}
          boatExecutionPhase={executionPhase}
          hasPredictedOutcome={Boolean(predictedOutcome)}
          upstreamSluiceOpen={isSluiceTask ? upstreamSluiceOpen : undefined}
          downstreamSluiceOpen={isSluiceTask ? downstreamSluiceOpen : undefined}
          waterwheelOpen={isWaterwheelTask ? waterwheelOpen : undefined}
          lighthouseLit={isLighthouseTask ? lighthouseLit : undefined}
        />

        {/* 2. 紧凑协商操作台：核心 3 步 + 等待道具 + 先做预测 + 主执行按钮 */}
        <div className="qy-oak-desk rounded-2xl border-2 border-[var(--qy-pebble-border)] p-3 sm:p-4 space-y-3 shadow-xs min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--qy-pebble-border)] pb-2">
            <h3 className="text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)]">
              🛠️ 制定你的协商计划（先预测可能结果，再点「开始执行」观察真实反应）：
            </h3>
            {executionPhase !== 'PLANNING' && (
              <button
                type="button"
                data-testid="renegotiate-plan-btn"
                onClick={handleRenegotiate}
                className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3.5 py-1.5 rounded-xl bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)] text-xs font-black cursor-pointer"
              >
                🔄 重新协商 / 修改安排
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* 操作维度 1：安排先后顺序 */}
            <div className="bg-[var(--qy-pebble-bg)] rounded-xl border border-[var(--qy-pebble-border)] p-2.5 space-y-1.5">
              <div className="text-xs font-black text-[var(--qy-pebble-ink)]">1. 谁先上船：</div>
              <div className="grid grid-cols-3 sm:grid-cols-1 gap-1.5">
                {[
                  { id: 'rabbit' as FirstTurnActor, label: '🐰 小兔先' },
                  { id: 'bear' as FirstTurnActor, label: '🐻 小熊先' },
                  { id: 'both' as FirstTurnActor, label: '🤝 一起分工' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`order-actor-${opt.id}`}
                    onClick={() => handleSetFirstTurnActor(opt.id)}
                    className={`qy-3d-clay-pill min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] px-2.5 py-1.5 rounded-xl border text-xs font-black text-center sm:text-left cursor-pointer ${
                      firstTurnActor === opt.id
                        ? 'bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] text-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] shadow-2xs'
                        : 'bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)] hover:border-[var(--qy-moss-border)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 操作维度 2：设置简单、真实、可理解的轮流时长（3秒 vs 5秒） */}
            <div className="bg-[var(--qy-pebble-bg)] rounded-xl border border-[var(--qy-pebble-border)] p-2.5 space-y-1.5">
              <div className="text-xs font-black text-[var(--qy-pebble-ink)]">2. 每轮真实秒数：</div>
              <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5">
                {[
                  { sec: 3 as const, label: '⏱️ 每轮 3 秒', desc: '快节奏交接' },
                  { sec: 5 as const, label: '⏱️ 每轮 5 秒', desc: '慢节奏航行' },
                ].map((opt) => (
                  <button
                    key={opt.sec}
                    type="button"
                    data-testid={`duration-seconds-${opt.sec}`}
                    onClick={() => handleSetTurnDuration(opt.sec)}
                    className={`qy-3d-clay-pill min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-h-[56px] px-2.5 py-1.5 rounded-xl border text-left cursor-pointer ${
                      turnDurationSeconds === opt.sec
                        ? 'bg-[var(--qy-ochre-ink)] hover:bg-[#463013] text-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)] shadow-2xs'
                        : 'bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)] hover:border-[var(--qy-ochre-border)]'
                    }`}
                  >
                    <div className="text-xs font-black">{opt.label}</div>
                    <div
                      className={`text-xs ${
                        turnDurationSeconds === opt.sec ? 'text-[var(--qy-paper-cream-0)]/90' : 'text-[var(--qy-pebble-ink)]'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 操作维度 3：提出交换、合作或替代方案 */}
            <div className="bg-[var(--qy-pebble-bg)] rounded-xl border border-[var(--qy-pebble-border)] p-2.5 space-y-1.5">
              <div className="text-xs font-black text-[var(--qy-pebble-ink)]">3. 协商方式：</div>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  { id: 'TURN_WAIT' as PlanStrategyType, label: '🔔 轮流玩（按秒表交接）' },
                  { id: 'COOPERATE_ROLES' as PlanStrategyType, label: '⚓ 分工合作（船长+装卸员）' },
                  { id: 'EXCHANGE_ALT' as PlanStrategyType, label: '🚜 交换与替代（开船+挖水渠）' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`strategy-option-${st.id}`}
                    onClick={() => handleSelectPlanStrategy(st.id)}
                    className={`qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-twilight-border)] min-h-[56px] px-2.5 py-1.5 rounded-xl border text-xs font-black text-left cursor-pointer ${
                      planStrategy === st.id
                        ? 'bg-[var(--qy-twilight-ink)] hover:bg-[#193242] text-[var(--qy-paper-cream-0)] border-[var(--qy-twilight-border)] shadow-2xs'
                        : 'bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)] hover:border-[var(--qy-twilight-border)]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 操作维度 4：等待或配合的一方做什么？ */}
          <div className="space-y-1.5 pt-1 min-w-0">
            <div className="text-xs font-black text-[var(--qy-pebble-ink)]">
              4. 岸上伙伴做什么？（对比「空手干等」与「有替代道具」）：
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
              {WAITING_ACTIVITY_OPTIONS.map((act) => {
                const isSelected = waitingActivityId === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`waiting-activity-${act.id}`}
                    onClick={() => handleSelectWaitingActivity(act.id)}
                    className={`qy-paper-card qy-3d-clay-pill focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] min-w-[56px] p-2 rounded-xl border-2 text-left cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[var(--qy-moss-bg)] hover:bg-[#DBE8DA] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] shadow-xs ring-2 ring-[var(--qy-moss-border)]'
                        : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border-[var(--qy-pebble-border)] hover:border-[var(--qy-moss-border)] text-[var(--qy-pebble-ink)]'
                    }`}
                  >
                    <div className="text-xs font-black break-words">
                      <StorybookSymbol kind="leaf" className="w-5 h-5 mr-1" /> {act.label}
                    </div>
                    <div className="text-xs text-[var(--qy-pebble-ink)] font-medium mt-0.5 break-words">
                      {act.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sprint 3 A4：操作维度 5 —— 孩子先做预测，运行后再观察结果与修改安排 */}
          <div
            data-testid="negotiation-prediction-selector"
            className={`bg-[var(--qy-ochre-bg)]/70 rounded-xl border border-[var(--qy-ochre-border)] p-2.5 space-y-1.5 ${
              !reducedMotion && coachAdvice.pulseTarget === 'boat-predict' ? 'qy-3d-coach-pulse' : ''
            }`}
          >
            <div className="text-xs font-black text-[var(--qy-ochre-ink)]">
              5. 先猜一猜：这样安排执行后，小兔和小熊会有什么反应？
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {[
                { id: 'BOTH_HAPPY' as const, label: '😊 两个人都会开心满意' },
                { id: 'WAITING_IMPATIENT' as const, label: '⏳ 等的人可能会着急不耐烦' },
                { id: 'NEED_COOPERATION' as const, label: '🤝 还需要调整分工才能运完松果' },
              ].map((pred) => (
                <button
                  key={pred.id}
                  type="button"
                  data-testid={`predict-outcome-${pred.id}`}
                  data-selected={predictedOutcome === pred.id ? 'true' : 'false'}
                  onClick={() => {
                    sounds.playClick();
                    setPredictedOutcome(pred.id);
                  }}
                  className={`qy-3d-clay-pill min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-h-[56px] px-2.5 py-1.5 rounded-xl border text-xs font-black text-left cursor-pointer ${
                    predictedOutcome === pred.id
                      ? 'bg-[var(--qy-ochre-ink)] hover:bg-[#463013] text-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)] shadow-2xs'
                      : 'bg-[var(--qy-paper-cream-0)] hover:bg-[#EFE0C3]/75 text-[var(--qy-pebble-ink)] border-[var(--qy-ochre-border)] hover:border-[var(--qy-ochre-ink)]'
                  }`}
                >
                  {pred.label}
                </button>
              ))}
            </div>
          </div>

          {/* 执行方案与交接操作栏 */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--qy-pebble-border)]">
            {executionPhase === 'PLANNING' ? (
              <div
                data-testid="planning-expectation-hint"
                className="text-xs font-bold text-[var(--qy-moss-ink)] bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] px-3 py-1.5 rounded-xl"
              >
                💡 布置提示：
                {predictedOutcome
                  ? '你已经做好了预测！快点右侧按钮开动小船，观察真实结果跟你想的一不一样吧。'
                  : '规划阶段只展示双方愿望与可能影响，点右侧按钮让小木船真正开动后才能揭晓双方满意度哦。'}
              </div>
            ) : (
              <div className="text-xs font-bold text-[var(--qy-pebble-ink)]">
                {executionPhase === 'RUNNING'
                  ? `实验进行中：等秒表自然走完两轮（每轮 ${turnDurationSeconds} 秒），或点提前摇铃交接`
                  : '实验已完成！看看下方刚刚观察到的真实双方感受吧'}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {executionPhase === 'RUNNING' && (
                <button
                  type="button"
                  data-testid="advance-negotiation-round-btn"
                  onClick={handleAdvanceRoundOrComplete}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-4 py-2 rounded-2xl bg-[var(--qy-ochre-ink)] hover:bg-[#463013] hover:shadow-md text-[var(--qy-paper-cream-0)] font-black text-xs sm:text-sm cursor-pointer shadow-sm"
                >
                  {activeExecutionRound === 1
                    ? '🔔 主动提前交接第 2 轮'
                    : '🔔 主动提前完成并看结果'}
                </button>
              )}

              <button
                type="button"
                data-testid="execute-negotiation-plan-btn"
                onClick={handleExecutePlan}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-5 py-2.5 rounded-2xl bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-lg text-[var(--qy-paper-cream-0)] font-black text-sm sm:text-base cursor-pointer shadow-md ${
                  !reducedMotion && coachAdvice.pulseTarget === 'boat-launch' ? 'qy-3d-coach-pulse' : ''
                }`}
              >
                {executionPhase === 'PLANNING'
                  ? '🚀 开始执行协商方案'
                  : '🔄 重新运行当前方案'}
              </button>
            </div>
          </div>
        </div>

        {/* 3. P1-A / Sprint 3 A4：只有在真正完成执行进入结果阶段（OBSERVED_RESULT）后，才展示四维真实观察总结与预测对比 */}
        {executionPhase === 'OBSERVED_RESULT' && (
          <div
            data-testid="negotiation-result-observation"
            className="bg-[var(--qy-paper-cream-0)] rounded-2xl border-2 border-[var(--qy-moss-border)] p-3.5 sm:p-5 space-y-3 shadow-md"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="text-sm sm:text-base font-black text-[var(--qy-moss-ink)]">
                🔍 实验结果观察报告（基于刚才两轮试航的真实表现）：
              </h4>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  data-testid="negotiation-observed-complete-badge"
                  data-completion-mode={completionMode || 'FULL_WAIT_TIMER'}
                  className="text-xs font-black bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] px-2.5 py-0.5 rounded-full"
                >
                  {completionMode === 'MANUAL_EARLY_HANDOFF'
                    ? '✨ 已完成两轮试航（主动提前交接完成）'
                    : `✨ 已完成两轮试航（完整等待两轮倒计时结束 · ${turnDurationSeconds}秒×2轮）`}
                </span>
                <span
                  data-testid="negotiation-completion-mode-badge"
                  data-completion-mode={completionMode || 'FULL_WAIT_TIMER'}
                  className={`text-xs font-black px-2.5 py-0.5 rounded-full border ${
                    completionMode === 'MANUAL_EARLY_HANDOFF'
                      ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
                      : 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)]'
                  }`}
                >
                  {completionMode === 'MANUAL_EARLY_HANDOFF'
                    ? '🔔 主动提前交接完成'
                    : `⏱️ 完整等待 ${turnDurationSeconds}秒×2轮 自然交接`}
                </span>
              </div>
            </div>

            {predictedOutcome && (
              <div
                data-testid="prediction-vs-observation-banner"
                className="p-2.5 rounded-xl bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] text-xs font-bold text-[var(--qy-ochre-ink)]"
              >
                🎯 你的试航前预测对比：
                {predictedOutcome === 'BOTH_HAPPY'
                  ? '你刚才预测「两个人都会开心满意」——快看看上方小兔和小熊现在的真实表情和下方第四项观察结果吧！'
                  : predictedOutcome === 'WAITING_IMPATIENT'
                    ? '你刚才预测「等的人可能会着急不耐烦」——看看岸上伙伴刚才有没有因为空手干等而着急，要不要给TA加个替代道具再试一次？'
                    : '你刚才预测「还需要调整分工才能运完松果」——看看现在小船和岸上的配合效果，随时可以点击「修改安排」继续优化哦！'}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
              <div className="p-2.5 rounded-xl bg-[var(--qy-twilight-bg)] border border-[var(--qy-twilight-border)]">
                <span className="font-black text-[var(--qy-twilight-ink)]">① 谁先玩：</span>
                <span className="text-[var(--qy-pebble-ink)] font-bold">{evaluation.whoPlaysFirstLabel}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)]">
                <span className="font-black text-[var(--qy-ochre-ink)]">② 谁在等：</span>
                <span className="text-[var(--qy-pebble-ink)] font-bold">{evaluation.whoWaitsLabel}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)]">
                <span className="font-black text-[var(--qy-moss-ink)]">③ 是否需要配合：</span>
                <span className="text-[var(--qy-pebble-ink)] font-bold">{evaluation.requiresCooperationLabel}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)]">
                <span className="font-black text-[var(--qy-moss-ink)]">④ 双方是否满意：</span>
                <span className="text-[var(--qy-pebble-ink)] font-bold">{evaluation.overallSatisfactionSummary}</span>
              </div>
            </div>

            <div
              data-testid="execution-outcome-narrative"
              className="p-3 rounded-xl bg-[var(--qy-moss-bg)]/80 border border-[var(--qy-moss-border)] text-xs sm:text-sm font-black text-[var(--qy-moss-ink)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <span>{evaluation.executionOutcomeNarrative}</span>
              <button
                type="button"
                onClick={handleRenegotiate}
                className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-3.5 py-1.5 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[#DBE8DA] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] text-xs font-black shrink-0 cursor-pointer"
              >
                换一种分配方案再试
              </button>
            </div>
          </div>
        )}

        {(() => {
          const activeTaskIdx = Math.max(
            0,
            ALL_TOY_BOAT_TASKS.findIndex((t) => t.id === task.id)
          );
          return renderStorybookPageFooter({
            pageIndex: activeTaskIdx,
            pageCount: ALL_TOY_BOAT_TASKS.length,
            onPrev:
              activeTaskIdx > 0
                ? () => handleSelectTask(ALL_TOY_BOAT_TASKS[activeTaskIdx - 1].id)
                : undefined,
            onNext:
              activeTaskIdx < ALL_TOY_BOAT_TASKS.length - 1
                ? () => handleSelectTask(ALL_TOY_BOAT_TASKS[activeTaskIdx + 1].id)
                : undefined,
            prevLabel: '← 上一任务',
            nextLabel: '下一任务 →',
            prevAriaLabel: '上一页 · 玩具船协商',
            nextAriaLabel: '下一页 · 玩具船协商',
            pageDotLabels: ALL_TOY_BOAT_TASKS.map((t) => `${t.badge}：${t.title}`),
          });
        })()}
      </div>
    </div>
  );
};
