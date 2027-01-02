import { loadPersonalizationProfile } from '../../../domain/personalization';
import { StorybookCastPortrait, StorybookSymbol } from '../StorybookPresentation';
import { AdventureSmartCoach, deriveAdventureSmartCoachAdvice } from '../AdventureSmartCoach';
import { renderStorybookPageFooter, useModalReliability } from '../../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../../common/StorybookStageShell';
import React, { useState, useRef, useEffect } from 'react';
import {
  FRIEND_HOME_SCENARIOS,
  ALL_FRIEND_HOME_SCENARIOS,
  EXPRESSION_MODE_META,
  getFriendHomeScenarioById,
  FriendHomeScenario,
  DialogueTurnOption,
  ExpressionMode,
  PeerMoodState,
  ComposerAmount,
  ComposerTone,
  ComposerTopic,
  composeScenario1TurnOption,
  composeScenarioTurnOption,
  resolveScenarioContextSummary,
  resolveNodeFramedContent,
  resolveOptionFramedText,
} from '../../../domain/games/friendAsksHomeLogic';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../../utils/scrollInteractionGuard';
import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';
import {
  getProductExperienceMetrics,
  recordFriendHomeSessionProgress,
  FriendHomeFramingMode,
  FriendHomeOutcomeStatus,
  FriendHomeScenarioProgressSnapshot,
} from '../../../domain/cognitive/productExperienceMetrics';
import { useOptionalApp } from '../../../context/AppContext';
import { LivingStorybookStageOverlay } from '../../../visual-v2/LivingStorybookStageOverlay';
import { MINI_GAME_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';

interface Props {
  onExit: () => void;
  isAdultPreview?: boolean;
  previewSessionToken?: string | null;
  embeddedInHub?: boolean;
}

/**
 * P1-D: 为同伴当前反应提取可视化「表情 · 动作 · 语气」三维观察标签，降低纯文字阅读负担
 */
function getPeerVisualReactionCues(mood: PeerMoodState, roundNumber: number): {
  expressionTag: string;
  gestureTag: string;
  toneTag: string;
} {
  switch (mood) {
    case 'CURIOUS':
      return {
        expressionTag: '👀 表情：眨着眼睛好奇张望',
        gestureTag: '🎒 动作：背着小书包凑近',
        toneTag: '🎵 语气：随口好奇打听',
      };
    case 'PROBING':
      return {
        expressionTag: '🤨 表情：瞪大眼紧盯不放',
        gestureTag: roundNumber === 1 ? '🤚 动作：胳膊肘撑在画纸边' : '👉 动作：追着继续问细节',
        toneTag: '⚡ 语气：急切连环追问',
      };
    case 'CONFUSED':
      return {
        expressionTag: '😮 表情：愣住嘟嘴/挠头',
        gestureTag: '🤷 动作：停下追问往后退半步',
        toneTag: '💬 语气：小声嘀咕但不再逼问',
      };
    case 'MOCKING':
      return {
        expressionTag: '😝 表情：挤眉弄眼起哄',
        gestureTag: '🚧 动作：凑在一起故意大声笑',
        toneTag: '📢 语气：没礼貌地起哄嘲笑',
      };
    case 'DISTRACTED_PLAY':
      return {
        expressionTag: '😄 表情：眼睛发亮被新话题吸引',
        gestureTag: '🎨 动作：转头看玩具/画笔',
        toneTag: '🎶 语气：开心地聊起游戏',
      };
    case 'ADULT_SUPPORTED':
      return {
        expressionTag: '🤗 表情：温暖安心微笑',
        gestureTag: '🛡️ 动作：可靠大人蹲下守护你',
        toneTag: '💛 语气：温柔坚定地支持你',
      };
    case 'RESPECTFUL':
    default:
      return {
        expressionTag: '😊 表情：友善点头微笑',
        gestureTag: '👋 动作：尊重界限挥手约定',
        toneTag: '🌿 语气：平和尊重你的意愿',
      };
  }
}

/** Keep group scenes distinct and show reaction without distorting the painted face. */
const PeerCharacterPortrait: React.FC<{
  avatarType: FriendHomeScenario['peerAvatarType'];
  mood: PeerMoodState;
  className?: string;
}> = ({ avatarType, mood, className = 'w-24 h-24' }) => {
  const frameMood = mood === 'MOCKING' || mood === 'PROBING' ? 'concerned' : mood === 'CONFUSED' || mood === 'CURIOUS' ? 'waiting' : 'calm';
  return (
    <span className={`qy-peer-group qy-3d-standee ${className}`} data-peer-mood={mood} aria-hidden="true">
      <StorybookCastPortrait cast={frameMood === 'calm' ? 'peer_friend_warm' : 'peer_friend_curious'} mood={frameMood} />
      {avatarType === 'crowd' && <StorybookCastPortrait cast="peer_friend_warm" mood={frameMood} />}
    </span>
  );
};

const PrivacyBoundaryBubble: React.FC<{
  activeMode: ExpressionMode | null;
  isSafetyAlert: boolean;
  className?: string;
}> = ({ activeMode, isSafetyAlert, className = 'w-20 h-20' }) => (
  <span className={`qy-privacy-bubble qy-3d-standee ${className}`} data-mode={activeMode} data-safety={isSafetyAlert} aria-hidden="true">
    <StorybookSymbol kind={isSafetyAlert || activeMode === 'SEEK_ADULT_HELP' ? 'shield' : activeMode === 'CHANGE_TOPIC' ? 'leaf' : 'chat'} className="w-8 h-8" />
  </span>
);

export const FriendAsksHomeGame: React.FC<Props> = ({
  onExit,
  previewSessionToken = null,
  embeddedInHub = false,
}) => {
  const app = useOptionalApp();
  const personalization = app?.personalization ?? loadPersonalizationProfile();
  const speakerId = personalization.companionId || 'guoguo_squirrel';
  const hasTwoHomesContext = Boolean(app?.familyContent) || app?.tonightAt === '妈妈家' || app?.tonightAt === '爸爸家';
  const isApproved = ContentAuditRegistry.canRenderContent('game_friend_asks_home');

  // 从端侧指标恢复上次退出时的会话状态（含每个场景的独立进度映射 scenarioStatesById）
  const initialSavedState = getProductExperienceMetrics().friendHomeSessionState;
  const initialScenario = getFriendHomeScenarioById(
    initialSavedState?.activeScenarioId || FRIEND_HOME_SCENARIOS[0].id
  );
  const initialSavedScenarioMap: Record<string, FriendHomeScenarioProgressSnapshot> = {
    ...(initialSavedState?.scenarioStatesById || {}),
  };
  if (
    initialSavedState &&
    initialSavedState.activeScenarioId === initialScenario.id &&
    !initialSavedScenarioMap[initialScenario.id]
  ) {
    initialSavedScenarioMap[initialScenario.id] = {
      scenarioId: initialScenario.id,
      currentNodeId: initialSavedState.currentNodeId,
      historyNodeIds: initialSavedState.historyNodeIds,
      chosenExpressionModes: initialSavedState.chosenExpressionModes,
      chosenChoiceLabels: initialSavedState.chosenChoiceLabels,
      endedEarlyVoluntarily: false,
      isCompleted: initialSavedState.isCompleted,
    };
  }

  const initialScenarioProgress = initialSavedScenarioMap[initialScenario.id];
  const initialNodeId =
    initialScenarioProgress && initialScenario.nodes[initialScenarioProgress.currentNodeId]
      ? initialScenarioProgress.currentNodeId
      : initialScenario.initialNodeId;

  const [framingMode, setFramingMode] = useState<FriendHomeFramingMode>(
    initialSavedState?.framingMode || (hasTwoHomesContext ? 'STORY_CHILD' : 'OWN_EXPRESSION')
  );
  const [scenarioStatesById, setScenarioStatesById] = useState<
    Record<string, FriendHomeScenarioProgressSnapshot>
  >(initialSavedScenarioMap);
  const [activeScenarioId, setActiveScenarioId] = useState<string>(initialScenario.id);
  const [currentNodeId, setCurrentNodeId] = useState<string>(initialNodeId);
  const [historyNodeIds, setHistoryNodeIds] = useState<string[]>(
    initialScenarioProgress?.historyNodeIds?.length
      ? initialScenarioProgress.historyNodeIds
      : [initialScenario.initialNodeId]
  );
  const [chosenExpressionModes, setChosenExpressionModes] = useState<ExpressionMode[]>(
    (initialScenarioProgress?.chosenExpressionModes as ExpressionMode[]) || []
  );
  const [chosenChoiceLabels, setChosenChoiceLabels] = useState<string[]>(
    initialScenarioProgress?.chosenChoiceLabels || []
  );
  const [endedEarlyVoluntarily, setEndedEarlyVoluntarily] = useState<boolean>(
    Boolean(initialScenarioProgress?.endedEarlyVoluntarily)
  );
  const [completedScenarioIds, setCompletedScenarioIds] = useState<string[]>(
    () => getProductExperienceMetrics().completedFriendHomeScenarioIds
  );
  const [pausedScenarioIds, setPausedScenarioIds] = useState<string[]>(
    () => getProductExperienceMetrics().pausedFriendHomeScenarioIds
  );
  const [scenarioStatuses, setScenarioStatuses] = useState<
    Record<string, FriendHomeOutcomeStatus>
  >(() => getProductExperienceMetrics().friendHomeScenarioStatuses);

  // Sprint 3 A1: 场景一（好奇询问）三维独立生效表达组合器（说多少 × 语气 × 下一步行动）
  const [composerAmount, setComposerAmount] = useState<ComposerAmount>('PARTIAL');
  const [composerTone, setComposerTone] = useState<ComposerTone>('GENTLE');
  const [composerTopic, setComposerTopic] = useState<ComposerTopic>('PICKUP');
  // Wave 14：非打分式内心舒服度护盾指示器姿态焦点
  const [comfortShieldFocus, setComfortShieldFocus] = useState<
    'AT_EASE' | 'GUARD_BOUNDARY' | 'FIND_ADULT' | null
  >(null);
  // Wave 27：舞台侧「安心边界小盾牌」实体道具状态
  const [friendShieldRaised, setFriendShieldRaised] = useState<boolean>(false);

  const reducedMotion = useReducedMotionFlag();
  const livingRoomStageRef = useRef<HTMLDivElement | null>(null);
  const [livingRoomTilt, setLivingRoomTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [livingRoomSpecular, setLivingRoomSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });

  const resetLivingRoomTilt = () => {
    setLivingRoomTilt({ x: 0, y: 0 });
    setLivingRoomSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  useEffect(() => {
    if (reducedMotion) {
      resetLivingRoomTilt();
    }
  }, [reducedMotion]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      resetLivingRoomTilt();
    });
  }, []);

  const updateLivingRoomTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !livingRoomStageRef.current || isScrollActivityLocked() || isTouchPointerEvent(e)) {
      if (isScrollActivityLocked() || isTouchPointerEvent(e)) {
        resetLivingRoomTilt();
      }
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl &&
      typeof targetEl.closest === 'function' &&
      targetEl.closest('svg, button, input, a, details, summary, [data-no-stage-tilt="true"]')
    ) {
      return;
    }
    const rect = livingRoomStageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setLivingRoomTilt({
      x: Number((-ny * 4).toFixed(3)) || 0,
      y: Number((nx * 4).toFixed(3)) || 0,
    });
    setLivingRoomSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  const scenario = getFriendHomeScenarioById(activeScenarioId);
  const currentNode = scenario.nodes[currentNodeId] || scenario.nodes[scenario.initialNodeId];
  const lastChosenMode =
    chosenExpressionModes.length > 0
      ? chosenExpressionModes[chosenExpressionModes.length - 1]
      : null;

  const framedNode = resolveNodeFramedContent(
    currentNode,
    framingMode,
    hasTwoHomesContext
  );
  const adaptedPeerSpeech = framedNode.peerSpokenText;
  const adaptedContextSummary = resolveScenarioContextSummary(
    scenario,
    framingMode,
    hasTwoHomesContext
  );
  const visualCues = getPeerVisualReactionCues(currentNode.peerMood, currentNode.roundNumber);

  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const stableOnExitRef = useRef(() => {
    speechNarrator.stop();
    onExitRef.current?.();
  });

  useModalReliability({
    isOpen: Boolean(onExit) && !embeddedInHub,
    onClose: stableOnExitRef.current,
  });

  // 语音播报开场
  useEffect(() => {
    if (!isApproved) return;
    speechNarrator.speak(
      scenario.openingSpokenText
        ? scenario.openingSpokenText
        : `${scenario.title}。${framedNode.speakerName}说：${adaptedPeerSpeech} 你想怎么回应呢？怎么说、说多少或者停下对话，都由你决定。`, undefined, undefined, { speakerId, sceneId: 'friend_asks_home' }
    );
    return () => {
      speechNarrator.stop();
    };
  }, [activeScenarioId]);

  const computeOutcomeStatus = (
    nodeId: string,
    isTerminalNode: boolean,
    isVoluntaryEarlyPause: boolean,
    modes: ExpressionMode[]
  ): FriendHomeOutcomeStatus => {
    const latest = modes.length > 0 ? modes[modes.length - 1] : null;
    if (
      isVoluntaryEarlyPause ||
      latest === 'PAUSE_CONVERSATION' ||
      nodeId.includes('paused') ||
      nodeId.includes('moved_away')
    ) {
      return 'PAUSED_VOLUNTARILY';
    }
    if (isTerminalNode) {
      return 'SCENARIO_COMPLETED';
    }
    return 'EXPRESSIVE_ACTION_ATTEMPTED';
  };

  const syncSessionToStorage = (
    nextScenarioId: string,
    nextNodeId: string,
    nextHistory: string[],
    nextModes: ExpressionMode[],
    nextLabels: string[],
    isTerminalNode: boolean,
    nextEndedEarly: boolean,
    nextFramingMode: FriendHomeFramingMode,
    baseScenarioMap: Record<string, FriendHomeScenarioProgressSnapshot>,
    latestMode?: ExpressionMode,
    latestSpokenText?: string
  ) => {
    const targetScenario = getFriendHomeScenarioById(nextScenarioId);
    const modeLabel = latestMode ? EXPRESSION_MODE_META[latestMode].label : '自主边界表达';
    const outcomeStatus = computeOutcomeStatus(
      nextNodeId,
      isTerminalNode,
      nextEndedEarly,
      nextModes
    );
    const isFullCompleted = outcomeStatus === 'SCENARIO_COMPLETED';
    const isPauseOrCompleted =
      outcomeStatus === 'SCENARIO_COMPLETED' || outcomeStatus === 'PAUSED_VOLUNTARILY';

    const updatedMap: Record<string, FriendHomeScenarioProgressSnapshot> = {
      ...baseScenarioMap,
      [nextScenarioId]: {
        scenarioId: nextScenarioId,
        currentNodeId: nextNodeId,
        historyNodeIds: nextHistory,
        chosenExpressionModes: nextModes,
        chosenChoiceLabels: nextLabels,
        endedEarlyVoluntarily: outcomeStatus === 'PAUSED_VOLUNTARILY',
        isCompleted: isFullCompleted,
        outcomeStatus,
      },
    };
    setScenarioStatesById(updatedMap);

    const updated = recordFriendHomeSessionProgress(
      {
        activeScenarioId: nextScenarioId,
        currentNodeId: nextNodeId,
        historyNodeIds: nextHistory,
        chosenExpressionModes: nextModes,
        chosenChoiceLabels: nextLabels,
        endedEarlyVoluntarily: outcomeStatus === 'PAUSED_VOLUNTARILY',
        isCompleted: isFullCompleted,
        outcomeStatus,
        framingMode: nextFramingMode,
        scenarioStatesById: updatedMap,
      },
      latestMode
        ? {
            gameId: 'friend_asks_home',
            scenarioTitle: targetScenario.title,
            eventStage: isPauseOrCompleted ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
            childChoiceSummary:
              outcomeStatus === 'PAUSED_VOLUNTARILY'
                ? `在「${targetScenario.title}」主动暂停对话（${modeLabel}）`
                : isFullCompleted
                  ? `在「${targetScenario.title}」完成了【${modeLabel}】`
                  : `正在「${targetScenario.title}」尝试【${modeLabel}】`,
            companionReactionText:
              outcomeStatus === 'PAUSED_VOLUNTARILY'
                ? `我记得你在「${targetScenario.title}」里主动选择了暂停对话，保护让自己舒服的边界真棒！`
                : isFullCompleted
                  ? `我记得你在「${targetScenario.title}」里用了「${modeLabel}」(${latestSpokenText?.slice(0, 16) || ''}…)，守护让自己舒服的边界真棒！`
                  : `你刚刚在「${targetScenario.title}」尝试了「${modeLabel}」，正在观察同伴接下来的反应呢！`,
            updatedAt: new Date().toISOString(),
          }
        : undefined
    );
    setCompletedScenarioIds(updated.completedFriendHomeScenarioIds);
    setPausedScenarioIds(updated.pausedFriendHomeScenarioIds);
    setScenarioStatuses(updated.friendHomeScenarioStatuses);
  };

  // P1-C: 切换视角模式（体验故事里小朋友 vs 练习适合我自己的表达）
  const handleSelectFramingMode = (nextMode: FriendHomeFramingMode) => {
    sounds.playPaperFold?.();
    setFramingMode(nextMode);
    syncSessionToStorage(
      scenario.id,
      currentNodeId,
      historyNodeIds,
      chosenExpressionModes,
      chosenChoiceLabels,
      Boolean(currentNode.isTerminal),
      endedEarlyVoluntarily,
      nextMode,
      scenarioStatesById
    );
  };

  // P1-C: 选择切换五类同伴场景 —— 保留并恢复每个场景各自的进度，绝不一换场景就清空！
  const handleSelectScenario = (nextScenarioId: string) => {
    sounds.playPaperFold?.();
    const currentOutcomeStatus = computeOutcomeStatus(
      currentNodeId,
      Boolean(currentNode.isTerminal),
      endedEarlyVoluntarily,
      chosenExpressionModes
    );
    const currentSnapshot: FriendHomeScenarioProgressSnapshot = {
      scenarioId: scenario.id,
      currentNodeId,
      historyNodeIds,
      chosenExpressionModes,
      chosenChoiceLabels,
      endedEarlyVoluntarily: currentOutcomeStatus === 'PAUSED_VOLUNTARILY',
      isCompleted: currentOutcomeStatus === 'SCENARIO_COMPLETED',
      outcomeStatus: currentOutcomeStatus,
    };
    const mergedMap: Record<string, FriendHomeScenarioProgressSnapshot> = {
      ...scenarioStatesById,
      [scenario.id]: currentSnapshot,
    };

    const nextScenario = getFriendHomeScenarioById(nextScenarioId);
    const savedNext = mergedMap[nextScenario.id];
    const validSavedNodeId =
      savedNext && nextScenario.nodes[savedNext.currentNodeId]
        ? savedNext.currentNodeId
        : nextScenario.initialNodeId;
    const restoredHistory =
      savedNext && savedNext.historyNodeIds.length > 0
        ? savedNext.historyNodeIds
        : [nextScenario.initialNodeId];
    const restoredModes = (savedNext?.chosenExpressionModes as ExpressionMode[]) || [];
    const restoredLabels = savedNext?.chosenChoiceLabels || [];
    const restoredEndedEarly = Boolean(savedNext?.endedEarlyVoluntarily);
    const restoredTerminal = Boolean(nextScenario.nodes[validSavedNodeId]?.isTerminal);

    setActiveScenarioId(nextScenario.id);
    setCurrentNodeId(validSavedNodeId);
    setHistoryNodeIds(restoredHistory);
    setChosenExpressionModes(restoredModes);
    setChosenChoiceLabels(restoredLabels);
    setEndedEarlyVoluntarily(restoredEndedEarly);
    setFriendShieldRaised(false);
    if (nextScenario.id === 'scenario_bullying_crowd_corridor') {
      setComposerAmount('HOLD');
      setComposerTone('FIRM');
      if (composerTopic === 'PLAY_TOPIC') {
        setComposerTopic('ADULT');
      }
    }

    syncSessionToStorage(
      nextScenario.id,
      validSavedNodeId,
      restoredHistory,
      restoredModes,
      restoredLabels,
      restoredTerminal,
      restoredEndedEarly,
      framingMode,
      mergedMap
    );
  };

  // 选择某一轮的表达方式并推进多轮对话
  const handleSelectTurnOption = (option: DialogueTurnOption) => {
    sounds.playClick();
    setEndedEarlyVoluntarily(false);
    const nextNode = scenario.nodes[option.nextNodeId] || currentNode;
    const nextHistory = [...historyNodeIds, nextNode.nodeId];
    const nextModes = [...chosenExpressionModes, option.mode];
    const framedOption = resolveOptionFramedText(
      option,
      framingMode,
      hasTwoHomesContext
    );
    const adaptedSpoken = framedOption.childSpokenText;
    const nextLabels = [
      ...chosenChoiceLabels,
      `${EXPRESSION_MODE_META[option.mode].label}：${adaptedSpoken}`,
    ];

    setCurrentNodeId(nextNode.nodeId);
    setHistoryNodeIds(nextHistory);
    setChosenExpressionModes(nextModes);
    setChosenChoiceLabels(nextLabels);

    const isDone = Boolean(nextNode.isTerminal);
    if (isDone) {
      sounds.playKalimbaBloom();
    }

    syncSessionToStorage(
      scenario.id,
      nextNode.nodeId,
      nextHistory,
      nextModes,
      nextLabels,
      isDone,
      false,
      framingMode,
      scenarioStatesById,
      option.mode,
      adaptedSpoken
    );

    const nextFramedNode = resolveNodeFramedContent(
      nextNode,
      framingMode,
      hasTwoHomesContext
    );
    speechNarrator.speak(
      nextNode.nodeSpokenText
        ? nextNode.nodeSpokenText
        : `${nextFramedNode.peerSpokenText} ${nextFramedNode.cognitiveReflectionNote}`, undefined, undefined, { speakerId, sceneId: 'friend_asks_home' }
    );
  };

  // Wave 27：通用六场景三维独立生效表达组合器（说多少 × 语气 × 下一步行动）
  const getComposedOptionForCurrentRound = (): DialogueTurnOption | null => {
    if (currentNode.isTerminal) return null;
    if (scenario.id === 'scenario_curious_friend_pickup') {
      return composeScenario1TurnOption(
        composerAmount,
        composerTone,
        composerTopic,
        currentNode.roundNumber
      );
    }
    return composeScenarioTurnOption(
      scenario.id,
      composerAmount,
      composerTone,
      composerTopic,
      currentNode.roundNumber
    );
  };

  const handleToggleBoundaryShieldProp = () => {
    const nextRaised = !friendShieldRaised;
    sounds.playWoodLatch?.();
    setFriendShieldRaised(nextRaised);
    if (nextRaised) {
      setComfortShieldFocus(currentNode.isSafetyProtectionActive ? 'FIND_ADULT' : 'GUARD_BOUNDARY');
      speechNarrator.speak(
        '安心边界小盾牌举起来啦！不想说的话随时可以不回答、换话题或找大人帮忙。',
        undefined,
        undefined,
        { speakerId, sceneId: 'friend_asks_home' }
      );
    } else {
      setComfortShieldFocus(null);
    }
  };

  // 返回上一轮对话重新尝试
  const handleStepBackTurn = () => {
    if (historyNodeIds.length <= 1) return;
    sounds.playClick();
    setEndedEarlyVoluntarily(false);
    const nextHistory = historyNodeIds.slice(0, -1);
    const prevNodeId = nextHistory[nextHistory.length - 1];
    const nextModes = chosenExpressionModes.slice(0, -1);
    const nextLabels = chosenChoiceLabels.slice(0, -1);

    setCurrentNodeId(prevNodeId);
    setHistoryNodeIds(nextHistory);
    setChosenExpressionModes(nextModes);
    setChosenChoiceLabels(nextLabels);

    syncSessionToStorage(
      scenario.id,
      prevNodeId,
      nextHistory,
      nextModes,
      nextLabels,
      false,
      false,
      framingMode,
      scenarioStatesById
    );
    const prevNode = scenario.nodes[prevNodeId];
    if (prevNode) {
      speechNarrator.speak(`我们回到第 ${prevNode.roundNumber} 轮，换一种你喜欢的表达方式试试吧！`, undefined, undefined, { speakerId, sceneId: 'friend_asks_home' });
    }
  };

  // 重新开始当前场景
  const handleRestartScenario = () => {
    sounds.playClick();
    const startNodeId = scenario.initialNodeId;
    setCurrentNodeId(startNodeId);
    setHistoryNodeIds([startNodeId]);
    setChosenExpressionModes([]);
    setChosenChoiceLabels([]);
    setEndedEarlyVoluntarily(false);
    setFriendShieldRaised(false);

    syncSessionToStorage(
      scenario.id,
      startNodeId,
      [startNodeId],
      [],
      [],
      false,
      false,
      framingMode,
      scenarioStatesById
    );
    speechNarrator.speak('我们重新开始这个情境，你可以尝试不同的回答、转移话题或者直接划定边界！', undefined, undefined, { speakerId, sceneId: 'friend_asks_home' });
  };

  // 随时自主暂停/结束当前对话（绝不判为失败，给予正向尊重反馈，并单独记录为 PAUSED_VOLUNTARILY）
  const handlePauseConversationAnytime = () => {
    sounds.playClick();
    setEndedEarlyVoluntarily(true);
    const nextModes: ExpressionMode[] = [...chosenExpressionModes, 'PAUSE_CONVERSATION'];
    const nextLabels = [
      ...chosenChoiceLabels,
      '暂停对话：“我现在不想继续聊这个话题了，我先去玩别的啦。”',
    ];
    setChosenExpressionModes(nextModes);
    setChosenChoiceLabels(nextLabels);

    syncSessionToStorage(
      scenario.id,
      currentNode.nodeId,
      historyNodeIds,
      nextModes,
      nextLabels,
      false,
      true,
      framingMode,
      scenarioStatesById,
      'PAUSE_CONVERSATION',
      '我现在不想继续聊这个话题了'
    );
    speechNarrator.speak(
      '你随时都有权利喊停对话！不想回答或停下聊天完全不是失败，而是很好地照顾了自己的感受。', undefined, undefined, { speakerId, sceneId: 'friend_asks_home' }
    );
  };

  const handleExitGame = () => {
    speechNarrator.stop();
    onExit();
  };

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
          身边的大人在家庭设置里暂时收起了「朋友来做客」，你可以先回小岛去呼吸角、晴雨气象台或玩别的小剧场哦！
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

  const composedOption = getComposedOptionForCurrentRound();
  const composedFramed = composedOption
    ? resolveOptionFramedText(composedOption, framingMode, hasTwoHomesContext)
    : null;

  const coachAdvice = deriveAdventureSmartCoachAdvice({
    gameId: 'friend_asks',
    companionId: personalization.companionId,
    friendRoundNumber: currentNode.roundNumber,
    friendIsTerminal: Boolean(currentNode.isTerminal),
    friendPausedVoluntarily: endedEarlyVoluntarily,
    friendIsSafetyActive: Boolean(currentNode.isSafetyProtectionActive),
    friendShieldRaised,
  });

  return (
    <div
      data-testid="friend-asks-home-game"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface qy-storybook-parchment qy-paper-cream w-full min-w-0 max-w-4xl mx-auto bg-[var(--qy-hibiscus-bg)]/40 rounded-3xl border-2 border-[var(--qy-hibiscus-border)] shadow-[var(--qy-shadow-lift-2)] overflow-hidden flex flex-col my-1"
    >
      {/* 仅独立打开时展示 2.5D 外层剧场横幅与完整顶栏；嵌入游戏集时改用紧凑状态条 */}
      {!embeddedInHub ? (
        <>
          {/* Stage 11.3: 朋友来做客专属 2.5D 阳光木门客厅与心爱玩具架立体绘本舞台横幅 */}
          <div
            data-testid="v2-game-stage-friend-asks"
            data-3d-stage="true"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            className="qy-3d-diorama-stage relative w-full h-32 sm:h-40 overflow-hidden border-b-2 border-[var(--qy-hibiscus-border)]/80"
          >
            <div className="qy-3d-diorama-plane relative w-full h-full">
              <div
                aria-hidden="true"
                style={{
                  backgroundImage: "linear-gradient(to bottom, transparent 48%, #FAF7F0 100%), url('/visual-v2/scene-stage/game_friend_asks_home.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center 52%',
                }}
                className="qy-3d-backdrop absolute inset-0 qy-scene-breathe"
              />
              <LivingStorybookStageOverlay theme="game_friend_asks" compact={true} mode="ambient-only" />
              <div className="qy-3d-foreground absolute bottom-2 inset-x-3.5 z-25 flex items-center justify-between text-xs font-black text-[var(--qy-hibiscus-ink)] pointer-events-none">
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--qy-hibiscus-bg)]/92 border border-[var(--qy-hibiscus-border)]/80 text-[var(--qy-hibiscus-ink)] shadow-2xs">
                  🏡 朋友来做客 · 阳光木屋客厅社交剧场
                </span>
                <span className="hidden sm:inline px-2.5 py-0.5 rounded-full bg-[var(--qy-ochre-bg)]/92 border border-[var(--qy-ochre-border)]/80 text-[var(--qy-ochre-ink)] shadow-2xs">
                  温和表达心里话 · 安心守护个人边界
                </span>
              </div>
            </div>
          </div>

          {/* 顶部栏：温暖社交花园氛围 */}
          <div className="bg-linear-to-r from-[var(--qy-hibiscus-bg)] via-[var(--qy-hibiscus-bg)] to-[var(--qy-ochre-bg)] px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 border-b border-[var(--qy-hibiscus-border)] min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[var(--qy-hibiscus-bg)]/90 flex items-center justify-center shrink-0 shadow-xs text-[var(--qy-hibiscus-ink)]">
                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
                  <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <span
                  data-testid="v2-game-friend-asks-pinyin"
                  className="text-xs font-bold text-[var(--qy-hibiscus-ink)]/90 tracking-wide block leading-snug mb-0.5 break-words"
                >
                  {MINI_GAME_PINYIN_LEXICON.game_friend_asks_home.pinyin}
                </span>
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <h2 className="text-base sm:text-xl font-black text-[var(--qy-hibiscus-ink)]">
                    {MINI_GAME_PINYIN_LEXICON.game_friend_asks_home.title}
                  </h2>
                  <span
                    data-testid="friend-home-completed-count"
                    className="text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] px-2 py-0.5 rounded-full font-black"
                  >
                    已完成 {completedScenarioIds.length}/{ALL_FRIEND_HOME_SCENARIOS.length} 个情境
                    {pausedScenarioIds.length > 0 ? ` · 主动暂停 ${pausedScenarioIds.length} 个` : ''}
                  </span>
                </div>
                <p className="text-xs text-[var(--qy-hibiscus-ink)] mt-0.5 font-medium">
                  怎么说、说多少、换话题、划边界或找大人，每一轮都由你做主
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExitGame}
              className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] sm:min-h-[56px] px-3 sm:px-4 py-2 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border border-[var(--qy-hibiscus-border)] text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-center shrink-0"
              aria-label="离开游戏"
            >
              离开小岛
            </button>
          </div>
        </>
      ) : (
        <div className="bg-linear-to-r from-[var(--qy-hibiscus-bg)] via-[var(--qy-hibiscus-bg)] to-[var(--qy-ochre-bg)] px-2.5 py-0.5 flex items-center justify-between gap-2 border-b border-[var(--qy-hibiscus-border)] min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            <span
              data-testid="friend-home-completed-count"
              className="text-xs bg-[var(--qy-paper-cream-0)]/90 text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] px-2.5 py-0.5 rounded-full font-black whitespace-nowrap shrink-0"
            >
              已完成 {completedScenarioIds.length}/{ALL_FRIEND_HOME_SCENARIOS.length} 个情境
              {pausedScenarioIds.length > 0 ? ` · 主动暂停 ${pausedScenarioIds.length} 个` : ''}
            </span>
          </div>
          <button
            type="button"
            data-testid="friend-restart-scenario-btn"
            onClick={handleRestartScenario}
            className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[#EFE0C3] border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] text-xs font-bold cursor-pointer flex items-center justify-center shrink-0"
            aria-label="重玩当前情境"
          >
            重玩
          </button>
        </div>
      )}

      <div className="p-2 sm:p-3.5 space-y-2.5 sm:space-y-3 min-w-0">
        {/* 六类同伴互动场景单排横滑条（全视口单行横滑，切换自动保留各场景进度） */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 pb-0.5">
          {ALL_FRIEND_HOME_SCENARIOS.map((sc) => {
            const isSelected = sc.id === scenario.id;
            const isDone = completedScenarioIds.includes(sc.id);
            const isPausedVoluntarily =
              !isDone &&
              (pausedScenarioIds.includes(sc.id) ||
                scenarioStatuses[sc.id] === 'PAUSED_VOLUNTARILY');
            const savedProgress = scenarioStatesById[sc.id];
            const savedRound =
              savedProgress && sc.nodes[savedProgress.currentNodeId]
                ? sc.nodes[savedProgress.currentNodeId].roundNumber
                : 1;
            return (
              <button
                key={sc.id}
                type="button"
                data-testid={`friend-scenario-tab-${sc.id}`}
                data-scenario-status={
                  isDone
                    ? 'SCENARIO_COMPLETED'
                    : isPausedVoluntarily
                      ? 'PAUSED_VOLUNTARILY'
                      : savedRound > 1
                        ? 'EXPRESSIVE_ACTION_ATTEMPTED'
                        : 'NOT_STARTED'
                }
                onClick={() => handleSelectScenario(sc.id)}
                className={`qy-paper-card qy-3d-clay-pill min-w-[56px] shrink-0 focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] min-h-[56px] px-2.5 py-1.5 rounded-xl border-2 text-left cursor-pointer flex flex-col justify-center ${
                  isSelected
                    ? 'bg-[var(--qy-hibiscus-bg)] hover:bg-[#ECDAD3] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)] shadow-xs ring-2 ring-[var(--qy-hibiscus-border)]'
                    : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border-[var(--qy-pebble-border)] hover:border-[var(--qy-hibiscus-border)] text-[var(--qy-pebble-ink)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black leading-tight whitespace-nowrap">{sc.categoryBadge}</span>
                  {isDone ? (
                    <span className="text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] px-1.5 py-0.5 rounded-full font-black shrink-0">
                      ✓
                    </span>
                  ) : isPausedVoluntarily ? (
                    <span className="text-xs bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] px-1.5 py-0.5 rounded-full font-black shrink-0">
                      停
                    </span>
                  ) : savedRound > 1 ? (
                    <span className="text-xs bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] px-1.5 py-0.5 rounded-full font-black shrink-0">
                      {savedRound}轮
                    </span>
                  ) : null}
                </div>
                <span className="text-xs text-[var(--qy-pebble-ink)] font-bold whitespace-nowrap mt-0.5">
                  {sc.peerName}
                </span>
              </button>
            );
          })}
        </div>

        {/* 核心多轮对话剧场舞台（阳光客厅 3D 立体弹出舞台首屏直达） */}
        <div className="bg-[var(--qy-paper-cream-0)] rounded-2xl border-2 border-[var(--qy-pebble-border)] p-2.5 sm:p-4 space-y-3 shadow-sm">
          {/* 同伴角色当前神态与对话气泡 + 孩子的边界护盾：阳光木屋客厅 3D 立体弹出舞台 */}
          <div
            ref={livingRoomStageRef}
            data-testid="friend-asks-3d-stage"
            data-3d-stage="true"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            onPointerDown={updateLivingRoomTilt}
            onPointerMove={updateLivingRoomTilt}
            onPointerUp={resetLivingRoomTilt}
            onPointerCancel={resetLivingRoomTilt}
            onPointerLeave={resetLivingRoomTilt}
            className="qy-3d-diorama-stage touch-pan-y relative overflow-hidden p-3 sm:p-3.5 min-w-0 rounded-2xl border-2 border-[#C6A982]/80 shadow-sm bg-[#FAF7F0]"
          >
            <div
              className="qy-3d-diorama-plane relative space-y-2.5 min-w-0"
              style={
                reducedMotion
                  ? undefined
                  : { transform: `rotateX(${livingRoomTilt.x}deg) rotateY(${livingRoomTilt.y}deg)` }
              }
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3.5 overflow-hidden rounded-[inherit]"
              >
                <div
                  className="qy-3d-backdrop absolute inset-0"
                  style={{
                    backgroundImage:
                      "linear-gradient(to bottom, rgba(250,247,240,0.52), #FAF7F0 90%), url('/visual-v2/scene-stage/game_friend_asks_home.webp')",
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                />
                {/* 阳光窗台光束与木地板纵深格线 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(125deg, rgba(255, 244, 214, 0.42) 0%, rgba(255, 244, 214, 0.14) 38%, transparent 70%)',
                  }}
                />
                <div className="qy-diorama-floor-grid pointer-events-none absolute inset-x-0 bottom-0 h-[48%] opacity-75" />
                <div
                  aria-hidden="true"
                  className="qy-3d-specular"
                  style={
                    {
                      '--qy-specular-x': `${livingRoomSpecular.x}%`,
                      '--qy-specular-y': `${livingRoomSpecular.y}%`,
                      opacity: reducedMotion || !livingRoomSpecular.active ? 0 : 1,
                    } as React.CSSProperties
                  }
                />
              </div>

              {/* 舞台内顶部紧凑信息徽章 */}
              <div className="qy-3d-foreground relative z-10 flex flex-wrap items-center gap-1.5">
                <span
                  data-testid="friend-active-scenario-title"
                  className="text-xs font-black text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)]/95 px-2.5 py-0.5 rounded-full border border-[var(--qy-ochre-border)]/70"
                >
                  {scenario.title}
                </span>
                <span className="text-xs font-black text-[var(--qy-twilight-ink)] bg-[var(--qy-twilight-bg)]/95 px-2.5 py-0.5 rounded-full border border-[var(--qy-twilight-border)]/70">
                  {scenario.locationTag}
                </span>
                <span
                  data-testid="friend-dialogue-round-badge"
                  className="text-xs font-black text-[var(--qy-hibiscus-ink)] bg-[var(--qy-hibiscus-bg)]/95 px-2.5 py-0.5 rounded-full border border-[var(--qy-hibiscus-border)]/70"
                >
                  第 {currentNode.roundNumber} 轮互动
                </span>
                {currentNode.isSafetyProtectionActive ? (
                  <span
                    data-testid="safety-protection-active-badge"
                    className="text-xs font-black text-[var(--qy-paper-cream-0)] bg-[var(--qy-hibiscus-ink)] px-2.5 py-0.5 rounded-full"
                  >
                    🛡️ 安全保护优先 · 无需说服或原谅
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 min-w-0">
                <div className="qy-3d-foreground relative z-10 flex flex-wrap justify-center items-center gap-2 sm:gap-3 max-w-full shrink-0">
                  <div className="flex flex-col items-center min-w-0">
                    <PeerCharacterPortrait
                      avatarType={scenario.peerAvatarType}
                      mood={currentNode.peerMood}
                      className="w-20 h-20 sm:w-28 sm:h-28 drop-shadow-md"
                    />
                    <span className="text-xs font-black text-[var(--qy-pebble-ink)] mt-1 bg-[var(--qy-paper-cream-0)]/85 px-2 py-0.5 rounded-full">
                      {framedNode.speakerName}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <PrivacyBoundaryBubble
                      activeMode={lastChosenMode}
                      isSafetyAlert={Boolean(currentNode.isSafetyProtectionActive || friendShieldRaised)}
                      className={`w-15 h-15 sm:w-18 sm:h-18 drop-shadow-md ${
                        friendShieldRaised ? 'ring-4 ring-[var(--qy-moss-border)] rounded-full' : ''
                      }`}
                    />
                    <span className="text-xs font-bold text-[var(--qy-hibiscus-ink)] bg-[var(--qy-paper-cream-0)]/85 px-2 py-0.5 rounded-full">
                      {friendShieldRaised
                        ? '安心盾牌已举起'
                        : lastChosenMode
                          ? EXPRESSION_MODE_META[lastChosenMode].label
                          : '我的边界花园'}
                    </span>
                    <button
                      type="button"
                      data-testid="friend-boundary-shield-prop"
                      data-shield-raised={friendShieldRaised ? 'true' : 'false'}
                      aria-pressed={friendShieldRaised}
                      onClick={handleToggleBoundaryShieldProp}
                      className={`qy-3d-clay-pill min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-3 py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        friendShieldRaised
                          ? 'bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] text-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] shadow-sm'
                          : 'bg-[var(--qy-moss-bg)] hover:bg-[#DBE8DA] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)]'
                      }`}
                    >
                      <StorybookSymbol kind="shield" className="w-4 h-4 shrink-0" />
                      <span>{friendShieldRaised ? '🛡️ 已举起安心盾牌' : '🛡️ 举起安心边界小盾牌'}</span>
                    </button>
                  </div>
                </div>

                <div className="qy-3d-midground relative z-10 flex-1 space-y-2 text-center sm:text-left min-w-0 w-full">
                  <div
                    data-testid="peer-current-speech"
                    className="qy-3d-book-stack text-sm sm:text-lg font-black text-[var(--qy-pebble-ink)] leading-snug break-words bg-[#FAF7F0] p-3 rounded-2xl border-2 border-[#C6A982] shadow-2xs"
                  >
                    {adaptedPeerSpeech}
                  </div>

                  {/* P1-D: 直观同伴表情/动作/语气三维视觉观察标签 */}
                  <div
                    data-testid="peer-reaction-visual-cue"
                    className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5"
                  >
                    <span className="text-xs font-bold bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] px-2 py-0.5 rounded-lg border border-[var(--qy-ochre-border)]">
                      {visualCues.expressionTag}
                    </span>
                    <span className="text-xs font-bold bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] px-2 py-0.5 rounded-lg border border-[var(--qy-twilight-border)]">
                      {visualCues.gestureTag}
                    </span>
                    <span className="text-xs font-bold bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] px-2 py-0.5 rounded-lg border border-[var(--qy-hibiscus-border)]">
                      {visualCues.toneTag}
                    </span>
                  </div>

                  {/* P1-F: 390px 手机端减负——思考提示改为可折叠或语音点读，避免长段说教文字挤压首屏 */}
                  <details
                    data-testid="cognitive-reflection-banner"
                    className="group bg-[var(--qy-ochre-bg)]/90 border border-[var(--qy-ochre-border)] rounded-xl px-3 py-1.5 text-left"
                  >
                    <summary className="text-xs font-black text-[var(--qy-ochre-ink)] cursor-pointer flex flex-wrap items-center justify-between gap-2 list-none min-h-[56px]">
                      <span>💡 点开看思考小锦囊（或点右侧听语音）</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e?.preventDefault?.();
                          e?.stopPropagation?.();
                          sounds.playClick();
                          speechNarrator.speak(
                            currentNode.nodeSpokenText || framedNode.cognitiveReflectionNote, undefined, undefined, { speakerId, sceneId: 'friend_asks_home' }
                          );
                        }}
                        className="qy-3d-clay-pill min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3 py-1 rounded-lg bg-[var(--qy-paper-cream-0)] hover:bg-[#EFE0C3] border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] text-xs font-black cursor-pointer shrink-0"
                      >
                        🔊 听锦囊
                      </button>
                    </summary>
                    <p className="max-h-48 overflow-y-auto overscroll-contain text-xs text-[var(--qy-ochre-ink)] font-bold mt-1.5 pt-1.5 border-t border-[var(--qy-ochre-border)]/80 leading-relaxed">
                      {framedNode.cognitiveReflectionNote}
                    </p>
                  </details>
                </div>
              </div>
            </div>
          </div>

          {/* 本地智能小伙伴步步引导条（紧随立体客厅舞台下方） */}
          <AdventureSmartCoach
            gameId="friend_asks"
            companionId={personalization.companionId}
            friendRoundNumber={currentNode.roundNumber}
            friendIsTerminal={Boolean(currentNode.isTerminal)}
            friendPausedVoluntarily={endedEarlyVoluntarily}
            friendIsSafetyActive={Boolean(currentNode.isSafetyProtectionActive)}
            friendShieldRaised={friendShieldRaised}
          />

          {/* 情境简介与回退/重玩操作栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--qy-pebble-ink)] font-medium flex-1 min-w-0">
              {adaptedContextSummary}
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              {historyNodeIds.length > 1 && (
                <button
                  type="button"
                  data-testid="friend-step-back-btn"
                  onClick={handleStepBackTurn}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3 py-1.5 rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] text-xs font-bold cursor-pointer"
                >
                  ← 返回上一句
                </button>
              )}
              {!embeddedInHub && (
                <button
                  type="button"
                  data-testid="friend-restart-scenario-btn"
                  onClick={handleRestartScenario}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3 py-1.5 rounded-xl bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] text-xs font-bold cursor-pointer"
                >
                  重玩本场景
                </button>
              )}
            </div>
          </div>

          {/* 历史对话轨迹（当进入第 2 轮或第 3 轮时可见，体现多轮因果关系） */}
          {chosenChoiceLabels.length > 0 && (
            <div
              data-testid="friend-dialogue-history"
              className="bg-[var(--qy-pebble-bg)] rounded-xl border border-[var(--qy-pebble-border)] p-2.5 space-y-1"
            >
              <div className="text-xs font-black text-[var(--qy-pebble-ink)]">
                刚才你说的话：
              </div>
              {chosenChoiceLabels.map((lbl, idx) => (
                <div
                  key={`${idx}-${lbl}`}
                  className="text-xs font-bold text-[var(--qy-pebble-ink)] flex items-start gap-1.5"
                >
                  <span className="bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] px-2 py-0.5 rounded-full text-xs font-black shrink-0">
                    第 {idx + 1} 轮
                  </span>
                  <span className="min-w-0 break-words">{lbl}</span>
                </div>
              ))}
            </div>
          )}

          {/* Wave 14：非打分式内心舒服度护盾指示器（零分数、零评判 + 同伴神态联动） */}
          {(() => {
            const activeComfortState =
              comfortShieldFocus ||
              (currentNode.isSafetyProtectionActive || lastChosenMode === 'SEEK_ADULT_HELP'
                ? 'FIND_ADULT'
                : lastChosenMode === 'STATE_BOUNDARY' ||
                    lastChosenMode === 'PAUSE_CONVERSATION' ||
                    endedEarlyVoluntarily
                  ? 'GUARD_BOUNDARY'
                  : 'AT_EASE');
            const curiousMood =
              currentNode.peerMood === 'MOCKING' || currentNode.peerMood === 'PROBING'
                ? 'concerned'
                : currentNode.peerMood === 'CURIOUS' || currentNode.peerMood === 'CONFUSED'
                  ? 'waiting'
                  : 'calm';
            const warmMood =
              activeComfortState === 'FIND_ADULT' || activeComfortState === 'AT_EASE'
                ? 'calm'
                : 'waiting';
            return (
              <div
                data-testid="friend-comfort-shield-indicator"
                data-comfort-state={activeComfortState}
                className="bg-[var(--qy-moss-bg)]/85 rounded-2xl border-2 border-[var(--qy-moss-border)] p-3 space-y-2.5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <StorybookSymbol kind="shield" className="w-6 h-6 text-[var(--qy-moss-ink)]" />
                    <span className="text-xs sm:text-sm font-black text-[var(--qy-moss-ink)]">
                      安心小护盾（不打分 · 只照顾你心里的舒服感）：
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StorybookCastPortrait
                      cast="peer_friend_curious"
                      mood={curiousMood}
                      active={currentNode.roundNumber >= 1}
                      className="w-12 h-12"
                    />
                    <StorybookCastPortrait
                      cast="peer_friend_warm"
                      mood={warmMood}
                      active={Boolean(lastChosenMode || currentNode.isTerminal)}
                      className="w-12 h-12"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      id: 'AT_EASE' as const,
                      label: '心里很自在',
                      desc: '想聊多少、聊什么，按自己的节奏来',
                    },
                    {
                      id: 'GUARD_BOUNDARY' as const,
                      label: '护住小边界',
                      desc: '不想说的私事，随时可以说停或换话题',
                    },
                    {
                      id: 'FIND_ADULT' as const,
                      label: '随时找大人',
                      desc: '拿不定主意或不舒服，回家问家人或找老师',
                    },
                  ].map((item) => {
                    const isPicked = activeComfortState === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`comfort-shield-pill-${item.id}`}
                        aria-pressed={isPicked}
                        onClick={() => {
                          sounds.playClick();
                          setComfortShieldFocus(item.id);
                        }}
                        className={`qy-paper-card qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-3 py-2 rounded-xl border-2 text-left cursor-pointer flex flex-col justify-between ${
                          isPicked
                            ? 'bg-[var(--qy-paper-cream-0)] hover:bg-[#EFECE5] border-[var(--qy-moss-ink)] text-[var(--qy-moss-ink)] shadow-2xs ring-2 ring-[var(--qy-moss-border)]'
                            : 'bg-[var(--qy-paper-cream-0)]/80 hover:bg-[#EFECE5] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] hover:border-[var(--qy-moss-border)]'
                        }`}
                      >
                        <span className="text-xs font-black">{item.label}</span>
                        <span className="text-xs font-medium text-[var(--qy-pebble-ink)] mt-0.5">
                          {item.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Wave 27 & Sprint 3 A1：全 6 情境通用「三维独立生效表达组合台」（Scenario 4 严守安全红线屏蔽闲聊与迎合） */}
          {!currentNode.isTerminal &&
            !endedEarlyVoluntarily && (() => {
              const isBullyingSafetyScenario =
                scenario.id === 'scenario_bullying_crowd_corridor';
              const amountChoices: ReadonlyArray<{ id: ComposerAmount; label: string }> =
                isBullyingSafetyScenario
                  ? [{ id: 'HOLD', label: '🛡️ 坚定划出安全红线' }]
                  : [
                      { id: 'DIRECT', label: '💬 坦诚多说点' },
                      { id: 'PARTIAL', label: '🌱 只说一点点' },
                      { id: 'HOLD', label: '🛡️ 保密不聊' },
                    ];
              const toneChoices: ReadonlyArray<{ id: ComposerTone; label: string }> =
                isBullyingSafetyScenario
                  ? [{ id: 'FIRM', label: '🌿 坚决不退让' }]
                  : [
                      { id: 'GENTLE', label: '😊 轻松平静' },
                      { id: 'ASK_BACK', label: '🤔 反问对方' },
                      { id: 'FIRM', label: '🌿 温和坚定' },
                    ];
              const topicChoices: ReadonlyArray<{ id: ComposerTopic; label: string }> =
                isBullyingSafetyScenario
                  ? [
                      { id: 'PICKUP', label: '🛑 制止起哄划红线' },
                      { id: 'ADULT', label: '🤱 立刻找值日老师' },
                      { id: 'PAUSE', label: '✋ 昂头离开去安全区' },
                    ]
                  : [
                      {
                        id: 'PICKUP',
                        label:
                          scenario.id === 'scenario_curious_friend_pickup'
                            ? '🎒 回应接送'
                            : '💬 回应这个话题',
                      },
                      { id: 'PLAY_TOPIC', label: '🐱 换聊好玩游戏' },
                      { id: 'ADULT', label: '🤱 找大人帮忙' },
                      { id: 'PAUSE', label: '✋ 随时停下' },
                    ];

              return (
                <div
                  data-testid="scenario1-expression-composer"
                  data-safety-gated={isBullyingSafetyScenario ? 'true' : 'false'}
                  className="qy-oak-desk bg-[var(--qy-hibiscus-bg)]/80 border-2 border-[var(--qy-hibiscus-border)] rounded-2xl p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-black text-[var(--qy-hibiscus-ink)]">
                      {isBullyingSafetyScenario
                        ? '🛡️ 安全保护话语拼盘（拒绝起哄，只选安全保护路线）：'
                        : '🎛️ 动手拼一拼你的回答：说多少、怎么说、接下来做什么'}
                    </span>
                    <span className="text-xs font-bold text-[var(--qy-hibiscus-ink)] bg-[var(--qy-paper-cream-0)] px-2 py-0.5 rounded-full border border-[var(--qy-hibiscus-border)]">
                      选好三张小卡，再试试你的回答
                    </span>
                  </div>

                  <div className="qy-expression-tray grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
                    {/* 维度 1：我想说多少 */}
                    <div className="bg-[var(--qy-paper-cream-0)] rounded-xl p-2.5 border border-[var(--qy-hibiscus-border)] space-y-2 min-w-0">
                      <div className="text-xs font-black text-[var(--qy-pebble-ink)]">① 我想说多少：</div>
                      <div className="flex flex-wrap md:flex-col gap-1.5">
                        {amountChoices.map((item) => {
                          const isChosen =
                            (isBullyingSafetyScenario ? 'HOLD' : composerAmount) === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-testid={`composer-amount-${item.id}`}
                              aria-pressed={isChosen}
                              onClick={() => {
                                sounds.playWoodLatch?.();
                                setComposerAmount(item.id);
                              }}
                              className={`qy-3d-clay-pill flex-1 min-w-[120px] md:w-full min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] px-2.5 py-1.5 rounded-lg text-xs font-black border cursor-pointer text-center md:text-left ${
                                isChosen
                                  ? 'bg-[var(--qy-hibiscus-ink)] hover:bg-[#55261F] text-[var(--qy-paper-cream-0)] border-[var(--qy-hibiscus-border)] shadow-2xs'
                                  : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)]'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 维度 2：我想用什么语气 */}
                    <div className="bg-[var(--qy-paper-cream-0)] rounded-xl p-2.5 border border-[var(--qy-hibiscus-border)] space-y-2 min-w-0">
                      <div className="text-xs font-black text-[var(--qy-pebble-ink)]">② 我想用什么语气：</div>
                      <div className="flex flex-wrap md:flex-col gap-1.5">
                        {toneChoices.map((item) => {
                          const isChosen =
                            (isBullyingSafetyScenario ? 'FIRM' : composerTone) === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-testid={`composer-tone-${item.id}`}
                              aria-pressed={isChosen}
                              onClick={() => {
                                sounds.playWoodLatch?.();
                                setComposerTone(item.id);
                              }}
                              className={`qy-3d-clay-pill flex-1 min-w-[120px] md:w-full min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1.5 rounded-lg text-xs font-black border cursor-pointer text-center md:text-left ${
                                isChosen
                                  ? 'bg-[var(--qy-ochre-ink)] hover:bg-[#463013] text-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)] shadow-2xs'
                                  : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)]'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 维度 3：下一步行动 / 聊什么 */}
                    <div className="bg-[var(--qy-paper-cream-0)] rounded-xl p-2.5 border border-[var(--qy-hibiscus-border)] space-y-2 min-w-0">
                      <div className="text-xs font-black text-[var(--qy-pebble-ink)]">③ 下一步行动：</div>
                      <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
                        {topicChoices.map((item) => {
                          const effectiveTopic =
                            isBullyingSafetyScenario && composerTopic === 'PLAY_TOPIC'
                              ? 'PICKUP'
                              : composerTopic;
                          const isChosen = effectiveTopic === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-testid={`composer-topic-${item.id}`}
                              aria-pressed={isChosen}
                              onClick={() => {
                                sounds.playWoodLatch?.();
                                setComposerTopic(item.id);
                              }}
                              className={`qy-3d-clay-pill min-w-[56px] w-full min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-twilight-border)] px-2.5 py-1.5 rounded-lg text-xs font-black border cursor-pointer text-center md:text-left break-words ${
                                isChosen
                                  ? 'bg-[var(--qy-twilight-ink)] hover:bg-[#193242] text-[var(--qy-paper-cream-0)] border-[var(--qy-twilight-border)] shadow-2xs'
                                  : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)]'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {composedOption && composedFramed && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-[var(--qy-paper-cream-0)] p-3 rounded-xl border border-[var(--qy-hibiscus-border)]">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs text-[var(--qy-hibiscus-ink)] font-black">
                            拼出的回应：
                          </span>
                          <span
                            data-testid="composed-expression-mode-badge"
                            data-composed-mode={composedOption.mode}
                            className={`text-xs font-black px-2 py-0.5 rounded-full border ${
                              EXPRESSION_MODE_META[composedOption.mode].badgeColor
                            }`}
                          >
                            执行行动：{EXPRESSION_MODE_META[composedOption.mode].label}
                          </span>
                        </div>
                        <div
                          data-testid="composed-expression-preview-text"
                          className="text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)] break-words leading-relaxed"
                        >
                          {composedFramed.childSpokenText}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="apply-composed-expression-btn"
                        data-composed-mode={composedOption.mode}
                        data-composed-next-node={composedOption.nextNodeId}
                        onClick={() => handleSelectTurnOption(composedOption)}
                        className="qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] min-h-[56px] px-4 py-2 rounded-xl bg-[var(--qy-hibiscus-ink)] hover:bg-[#55261F] hover:shadow-md text-[var(--qy-paper-cream-0)] text-xs font-black shrink-0 cursor-pointer shadow-2xs"
                      >
                        ✨ 用这句回应{framedNode.speakerName}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

          {/* P1-D 互动强化二：场景二（同学反复追问隐私）专属「表达边界 → 观察同伴反应 → 决定是否继续」三步台 */}
          {scenario.id === 'scenario_probing_classmate_drawing' &&
            !currentNode.isTerminal &&
            !endedEarlyVoluntarily && (
              <div
                data-testid="scenario2-boundary-loop-panel"
                className="bg-[var(--qy-moonlit-bg)]/80 border-2 border-[var(--qy-moonlit-border)] rounded-2xl p-3 space-y-2"
              >
                <div className="text-xs sm:text-sm font-black text-[var(--qy-moonlit-ink)]">
                  🛡️ 边界守护三步法（观察豆豆反应，决定要不要继续聊）：
                </div>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5 text-center">
                  <div
                    className={`p-2 rounded-xl border text-xs font-black ${
                      currentNode.roundNumber === 1
                        ? 'bg-[var(--qy-moonlit-ink)] text-[var(--qy-paper-cream-0)] border-[var(--qy-moonlit-border)]'
                        : 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-moonlit-ink)] border-[var(--qy-moonlit-border)]'
                    }`}
                  >
                    ① 表达我的边界
                  </div>
                  <div
                    className={`p-2 rounded-xl border text-xs font-black ${
                      currentNode.roundNumber >= 2
                        ? 'bg-[var(--qy-ochre-ink)] text-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)]'
                        : 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-pebble-ink)] border-[var(--qy-moonlit-border)]'
                    }`}
                  >
                    ② 观察豆豆表情语气
                  </div>
                  <div
                    className={`p-2 rounded-xl border text-xs font-black ${
                      currentNode.roundNumber >= 2
                        ? 'bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)]'
                        : 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-pebble-ink)] border-[var(--qy-moonlit-border)]'
                    }`}
                  >
                    ③ 决定继续/换座/找老师
                  </div>
                </div>
              </div>
            )}

          {/* 如果孩子主动点击了“随时停下对话”，展示正向肯定（A3: 明确标记为 PAUSED_VOLUNTARILY，不与完整体验混淆） */}
          {endedEarlyVoluntarily ? (
            <div
              data-testid="voluntary-pause-affirmation"
              data-outcome-status="PAUSED_VOLUNTARILY"
              className="bg-[var(--qy-moss-bg)] border-2 border-[var(--qy-moss-border)] rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-base sm:text-lg font-black text-[var(--qy-moss-ink)]">
                  🌟 你成功使用了「暂停对话」的权利！
                </h3>
                <span className="text-xs bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border border-[var(--qy-hibiscus-border)] px-3 py-1 rounded-full font-black">
                  已记录：自主暂停保护边界
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--qy-moss-ink)] font-bold leading-relaxed">
                在任何时候，只要你觉得不想继续回答或者想安静待一会儿，都可以停下对话。这不是逃避，也不是失败，而是你懂得保护自己的心！
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleRestartScenario}
                  className="min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-4 py-2 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[#DBE8DA] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] text-xs sm:text-sm font-black cursor-pointer active:scale-[0.97] transition-all motion-reduce:transition-none"
                >
                  试试这个情境的其他回应方式
                </button>
              </div>
            </div>
          ) : !currentNode.isTerminal ? (
            /* 当前轮次可选的不同表达方式卡片（精简文字密度，突出核心动作） */
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)]">
                  第 {currentNode.roundNumber} 轮回应选择（选你觉得最舒服的方式）：
                </h3>
                <button
                  type="button"
                  data-testid="pause-conversation-anytime-btn"
                  onClick={handlePauseConversationAnytime}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] px-3 py-1.5 rounded-xl bg-[#F5EFE4] hover:bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border-2 border-[var(--qy-hibiscus-border)] text-xs font-black cursor-pointer"
                >
                  <StorybookSymbol kind="shield" className="w-5 h-5 mr-1" /> 我不想聊了，现在暂停对话
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(currentNode.options || []).map((opt, optIdx) => {
                  const meta = EXPRESSION_MODE_META[opt.mode];
                  const isHighlightedByComposer =
                    scenario.id === 'scenario_curious_friend_pickup' &&
                    composedOption?.mode === opt.mode;
                  const framedOpt = resolveOptionFramedText(
                    opt,
                    framingMode,
                    hasTwoHomesContext
                  );
                  const shouldPulseOption =
                    !reducedMotion &&
                    ((coachAdvice.pulseTarget === 'friend-choice' && optIdx === 0) ||
                      (coachAdvice.pulseTarget === 'friend-safety-shield' &&
                        opt.mode === 'SEEK_ADULT_HELP'));
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`dialogue-option-${opt.id}`}
                      data-expression-mode={opt.mode}
                      onClick={() => handleSelectTurnOption(opt)}
                      className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] min-h-[60px] p-3.5 rounded-2xl border-2 text-left cursor-pointer flex flex-col justify-between shadow-2xs ${
                        isHighlightedByComposer
                          ? 'border-[var(--qy-hibiscus-border)] bg-[var(--qy-hibiscus-bg)]/80 hover:bg-[#EAD7CE] ring-2 ring-[var(--qy-hibiscus-border)]'
                          : 'border-[#C6A982]/80 bg-[#FAF7F0] hover:border-[var(--qy-hibiscus-border)] hover:bg-[#F5EFE4]'
                      } ${shouldPulseOption ? 'qy-3d-coach-pulse' : ''}`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StorybookSymbol kind={opt.mode === 'SEEK_ADULT_HELP' || opt.mode === 'STATE_BOUNDARY' || opt.mode === 'PAUSE_CONVERSATION' ? 'shield' : opt.mode === 'CHANGE_TOPIC' ? 'leaf' : 'chat'} className="w-6 h-6 text-[var(--qy-hibiscus-ink)]" />
                          <span
                            className={`text-xs font-black px-2 py-0.5 rounded-full border ${meta.badgeColor}`}
                          >
                            {meta.label} · {meta.shortTag}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] leading-snug">
                          {framedOpt.childSpokenText}
                        </p>
                      </div>
                      <p className="text-xs text-[var(--qy-pebble-ink)] font-medium mt-1.5 pt-1 border-t border-[var(--qy-pebble-border)]">
                        💡 {framedOpt.innerThoughtHint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* 当前场景多轮对话结束总结与切换入口 */
            <div
              data-testid="friend-scenario-terminal-card"
              data-outcome-status={
                computeOutcomeStatus(
                  currentNode.nodeId,
                  true,
                  endedEarlyVoluntarily,
                  chosenExpressionModes
                )
              }
              className="bg-[var(--qy-moss-bg)]/90 border-2 border-[var(--qy-moss-border)] rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-base sm:text-lg font-black text-[var(--qy-moss-ink)]">
                  {computeOutcomeStatus(
                    currentNode.nodeId,
                    true,
                    endedEarlyVoluntarily,
                    chosenExpressionModes
                  ) === 'PAUSED_VOLUNTARILY'
                    ? '🌿 你主动暂停了这段对话，保护了自己的舒服空间！'
                    : '✨ 本轮社交情境体验完成！'}
                </h3>
                <span className="text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] px-3 py-1 rounded-full font-black">
                  {computeOutcomeStatus(
                    currentNode.nodeId,
                    true,
                    endedEarlyVoluntarily,
                    chosenExpressionModes
                  ) === 'PAUSED_VOLUNTARILY'
                    ? '已记录：自主暂停保护边界'
                    : '小岛伙伴已记住你的真实完成'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--qy-moss-ink)] font-bold leading-relaxed">
                {framedNode.cognitiveReflectionNote}
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="retry-different-expression-btn"
                  onClick={handleRestartScenario}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-4 py-2 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[#DBE8DA] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] text-xs sm:text-sm font-black cursor-pointer"
                >
                  换一种表达方式再试一次
                </button>
                {ALL_FRIEND_HOME_SCENARIOS.map((sc) =>
                  sc.id !== scenario.id ? (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => handleSelectScenario(sc.id)}
                      className="qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] px-4 py-2 rounded-xl bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-md text-[var(--qy-paper-cream-0)] text-xs sm:text-sm font-black cursor-pointer"
                    >
                      去体验：{sc.categoryBadge}
                    </button>
                  ) : null
                ).slice(0, 2)}
              </div>
            </div>
          )}

          {/* 说话视角选择（置入舞台下方，保持孩子容易懂的表达，同时保留测试属性） */}
          <div
            data-testid="friend-home-framing-selector"
            className="qy-glass-wood rounded-2xl border-2 border-[var(--qy-ochre-border)]/90 p-2.5 sm:p-3 shadow-2xs space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-black text-[var(--qy-pebble-ink)]">
                🌱 你想从谁的角度来说话？
              </span>
              <span
                data-testid="active-framing-status"
                data-framing-mode={framingMode}
                data-two-homes-configured={hasTwoHomesContext ? 'true' : 'false'}
                className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)]"
              >
                {framingMode === 'STORY_CHILD'
                  ? '听听故事里的小朋友怎么说'
                  : hasTwoHomesContext
                    ? '按我自己的方式说 · 已记下家的安排'
                    : '按我自己的方式说'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="framing-mode-STORY_CHILD"
                onClick={() => handleSelectFramingMode('STORY_CHILD')}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-h-[56px] px-3 py-2 rounded-xl border-2 text-left cursor-pointer flex items-center justify-between gap-2 ${
                  framingMode === 'STORY_CHILD'
                    ? 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] font-black shadow-2xs'
                    : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] font-bold hover:border-[var(--qy-ochre-border)]'
                }`}
              >
                <span className="text-xs">📖 听听故事里的小朋友</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--qy-paper-cream-0)]/90 text-[var(--qy-pebble-ink)] shrink-0">
                  故事视角
                </span>
              </button>
              <button
                type="button"
                data-testid="framing-mode-OWN_EXPRESSION"
                onClick={() => handleSelectFramingMode('OWN_EXPRESSION')}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] px-3 py-2 rounded-xl border-2 text-left cursor-pointer flex items-center justify-between gap-2 ${
                  framingMode === 'OWN_EXPRESSION'
                    ? 'bg-[var(--qy-moss-bg)] hover:bg-[#DBE8DA] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] font-black shadow-2xs'
                    : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] font-bold hover:border-[var(--qy-moss-border)]'
                }`}
              >
                <span className="text-xs">🌱 按我自己的方式说</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--qy-paper-cream-0)]/90 text-[var(--qy-pebble-ink)] shrink-0">
                  {hasTwoHomesContext ? '我的家的安排' : '我的表达'}
                </span>
              </button>
            </div>
          </div>

          {(() => {
            const activeScenarioIdx = Math.max(
              0,
              ALL_FRIEND_HOME_SCENARIOS.findIndex((s) => s.id === scenario.id)
            );
            return renderStorybookPageFooter({
              pageIndex: activeScenarioIdx,
              pageCount: ALL_FRIEND_HOME_SCENARIOS.length,
              onPrev:
                activeScenarioIdx > 0
                  ? () => handleSelectScenario(ALL_FRIEND_HOME_SCENARIOS[activeScenarioIdx - 1].id)
                  : undefined,
              onNext:
                activeScenarioIdx < ALL_FRIEND_HOME_SCENARIOS.length - 1
                  ? () => handleSelectScenario(ALL_FRIEND_HOME_SCENARIOS[activeScenarioIdx + 1].id)
                  : undefined,
              prevLabel: '← 上一情境',
              nextLabel: '下一情境 →',
              prevAriaLabel: '上一页 · 朋友来做客',
              nextAriaLabel: '下一页 · 朋友来做客',
              pageDotLabels: ALL_FRIEND_HOME_SCENARIOS.map((s) => s.categoryBadge),
            });
          })()}
        </div>
      </div>
    </div>
  );
};
