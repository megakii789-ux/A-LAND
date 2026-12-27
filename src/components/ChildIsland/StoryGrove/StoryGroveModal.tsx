import React, { useState, useEffect, useRef } from 'react';
import {
  DoorOpen,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Volume2,
  CheckCircle2,
  ShieldCheck,
  X,
  Compass,
  MessageCircle,
  Home,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { LeafScenario, DoorType } from '../../../types';
import { INITIAL_LEAF_SCENARIOS } from '../../../data/mockData';
import { useApp } from '../../../context/AppContext';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import { isHeavyWeather } from '../../../domain/weather/soilWeatherContract';
import { LivingStorybookStageOverlay } from '../../../visual-v2/LivingStorybookStageOverlay';
import { companionAvatarUrl } from '../../../visual-v2/AlandVisualAssets';
import { LANDMARK_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import {
  CupScaleInteractiveIllustration,
  RainWeatherIllustration,
  LocationBadgeIllustration,
} from './StoryIllustrations';
import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';
import {
  loadProductExperienceMetrics,
  recordStoryGroveLeafProgress,
  recordStoryGroveTransferAttempt,
  recordUnknownHonestyChoice,
} from '../../../domain/cognitive/productExperienceMetrics';
import {
  INTERACTIVE_STORY_LEAVES,
  InteractiveStoryLeafId,
  STORY_GROVE_CAMP_TRANSFER_CHALLENGE,
  CupTablePosition,
  FlashlightBeamTarget,
  evaluateInteractiveLeafGoalCompletion,
  resolveInteractiveLeafActionEffectiveOutcome,
  evaluateCampTransferGoals,
  resolveCampActionEffectiveOutcome,
  isGenuineActionRevision,
} from '../../../domain/storyGrove/interactiveStoryLeaves';
import { IslandUiIconSvg } from '../CompanionIcons';
import {
  useModalReliability,
  renderStorybookPageFooter,
  DEFAULT_STORYBOOK_FALLBACK_PORTRAIT
} from '../../common/StorybookPageDeck';
import {
  StorybookStageShell,
  CompanionStagePresence,
  useReducedMotionFlag,
  type CompanionStageMood,
} from '../../common/StorybookStageShell';
import { Interactive3DCard } from '../../common/Interactive3DCard';
import { ANIMAL_COMPANIONS, type AnimalCompanionId } from '../../../domain/personalization';
import { Boundary } from '../../../domain/safety/types';
import { evaluateBoundaryAction } from '../../../domain/safety/boundaryPolicy';

const WALK_LOOP_STEPS = ['fen', 'tong', 'ze'] as const;

function isInteractiveStoryLeafId(leafId: string): leafId is InteractiveStoryLeafId {
  return Object.prototype.hasOwnProperty.call(INTERACTIVE_STORY_LEAVES, leafId);
}

const INTERACTIVE_LEAF_CAST_CAMEOS: Partial<
  Record<InteractiveStoryLeafId | 'hitting-boundary', { src: string; alt: string }[]>
> = {
  'cup-size': [
    { src: '/visual-v2/storybook-v6/grove_cameo_cup_size.webp', alt: '跳跳与噗噗大小水杯对比合绘' },
  ],
  'hitting-boundary': [
    { src: '/visual-v2/storybook-v6/grove_cameo_boundary.webp', alt: '温柔守护身体边界伙伴合绘' },
  ],
  'toy-share': [
    { src: '/visual-v2/storybook-v4/cast/rongrong_hedgehog.webp', alt: '小刺猬绒绒' },
    { src: '/visual-v2/storybook-v3/cast/bobo_bear.webp', alt: '小熊波波' },
  ],
  'rain-weather': [
    { src: '/visual-v2/storybook-v4/cast/guagua_frog.webp', alt: '小青蛙呱呱' },
    { src: '/visual-v2/storybook-v3/cast/timo_rabbit.webp', alt: '小兔提莫' },
  ],
  'rain-play': [
    { src: companionAvatarUrl('beibei_otter'), alt: '小海獭贝贝' },
    { src: companionAvatarUrl('tiantian_raccoon'), alt: '小浣熊天天' },
  ],
  'not-my-fault': [
    { src: '/visual-v2/storybook-v3/cast/bobo_bear.webp', alt: '小熊波波' },
    { src: companionAvatarUrl('qiqi_deer'), alt: '小鹿奇奇' },
  ],
  'two-homes-rules': [
    { src: '/visual-v2/storybook-v3/cast/timo_rabbit.webp', alt: '小兔提莫' },
    { src: companionAvatarUrl('tiantian_raccoon'), alt: '小浣熊天天' },
  ],
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialLeafId?: string | null;
}

export const StoryGroveModal: React.FC<Props> = ({ isOpen, onClose, initialLeafId }) => {
  const { completedLeaves, markLeafComplete, childQuotes, todayWeather, personalization } = useApp();
  const activeCompanionId: AnimalCompanionId =
    personalization?.companionId || 'guoguo_squirrel';
  const activeCompanion =
    ANIMAL_COMPANIONS[activeCompanionId] || ANIMAL_COMPANIONS.guoguo_squirrel;
  const reducedMotion = useReducedMotionFlag();

  const [activeLeafId, setActiveLeafId] = useState<string>(initialLeafId || 'cup-size');
  const [stage, setStage] = useState<
    'catalog' | 'doorIntro' | 'walkLoop' | 'choose' | 'offscreen' | 'compare' | 'transferChallenge'
  >('catalog');
  const [selectedDoor, setSelectedDoor] = useState<DoorType>('fen');
  const [walkSubStep, setWalkSubStep] = useState<'fen' | 'tong' | 'ze'>('fen');
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [customQuote, setCustomQuote] = useState<string>('');
  const [compareAnswered, setCompareAnswered] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Stage B interactive leaf states (with Sprint 4.1 direct drag/snap cup manipulation & FIX-01..03)
  const [leafMode, setLeafMode] = useState<'interactiveScene' | 'classicDoors'>('interactiveScene');
  const [inspectedHotspotIds, setInspectedHotspotIds] = useState<string[]>([]);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [selectedSceneActionId, setSelectedSceneActionId] = useState<string | null>(null);
  const [actionAttemptHistory, setActionAttemptHistory] = useState<string[]>([]);
  const [revisionCount, setRevisionCount] = useState<number>(0);
  const [lastObservedLeafAction, setLastObservedLeafAction] = useState<{
    actionId: string;
    outcomeState: string;
  } | null>(null);
  const [cupPosition, setCupPosition] = useState<CupTablePosition>('CENTER_TABLE');
  const [comparedCupPositions, setComparedCupPositions] = useState<
    ('NEXT_TO_BLOCK' | 'NEXT_TO_BUCKET')[]
  >([]);
  const [showParentCoReadDrawer, setShowParentCoReadDrawer] = useState<boolean>(false);

  // Sprint 4.1 FIX-04: Direct drag/drop state for cup-size SVG prop
  const svgCupRef = useRef<SVGSVGElement | null>(null);
  const [isDraggingCup, setIsDraggingCup] = useState<boolean>(false);
  const [dragCupSvgX, setDragCupSvgX] = useState<number | null>(null);
  const [dragStartClientX, setDragStartClientX] = useState<number | null>(null);
  const [hoveredCupDropZone, setHoveredCupDropZone] = useState<CupTablePosition | null>(null);
  const [cupDragRecoveryNote, setCupDragRecoveryNote] = useState<string | null>(null);

  // Wave 14 embodied prop states for expanded interactive leaves & redline safety shield
  const [rainPlayTentLit, setRainPlayTentLit] = useState<boolean>(false);
  const [rainChimeNoteCount, setRainChimeNoteCount] = useState<number>(0);
  const [boboCircleSorted, setBoboCircleSorted] = useState<boolean>(false);
  const [activeRoofSide, setActiveRoofSide] = useState<'HOUSE_A' | 'HOUSE_B'>('HOUSE_A');
  const [redlineShieldOpened, setRedlineShieldOpened] = useState<boolean>(false);

  // Stage C cross-game cognitive transfer challenge states (with Sprint 4.1 FIX-01..04)
  const [campInspectedIds, setCampInspectedIds] = useState<string[]>([]);
  const [activeCampHotspotId, setActiveCampHotspotId] = useState<string | null>(null);
  const [campBeamTarget, setCampBeamTarget] = useState<FlashlightBeamTarget>('OFF');
  const [campIlluminatedTargets, setCampIlluminatedTargets] = useState<FlashlightBeamTarget[]>([]);
  const [campCurrentActionId, setCampCurrentActionId] = useState<string | null>(null);
  const [campTriedActionIds, setCampTriedActionIds] = useState<string[]>([]);
  const [campLastObservedAction, setCampLastObservedAction] = useState<{
    actionId: string;
    outcomeState: string;
    wasUnsuccessfulOrIncomplete?: boolean;
  } | null>(null);
  const [campRevisionCount, setCampRevisionCount] = useState<number>(0);
  const [campRevisedMethod, setCampRevisedMethod] = useState<boolean>(false);
  // Sprint 4.1 FIX-03: Separate explicit external assistance flags from autonomous trial-and-error
  const [campUsedExternalHint, setCampUsedExternalHint] = useState<boolean>(false);
  const [campViewedReferenceAnswer, setCampViewedReferenceAnswer] = useState<boolean>(false);
  const [campReceivedAdultHelp, setCampReceivedAdultHelp] = useState<boolean>(false);
  const [campUnknownAcknowledged, setCampUnknownAcknowledged] = useState<boolean>(false);
  const [showCampParentDrawer, setShowCampParentDrawer] = useState<boolean>(false);

  // Sprint 4.1 FIX-04: Direct touch/pointer beam steering state for camp-transfer SVG scene
  const svgCampRef = useRef<SVGSVGElement | null>(null);
  const [isSteeringBeam, setIsSteeringBeam] = useState<boolean>(false);
  const [beamSvgPoint, setBeamSvgPoint] = useState<{ x: number; y: number } | null>(null);

  const [isSpeakingStory, setIsSpeakingStory] = useState<boolean>(
    typeof speechNarrator.getSpeaking === 'function' ? speechNarrator.getSpeaking() : false
  );

  useEffect(() => {
    if (typeof speechNarrator.subscribe !== 'function') return;
    return speechNarrator.subscribe(() => {
      if (typeof speechNarrator.getSpeaking === 'function') {
        setIsSpeakingStory(speechNarrator.getSpeaking());
      }
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setStage('catalog');
      return;
    }
    if (initialLeafId) {
      setActiveLeafId(initialLeafId);
    }
  }, [isOpen, initialLeafId]);

  const isCurrentHeavyWeather = todayWeather
    ? isHeavyWeather(
        todayWeather.primary,
        todayWeather.intensity >= 4 ? 'intense' : todayWeather.intensity >= 2 ? 'medium' : 'gentle'
      )
    : false;

  const currentLeaf: LeafScenario =
    INITIAL_LEAF_SCENARIOS.find((l) => l.id === activeLeafId) || INITIAL_LEAF_SCENARIOS[0];
  const AUDIT_LEAF_ALIAS: Record<string, string> = {
    'not-my-fault': 'family-transition',
  };
  const isStoryItemEnabled = (contentId: string) => {
    const resolvedId = AUDIT_LEAF_ALIAS[contentId] || contentId;
    return (
      !ContentAuditRegistry.getAuditRecord(resolvedId) ||
      ContentAuditRegistry.canRenderContent(resolvedId)
    );
  };
  const isCurrentLeafApproved =
    stage === 'transferChallenge'
      ? isStoryItemEnabled('cup-size')
      : isStoryItemEnabled(currentLeaf.id);

  const leafBoundary = (currentLeaf.boundary || Boundary.NONE) as Boundary;
  const boundaryEval = evaluateBoundaryAction(leafBoundary);
  const hasBoundaryConflict = leafBoundary !== Boundary.NONE;
  const isHardSafetyExitLeaf =
    leafBoundary === Boundary.PHYSICAL_HARM ||
    leafBoundary === Boundary.PHYSICAL_SAFETY ||
    leafBoundary === Boundary.PRIVACY_BOUNDARY ||
    leafBoundary === Boundary.SECRECY_COERCION ||
    leafBoundary === Boundary.PSYCHOLOGICAL_SAFETY ||
    currentLeaf.id === 'hitting-boundary';
  const canEnterTradeoffEvaluation = boundaryEval.canEnterTradeoffEvaluation;
  const interactiveLeafDef =
    !isHardSafetyExitLeaf && isInteractiveStoryLeafId(activeLeafId)
      ? INTERACTIVE_STORY_LEAVES[activeLeafId]
      : null;

  useEffect(() => {
    if (!canEnterTradeoffEvaluation) {
      if (stage === 'walkLoop' || stage === 'choose') {
        setStage('doorIntro');
      }
      if (interactiveLeafDef && leafMode === 'classicDoors') {
        setLeafMode('interactiveScene');
      }
    }
  }, [canEnterTradeoffEvaluation, interactiveLeafDef, leafMode, stage]);

  useEffect(() => {
    if (!isOpen) return;
    if (!isCurrentLeafApproved) return;
    if (stage === 'transferChallenge') {
      speechNarrator.speak(
        STORY_GROVE_CAMP_TRANSFER_CHALLENGE.openingNarrative,
        undefined,
        undefined,
        { speakerId: activeCompanionId, sceneId: 'camp_transfer' }
      );
    } else if (stage === 'doorIntro') {
      speechNarrator.speak(
        interactiveLeafDef ? interactiveLeafDef.sceneSettingPrompt : currentLeaf.summary,
        undefined,
        undefined,
        { speakerId: activeCompanionId, sceneId: 'story_grove' }
      );
    }
  }, [isOpen, stage, activeLeafId, isCurrentLeafApproved]);

  const handleCloseStoryGrove = () => {
    speechNarrator.stop();
    setStage('catalog');
    onClose();
  };

  useModalReliability({
    isOpen,
    onClose: handleCloseStoryGrove,
    scrollRef,
    suppressEscapeWhenNestedOpen: false,
    pageKey: `${stage}-${walkSubStep}-${activeLeafId}`
  });

  if (!isOpen) return null;

  const handleReturnToCatalog = () => {
    sounds.playClick();
    speechNarrator.stop();
    setStage('catalog');
  };

  const handleStartLeaf = (leafId: string) => {
    sounds.playClick();
    speechNarrator.stop();
    setActiveLeafId(leafId);
    setStage('doorIntro');
    setSelectedDoor('fen');
    setWalkSubStep('fen');
    setSelectedChoiceId(null);
    setCustomQuote(childQuotes[leafId] || '');
    setCompareAnswered(false);
    setShowParentCoReadDrawer(false);
    setIsDraggingCup(false);
    setDragCupSvgX(null);
    setHoveredCupDropZone(null);
    setCupDragRecoveryNote(null);
    setRainPlayTentLit(false);
    setRainChimeNoteCount(0);
    setBoboCircleSorted(false);
    setActiveRoofSide('HOUSE_A');
    setRedlineShieldOpened(false);

    const targetLeaf =
      INITIAL_LEAF_SCENARIOS.find((l) => l.id === leafId) || INITIAL_LEAF_SCENARIOS[0];
    const targetBoundary = (targetLeaf.boundary || Boundary.NONE) as Boundary;
    const isTargetHardSafetyExit =
      targetBoundary === Boundary.PHYSICAL_HARM ||
      targetBoundary === Boundary.PHYSICAL_SAFETY ||
      targetBoundary === Boundary.PRIVACY_BOUNDARY ||
      targetBoundary === Boundary.SECRECY_COERCION ||
      targetBoundary === Boundary.PSYCHOLOGICAL_SAFETY ||
      leafId === 'hitting-boundary';

    if (!isTargetHardSafetyExit && isInteractiveStoryLeafId(leafId)) {
      setLeafMode('interactiveScene');
      const savedMetrics = loadProductExperienceMetrics();
      const savedLeafState = savedMetrics.storyLeafStatesById[leafId];
      const restoredInspected = savedLeafState?.inspectedObjectIds || [];
      const restoredCompared = savedLeafState?.comparedCupPositions || [];
      const lastActId = savedLeafState?.chosenActionId || null;
      setInspectedHotspotIds(restoredInspected);
      setActiveHotspotId(null);
      setSelectedSceneActionId(lastActId);
      setActionAttemptHistory(savedLeafState?.actionAttemptHistory || []);
      setRevisionCount(savedLeafState?.revisionCount || 0);
      const effectiveSaved = resolveInteractiveLeafActionEffectiveOutcome(
        leafId,
        lastActId,
        restoredInspected,
        restoredCompared
      );
      setLastObservedLeafAction(
        lastActId
          ? { actionId: lastActId, outcomeState: effectiveSaved.effectiveSceneVisualEffect }
          : null
      );
      setCupPosition(savedLeafState?.cupPosition || 'CENTER_TABLE');
      setComparedCupPositions(restoredCompared);
    } else {
      setLeafMode('classicDoors');
    }
  };

  const handleStartTransferChallenge = () => {
    sounds.playClick();
    speechNarrator.stop();
    setActiveLeafId('cup-size');
    setStage('transferChallenge');
    setCampInspectedIds([]);
    setActiveCampHotspotId(null);
    setCampBeamTarget('OFF');
    setCampIlluminatedTargets([]);
    setCampCurrentActionId(null);
    setCampTriedActionIds([]);
    setCampLastObservedAction(null);
    setCampRevisionCount(0);
    setCampRevisedMethod(false);
    setCampUsedExternalHint(false);
    setCampViewedReferenceAnswer(false);
    setCampReceivedAdultHelp(false);
    setCampUnknownAcknowledged(false);
    setShowCampParentDrawer(false);
    setIsSteeringBeam(false);
    setBeamSvgPoint(null);
  };

  const handleSpeak = (
    text: string,
    sceneOverride?: 'story_grove' | 'camp_transfer'
  ) => {
    const resolvedSceneId =
      sceneOverride || (stage === 'transferChallenge' ? 'camp_transfer' : 'story_grove');
    speechNarrator.speak(text, undefined, undefined, {
      speakerId: activeCompanionId,
      sceneId: resolvedSceneId,
    });
  };

  const handleStoryPortraitError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied === 'true') return;
    img.dataset.fallbackApplied = 'true';
    img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
  };

  // Sprint 4.1 样板 A: 直接移动/拖拽蓝水杯道具到小积木旁、桌子中间或大水桶旁
  const handleMoveCupToPosition = (targetPosition: CupTablePosition) => {
    if (!interactiveLeafDef || interactiveLeafDef.id !== 'cup-size') return;
    sounds.playClick();
    setCupPosition(targetPosition);
    setCupDragRecoveryNote(null);

    let mappedHotspotId = 'obj_blue_cup';
    let nextCompared = comparedCupPositions;
    let spokenLine =
      '蓝水杯回到桌子中间：杯身上的两格水位线一点儿没变，杯子自己的大小没有改变。';

    if (targetPosition === 'NEXT_TO_BLOCK') {
      mappedHotspotId = 'obj_wooden_block';
      nextCompared = comparedCupPositions.includes('NEXT_TO_BLOCK')
        ? comparedCupPositions
        : [...comparedCupPositions, 'NEXT_TO_BLOCK'];
      spokenLine =
        '把蓝水杯移到小积木旁边：杯子比小积木高好多，跳跳开心得蹦起来说“看，是大杯子吧！”';
    } else if (targetPosition === 'NEXT_TO_BUCKET') {
      mappedHotspotId = 'obj_elephant_bucket';
      nextCompared = comparedCupPositions.includes('NEXT_TO_BUCKET')
        ? comparedCupPositions
        : [...comparedCupPositions, 'NEXT_TO_BUCKET'];
      spokenLine =
        '把蓝水杯移到大水桶旁边：杯子在大水桶旁边显得好小，噗噗笑着晃鼻子说“看，跟我的水桶比它真小！”';
    }

    setComparedCupPositions(nextCompared);
    setActiveHotspotId(mappedHotspotId);
    const nextInspected = inspectedHotspotIds.includes(mappedHotspotId)
      ? inspectedHotspotIds
      : [...inspectedHotspotIds, mappedHotspotId];
    setInspectedHotspotIds(nextInspected);
    handleSpeak(spokenLine);

    const effectiveOutcome = resolveInteractiveLeafActionEffectiveOutcome(
      interactiveLeafDef.id,
      selectedSceneActionId,
      nextInspected,
      nextCompared
    );

    const moveSummary =
      targetPosition === 'NEXT_TO_BLOCK'
        ? '把蓝水杯移到小积木旁比高低'
        : targetPosition === 'NEXT_TO_BUCKET'
          ? '把蓝水杯移到大水桶旁比大小'
          : '观察桌子中间的蓝水杯';

    recordStoryGroveLeafProgress(
      {
        leafId: interactiveLeafDef.id,
        inspectedObjectIds: nextInspected,
        chosenActionId: selectedSceneActionId,
        actionAttemptHistory,
        revisionCount,
        isCompleted: effectiveOutcome.isGoalCompleted,
        cupPosition: targetPosition,
        comparedCupPositions: nextCompared,
        updatedAt: new Date().toISOString(),
      },
      {
        gameId: 'story_grove',
        scenarioTitle: interactiveLeafDef.title,
        eventStage: effectiveOutcome.isGoalCompleted ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
        childChoiceSummary: effectiveOutcome.isGoalCompleted
          ? effectiveOutcome.effectiveCompanionSummary
          : moveSummary,
        companionReactionText: effectiveOutcome.isGoalCompleted
          ? effectiveOutcome.effectiveCompanionReaction
          : spokenLine,
        updatedAt: new Date().toISOString(),
      }
    );

    if (effectiveOutcome.isGoalCompleted) {
      markLeafComplete(interactiveLeafDef.id);
    }
  };

  // Sprint 4.1 FIX-04: Convert client (x, y) to SVG (0..420, 0..220) coordinates for cup-size
  const clientPointToCupSvg = (clientX: number, clientY: number): { svgX: number; svgY: number } => {
    const svgEl = svgCupRef.current;
    const rect = svgEl?.getBoundingClientRect();
    const width = rect && rect.width > 0 ? rect.width : 420;
    const height = rect && rect.height > 0 ? rect.height : 220;
    const left = rect && rect.width > 0 ? rect.left : 0;
    const top = rect && rect.height > 0 ? rect.top : 0;
    return {
      svgX: ((clientX - left) / width) * 420,
      svgY: ((clientY - top) / height) * 220,
    };
  };

  const mapSvgXToCupDropZone = (svgX: number): CupTablePosition => {
    if (svgX < 165) return 'NEXT_TO_BLOCK';
    if (svgX > 232) return 'NEXT_TO_BUCKET';
    return 'CENTER_TABLE';
  };

  const handleCupPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic test environments
      }
    }
    const { svgX } = clientPointToCupSvg(e.clientX, e.clientY);
    setIsDraggingCup(true);
    setDragStartClientX(e.clientX);
    setDragCupSvgX(svgX);
    setHoveredCupDropZone(mapSvgXToCupDropZone(svgX));
    setCupDragRecoveryNote(null);
  };

  const handleCupSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDraggingCup) return;
    const { svgX } = clientPointToCupSvg(e.clientX, e.clientY);
    setDragCupSvgX(svgX);
    setHoveredCupDropZone(mapSvgXToCupDropZone(svgX));
  };

  const handleCupSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDraggingCup) return;
    const { svgX, svgY } = clientPointToCupSvg(e.clientX, e.clientY);
    const deltaX = dragStartClientX !== null ? Math.abs(e.clientX - dragStartClientX) : 0;
    const targetZone = mapSvgXToCupDropZone(svgX);

    setIsDraggingCup(false);
    setDragCupSvgX(null);
    setDragStartClientX(null);
    setHoveredCupDropZone(null);

    // Accidental touch / out-of-bounds recovery: bounce back cleanly without corrupting state
    if (svgY < -20 || svgY > 240 || (deltaX < 6 && targetZone === cupPosition)) {
      setCupDragRecoveryNote(
        '蓝水杯稳稳留在原位啦！按住蓝水杯往左拖到小积木旁，或往右拖到大水桶旁就能吸附比大小哦。'
      );
      return;
    }

    handleMoveCupToPosition(targetZone);
  };

  const handleCupSvgPointerCancel = () => {
    if (!isDraggingCup) return;
    setIsDraggingCup(false);
    setDragCupSvgX(null);
    setDragStartClientX(null);
    setHoveredCupDropZone(null);
    setCupDragRecoveryNote('水杯轻轻回到木桌原位啦，可以再按住水杯拖到积木或水桶旁试试！');
  };

  // Stage B hotspot inspection (linked to prop movement in cup-size and evidence check in FIX-01/FIX-02)
  const handleInspectStoryHotspot = (hotspotId: string) => {
    if (!interactiveLeafDef) return;
    const hotspot = interactiveLeafDef.hotspots.find((h) => h.id === hotspotId);
    if (!hotspot) return;
    sounds.playClick();
    setActiveHotspotId(hotspotId);

    let nextCupPos = cupPosition;
    let nextCompared = comparedCupPositions;
    if (interactiveLeafDef.id === 'cup-size') {
      if (hotspotId === 'obj_wooden_block') {
        nextCupPos = 'NEXT_TO_BLOCK';
        nextCompared = comparedCupPositions.includes('NEXT_TO_BLOCK')
          ? comparedCupPositions
          : [...comparedCupPositions, 'NEXT_TO_BLOCK'];
      } else if (hotspotId === 'obj_elephant_bucket') {
        nextCupPos = 'NEXT_TO_BUCKET';
        nextCompared = comparedCupPositions.includes('NEXT_TO_BUCKET')
          ? comparedCupPositions
          : [...comparedCupPositions, 'NEXT_TO_BUCKET'];
      } else if (hotspotId === 'obj_blue_cup') {
        nextCupPos = 'CENTER_TABLE';
      }
      setCupPosition(nextCupPos);
      setComparedCupPositions(nextCompared);
    } else if (interactiveLeafDef.id === 'rain-weather') {
      if (hotspotId === 'obj_frog_pond' || hotspotId === 'obj_thirsty_sprouts') {
        sounds.playWaterSplash?.();
      }
    } else if (interactiveLeafDef.id === 'rain-play') {
      if (hotspotId === 'obj_window_raindrops' || hotspotId === 'obj_rain_chime_storybook') {
        sounds.playWaterSplash?.();
        setRainChimeNoteCount((c) => c + 1);
      } else if (hotspotId === 'obj_cozy_indoor_tent') {
        sounds.playLanternGlow?.();
        setRainPlayTentLit(true);
      }
    } else if (interactiveLeafDef.id === 'not-my-fault') {
      if (hotspotId === 'obj_adult_housing_circle') {
        sounds.playWoodLatch?.();
        setBoboCircleSorted(true);
      }
    } else if (interactiveLeafDef.id === 'two-homes-rules') {
      if (hotspotId === 'obj_house_a_tidy_story') {
        sounds.playWoodLatch?.();
        setActiveRoofSide('HOUSE_A');
      } else if (hotspotId === 'obj_house_b_blocks_milk') {
        sounds.playWoodLatch?.();
        setActiveRoofSide('HOUSE_B');
      } else if (hotspotId === 'obj_pocket_routine_dial') {
        sounds.playWoodLatch?.();
        setActiveRoofSide((prev) => (prev === 'HOUSE_A' ? 'HOUSE_B' : 'HOUSE_A'));
      }
    }

    const nextInspected = inspectedHotspotIds.includes(hotspotId)
      ? inspectedHotspotIds
      : [...inspectedHotspotIds, hotspotId];
    setInspectedHotspotIds(nextInspected);
    handleSpeak(`${hotspot.label}。${hotspot.inspectObservation} ${hotspot.inspectCharacterLine}`);

    const effectiveOutcome = resolveInteractiveLeafActionEffectiveOutcome(
      interactiveLeafDef.id,
      selectedSceneActionId,
      nextInspected,
      nextCompared
    );

    recordStoryGroveLeafProgress(
      {
        leafId: interactiveLeafDef.id,
        inspectedObjectIds: nextInspected,
        chosenActionId: selectedSceneActionId,
        actionAttemptHistory,
        revisionCount,
        isCompleted: effectiveOutcome.isGoalCompleted,
        cupPosition: nextCupPos,
        comparedCupPositions: nextCompared,
        updatedAt: new Date().toISOString(),
      },
      {
        gameId: 'story_grove',
        scenarioTitle: interactiveLeafDef.title,
        eventStage: effectiveOutcome.isGoalCompleted ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
        childChoiceSummary: effectiveOutcome.isGoalCompleted
          ? effectiveOutcome.effectiveCompanionSummary
          : `观察了「${hotspot.label}」`,
        companionReactionText: effectiveOutcome.isGoalCompleted
          ? effectiveOutcome.effectiveCompanionReaction
          : hotspot.inspectCharacterLine,
        updatedAt: new Date().toISOString(),
      }
    );
    if (effectiveOutcome.isGoalCompleted) {
      markLeafComplete(interactiveLeafDef.id);
    }
  };

  // Stage B action selection (with FIX-01 effective evidence outcome, FIX-02 action-linked evidence, FIX-03 genuine revision counting)
  const handleSelectStoryAction = (actionId: string) => {
    if (!interactiveLeafDef) return;
    const action = interactiveLeafDef.actions.find((a) => a.id === actionId);
    if (!action) return;
    sounds.playBell();

    const effectiveOutcome = resolveInteractiveLeafActionEffectiveOutcome(
      interactiveLeafDef.id,
      actionId,
      inspectedHotspotIds,
      comparedCupPositions
    );

    const isGenuineRev = isGenuineActionRevision(
      lastObservedLeafAction?.actionId ?? null,
      lastObservedLeafAction?.outcomeState ?? null,
      action.id,
      effectiveOutcome.effectiveSceneVisualEffect
    );

    const nextHistory = actionAttemptHistory.includes(actionId)
      ? actionAttemptHistory
      : [...actionAttemptHistory, actionId];
    const nextRevisionCount = isGenuineRev ? revisionCount + 1 : revisionCount;

    setSelectedSceneActionId(actionId);
    setActionAttemptHistory(nextHistory);
    setRevisionCount(nextRevisionCount);
    setLastObservedLeafAction({
      actionId: action.id,
      outcomeState: effectiveOutcome.effectiveSceneVisualEffect,
    });

    if (interactiveLeafDef.id === 'cup-size' || interactiveLeafDef.id === 'toy-share') {
      const reactionSpeech = effectiveOutcome.effectiveCharacterResponses
        .map((r) => `${r.speaker}说：${r.line}`)
        .join(' ');
      handleSpeak(`${effectiveOutcome.effectiveConsequenceSummary} ${reactionSpeech}`);
    } else if (effectiveOutcome.isGoalCompleted) {
      handleSpeak('哇！你仔细观察了画面里的线索，找到了温暖又合适的好办法！');
    } else {
      handleSpeak('先点点上方画面里的物件看清楚，或者换个办法再试试吧！');
    }

    recordStoryGroveLeafProgress(
      {
        leafId: interactiveLeafDef.id,
        inspectedObjectIds: inspectedHotspotIds,
        chosenActionId: actionId,
        actionAttemptHistory: nextHistory,
        revisionCount: nextRevisionCount,
        isCompleted: effectiveOutcome.isGoalCompleted,
        cupPosition,
        comparedCupPositions,
        updatedAt: new Date().toISOString(),
      },
      {
        gameId: 'story_grove',
        scenarioTitle: interactiveLeafDef.title,
        eventStage: effectiveOutcome.isGoalCompleted ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
        childChoiceSummary: effectiveOutcome.effectiveCompanionSummary,
        companionReactionText: effectiveOutcome.effectiveCompanionReaction,
        updatedAt: new Date().toISOString(),
      }
    );
    if (effectiveOutcome.isGoalCompleted) {
      markLeafComplete(interactiveLeafDef.id);
    }
  };

  // Sprint 4 FIX-03: 点击“回到场景换个办法”只返回观察态，绝不直接增加 revisionCount
  const handleReturnToSceneObserve = () => {
    sounds.playClick();
    setSelectedSceneActionId(null);
  };

  // Sprint 4.1 样板 B: 操作/拖动/照射手电筒光束照向不同区域
  const handleAimFlashlight = (
    target: FlashlightBeamTarget,
    options?: { silentIfSameTarget?: boolean }
  ) => {
    if (options?.silentIfSameTarget && target === campBeamTarget) {
      return;
    }
    sounds.playClick();
    setCampBeamTarget(target);
    const nextIlluminated =
      target === 'OFF' || campIlluminatedTargets.includes(target)
        ? campIlluminatedTargets
        : [...campIlluminatedTargets, target];
    setCampIlluminatedTargets(nextIlluminated);

    const matchedHotspot = STORY_GROVE_CAMP_TRANSFER_CHALLENGE.hotspots.find(
      (h) => h.beamTarget === target
    );
    let nextInspected = campInspectedIds;
    if (matchedHotspot) {
      setActiveCampHotspotId(matchedHotspot.id);
      nextInspected = campInspectedIds.includes(matchedHotspot.id)
        ? campInspectedIds
        : [...campInspectedIds, matchedHotspot.id];
      setCampInspectedIds(nextInspected);
      handleSpeak(
        `${matchedHotspot.revealedLabel}。${matchedHotspot.observationDetail} ${matchedHotspot.speakerName}说：${matchedHotspot.speakerLine}`
      );
    }

    if (campTriedActionIds.length > 0) {
      const { completedGoals, isAllGoalsCompleted } = evaluateCampTransferGoals(
        nextInspected,
        nextIlluminated,
        campTriedActionIds,
        campCurrentActionId
      );
      const effectiveCampOutcome = resolveCampActionEffectiveOutcome(
        campCurrentActionId,
        nextInspected,
        nextIlluminated
      );
      const anyExternalAssistance = Boolean(
        campUsedExternalHint || campViewedReferenceAnswer || campReceivedAdultHelp
      );
      recordStoryGroveTransferAttempt(
        {
          scenarioId: STORY_GROVE_CAMP_TRANSFER_CHALLENGE.id,
          inspectedObjectIds: nextInspected,
          illuminatedBeamTargets: nextIlluminated,
          chosenActions: campTriedActionIds,
          completedGoals,
          revisionCount: campRevisionCount,
          revisedAfterConsequence: campRevisedMethod,
          usedHintOrRevisionPrompt: anyExternalAssistance,
          usedExternalHint: campUsedExternalHint,
          viewedReferenceAnswer: campViewedReferenceAnswer,
          receivedAdultHelp: campReceivedAdultHelp,
          triedMultipleMethods: new Set(campTriedActionIds).size > 1 || campRevisionCount > 0,
          selfRevisedAfterConsequence: campRevisedMethod,
          isCompleted: isAllGoalsCompleted,
          completedAt: new Date().toISOString(),
        },
        campCurrentActionId
          ? {
              gameId: 'story_grove',
              scenarioTitle: STORY_GROVE_CAMP_TRANSFER_CHALLENGE.title,
              eventStage: isAllGoalsCompleted ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
              childChoiceSummary: effectiveCampOutcome.effectiveChoiceSummary,
              companionReactionText: effectiveCampOutcome.effectiveIslandFeedbackText,
              updatedAt: new Date().toISOString(),
            }
          : undefined
      );
    }
  };

  // Sprint 4.1 FIX-04: Direct touch/pointer flashlight beam steering across the camp SVG scene
  const clientPointToCampSvg = (clientX: number, clientY: number): { svgX: number; svgY: number } => {
    const svgEl = svgCampRef.current;
    const rect = svgEl?.getBoundingClientRect();
    const width = rect && rect.width > 0 ? rect.width : 420;
    const height = rect && rect.height > 0 ? rect.height : 220;
    const left = rect && rect.width > 0 ? rect.left : 0;
    const top = rect && rect.height > 0 ? rect.top : 0;
    return {
      svgX: Math.max(10, Math.min(410, ((clientX - left) / width) * 420)),
      svgY: Math.max(10, Math.min(210, ((clientY - top) / height) * 220)),
    };
  };

  const mapCampSvgPointToBeamTarget = (svgX: number, svgY: number): FlashlightBeamTarget => {
    if (svgX < 145 && svgY < 145) {
      return 'SHADOW_CURTAIN';
    }
    if (svgX >= 145 && svgX <= 280 && svgY < 122) {
      return 'OUTSIDE_BRANCH';
    }
    if (svgX > 280) {
      return 'TENT_INSIDE';
    }
    return 'LANTERN_DIFFUSER';
  };

  const handleCampScenePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic test environments
      }
    }
    const { svgX, svgY } = clientPointToCampSvg(e.clientX, e.clientY);
    setIsSteeringBeam(true);
    setBeamSvgPoint({ x: svgX, y: svgY });
    const target = mapCampSvgPointToBeamTarget(svgX, svgY);
    handleAimFlashlight(target, { silentIfSameTarget: false });
  };

  const handleCampScenePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isSteeringBeam) return;
    const { svgX, svgY } = clientPointToCampSvg(e.clientX, e.clientY);
    setBeamSvgPoint({ x: svgX, y: svgY });
    const target = mapCampSvgPointToBeamTarget(svgX, svgY);
    handleAimFlashlight(target, { silentIfSameTarget: true });
  };

  const handleCampScenePointerUpOrCancel = () => {
    if (!isSteeringBeam) return;
    setIsSteeringBeam(false);
  };

  // Stage C hotspot inspection (synchronizes with flashlight beam direction)
  const handleInspectCampHotspot = (hotspotId: string) => {
    const hotspot = STORY_GROVE_CAMP_TRANSFER_CHALLENGE.hotspots.find((h) => h.id === hotspotId);
    if (!hotspot) return;
    sounds.playClick();
    setActiveCampHotspotId(hotspotId);
    setCampBeamTarget(hotspot.beamTarget);

    const nextIlluminated = campIlluminatedTargets.includes(hotspot.beamTarget)
      ? campIlluminatedTargets
      : [...campIlluminatedTargets, hotspot.beamTarget];
    setCampIlluminatedTargets(nextIlluminated);

    const nextInspected = campInspectedIds.includes(hotspotId)
      ? campInspectedIds
      : [...campInspectedIds, hotspotId];
    setCampInspectedIds(nextInspected);
    handleSpeak(
      `${hotspot.revealedLabel}。${hotspot.observationDetail} ${hotspot.speakerName}说：${hotspot.speakerLine}`
    );

    if (campTriedActionIds.length > 0) {
      const { completedGoals, isAllGoalsCompleted } = evaluateCampTransferGoals(
        nextInspected,
        nextIlluminated,
        campTriedActionIds,
        campCurrentActionId
      );
      const effectiveCampOutcome = resolveCampActionEffectiveOutcome(
        campCurrentActionId,
        nextInspected,
        nextIlluminated
      );
      const anyExternalAssistance = Boolean(
        campUsedExternalHint || campViewedReferenceAnswer || campReceivedAdultHelp
      );
      recordStoryGroveTransferAttempt(
        {
          scenarioId: STORY_GROVE_CAMP_TRANSFER_CHALLENGE.id,
          inspectedObjectIds: nextInspected,
          illuminatedBeamTargets: nextIlluminated,
          chosenActions: campTriedActionIds,
          completedGoals,
          revisionCount: campRevisionCount,
          revisedAfterConsequence: campRevisedMethod,
          usedHintOrRevisionPrompt: anyExternalAssistance,
          usedExternalHint: campUsedExternalHint,
          viewedReferenceAnswer: campViewedReferenceAnswer,
          receivedAdultHelp: campReceivedAdultHelp,
          triedMultipleMethods: new Set(campTriedActionIds).size > 1 || campRevisionCount > 0,
          selfRevisedAfterConsequence: campRevisedMethod,
          isCompleted: isAllGoalsCompleted,
          completedAt: new Date().toISOString(),
        },
        campCurrentActionId
          ? {
              gameId: 'story_grove',
              scenarioTitle: STORY_GROVE_CAMP_TRANSFER_CHALLENGE.title,
              eventStage: isAllGoalsCompleted ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
              childChoiceSummary: effectiveCampOutcome.effectiveChoiceSummary,
              companionReactionText: effectiveCampOutcome.effectiveIslandFeedbackText,
              updatedAt: new Date().toISOString(),
            }
          : undefined
      );
    }
  };

  // Stage C action selection (with FIX-01 effective evidence outcome, FIX-02 current conflict separation, FIX-03 autonomous vs external hint)
  const handleSelectCampAction = (actionId: string) => {
    const action = STORY_GROVE_CAMP_TRANSFER_CHALLENGE.actions.find((a) => a.id === actionId);
    if (!action) return;
    sounds.playBell();

    const nextTried = campTriedActionIds.includes(actionId)
      ? campTriedActionIds
      : [...campTriedActionIds, actionId];

    const effectiveOutcome = resolveCampActionEffectiveOutcome(
      actionId,
      campInspectedIds,
      campIlluminatedTargets
    );

    const { completedGoals, isAllGoalsCompleted } = evaluateCampTransferGoals(
      campInspectedIds,
      campIlluminatedTargets,
      nextTried,
      actionId
    );

    const isGenuineRev =
      Boolean(campLastObservedAction?.wasUnsuccessfulOrIncomplete) &&
      isGenuineActionRevision(
        campLastObservedAction?.actionId ?? null,
        campLastObservedAction?.outcomeState ?? null,
        action.id,
        effectiveOutcome.effectiveVisualOutcomeState
      );

    const isCurrentActionUnsuccessful =
      !action.resolvesProblem ||
      !action.targetGoalId ||
      !completedGoals.includes(action.targetGoalId);

    const nextRevisionCount = isGenuineRev ? campRevisionCount + 1 : campRevisionCount;
    const nextRevisedMethod = Boolean(campRevisedMethod || isGenuineRev);
    // Sprint 4.1 FIX-03: Autonomous trial-and-error or self-revision NEVER sets external hint flags
    const anyExternalAssistance = Boolean(
      campUsedExternalHint || campViewedReferenceAnswer || campReceivedAdultHelp
    );

    setCampCurrentActionId(actionId);
    setCampTriedActionIds(nextTried);
    setCampLastObservedAction({
      actionId: action.id,
      outcomeState: effectiveOutcome.effectiveVisualOutcomeState,
      wasUnsuccessfulOrIncomplete: isCurrentActionUnsuccessful,
    });
    setCampRevisionCount(nextRevisionCount);
    setCampRevisedMethod(nextRevisedMethod);
    setCampUnknownAcknowledged(false);

    const reactionsText = effectiveOutcome.effectiveCharacterReactions
      .map((r) => `${r.speaker}说：${r.line}`)
      .join(' ');
    handleSpeak(`${effectiveOutcome.effectiveConsequenceNarrative} ${reactionsText}`);

    recordStoryGroveTransferAttempt(
      {
        scenarioId: STORY_GROVE_CAMP_TRANSFER_CHALLENGE.id,
        inspectedObjectIds: campInspectedIds,
        illuminatedBeamTargets: campIlluminatedTargets,
        chosenActions: nextTried,
        completedGoals,
        revisionCount: nextRevisionCount,
        revisedAfterConsequence: nextRevisedMethod,
        usedHintOrRevisionPrompt: anyExternalAssistance,
        usedExternalHint: campUsedExternalHint,
        viewedReferenceAnswer: campViewedReferenceAnswer,
        receivedAdultHelp: campReceivedAdultHelp,
        triedMultipleMethods: new Set(nextTried).size > 1 || nextRevisionCount > 0,
        selfRevisedAfterConsequence: nextRevisedMethod,
        isCompleted: isAllGoalsCompleted,
        completedAt: new Date().toISOString(),
      },
      {
        gameId: 'story_grove',
        scenarioTitle: STORY_GROVE_CAMP_TRANSFER_CHALLENGE.title,
        eventStage: isAllGoalsCompleted ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
        childChoiceSummary: effectiveOutcome.effectiveChoiceSummary,
        companionReactionText: effectiveOutcome.effectiveIslandFeedbackText,
        updatedAt: new Date().toISOString(),
      }
    );
  };

  // Sprint 4 FIX-03: 点击“换个方法再试”只回到观察/选择态，绝不直接增加修正次数或把 campRevisedMethod 设为 true
  const handleReviseCampMethod = () => {
    sounds.playClick();
    setCampCurrentActionId(null);
  };

  const handleRequestCampExternalHint = () => {
    sounds.playClick();
    setCampUsedExternalHint(true);
    handleSpeak(
      '小提示：试试先拖动或点击手电筒照亮窗外黑影和树枝，再对同伴说出你的想法，最后把光罩放到软布灯罩上共享照明。'
    );
  };

  const handleCampUnknownPause = () => {
    sounds.playClick();
    recordUnknownHonestyChoice('story_grove:leaf-camp-transfer');
    setCampUnknownAcknowledged(true);
    handleSpeak('暂时不知道也没关系！你可以先转动手电筒照一照，或者先休息一下回小岛。');
  };

  const savedMetricsSnapshot = loadProductExperienceMetrics();
  // Sprint 4.1 FIX-02: Only a true full single-run completion lights up the full camp lantern
  const hasCompletedCampTransfer = Boolean(savedMetricsSnapshot.hasEverCompletedFullCampRun);
  const currentCampGoalProgress = evaluateCampTransferGoals(
    campInspectedIds,
    campIlluminatedTargets,
    campTriedActionIds,
    campCurrentActionId
  );
  const effectiveLeafOutcome = interactiveLeafDef
    ? resolveInteractiveLeafActionEffectiveOutcome(
        interactiveLeafDef.id,
        selectedSceneActionId,
        inspectedHotspotIds,
        comparedCupPositions
      )
    : null;
  const effectiveCampOutcome = resolveCampActionEffectiveOutcome(
    campCurrentActionId,
    campInspectedIds,
    campIlluminatedTargets
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="故事林"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-sm p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        className="qy-paper-cream qy-landscape-scroll-modal border-2 border-[#CFA66B] rounded-[32px] max-w-2xl w-full shadow-2xl relative my-auto transition-all duration-200 text-[#2A2622] flex flex-col max-h-[92dvh] overflow-hidden"
      >
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[#CFA66B]/45">
          {stage === 'catalog' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-11 h-11 rounded-2xl bg-[#EBF2EA] text-[#254A33] flex items-center justify-center p-1 shadow-inner shrink-0 border border-[#8EB296]">
                    <LocationBadgeIllustration type="story" className="w-full h-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span
                      data-testid="v2-story-header-pinyin"
                      className="text-xs font-bold text-[#6C6359] tracking-wide block leading-tight mb-0.5"
                    >
                      {LANDMARK_PINYIN_LEXICON.story.pinyin}
                    </span>
                    <h3 className="text-[17px] sm:text-2xl leading-snug font-black text-[#2A2622]">
                      <span className="whitespace-nowrap">故事林 ·</span>{' '}
                      <span className="whitespace-nowrap">发现思考之叶</span>
                    </h3>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() =>
                      handleSpeak(
                        '欢迎来到故事林。点点童话场景里的东西，自己试试不同的办法，看看伙伴们会有什么反应！'
                      )
                    }
                    className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] p-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F8F0DF] border border-[#CFA66B]/60 text-[#5A3F1B] flex items-center justify-center cursor-pointer"
                    aria-label="朗读故事林介绍"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                  <button
                    onClick={handleCloseStoryGrove}
                    className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] text-[#5B5248] hover:text-[#2A2622] p-2 rounded-full bg-[#FAF7F0] hover:bg-[#F8F0DF] border border-[#CFA66B]/60 flex items-center justify-center cursor-pointer"
                    aria-label="离开故事林"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[#5B5248] font-medium leading-snug">
                古树书屋 · 翻开精装双页故事书：认一认、换一换、试一试
              </p>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (stage === 'walkLoop') {
                    setStage('doorIntro');
                  } else if (stage === 'choose') {
                    setStage('walkLoop');
                  } else {
                    handleReturnToCatalog();
                  }
                }}
                className="qy-tactile-press min-h-[56px] min-w-[56px] px-4 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F8F0DF] text-xs sm:text-sm font-black text-[#463E35] flex items-center gap-1.5 border border-[#CBBBA0] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>
                  {stage === 'walkLoop'
                    ? '重新选门'
                    : stage === 'choose'
                      ? '回到思考回路'
                      : !isCurrentLeafApproved || (stage === 'doorIntro' && (!interactiveLeafDef || leafMode === 'classicDoors'))
                        ? '返回叶子目录'
                        : '返回目录'}
                </span>
              </button>
              <button
                onClick={handleCloseStoryGrove}
                className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] text-[#5B5248] hover:text-[#2A2622] p-2 rounded-full bg-[#FAF7F0] hover:bg-[#F8F0DF] border border-[#CFA66B]/60 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="离开故事林"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          )}
        </div>

        <div ref={scrollRef} className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 pb-6">

        {/* ================= STAGE 0: 叶子选择目录 (CATALOG) ================= */}
        {stage === 'catalog' && (
          <div className="space-y-5">

            {/* 故事林专属 2.5D 千年古树洞书屋动态绘本舞台（mode="ambient-only" 清零顶栏无字胶囊） */}
            <div
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              className="qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[26px] overflow-hidden border-1.5 border-[#CFA66B]/85 bg-[#FAF7F0] shadow-md"
            >
              <div
                data-testid="v2-modal-scene-stage-story"
                className="qy-3d-diorama-plane relative w-full aspect-[16/9] max-h-52"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                >
                  <div
                    aria-hidden="true"
                    style={{
                      backgroundImage: "url('/visual-v2/scene-stage/scene_story_grove.webp')",
                      backgroundSize: 'cover',
                      backgroundPosition: 'center center',
                    }}
                    className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
                  />
                  <LivingStorybookStageOverlay
                    theme="story_grove"
                    compact={true}
                    mode="ambient-only"
                  />
                </div>
              </div>
              <div className="qy-3d-foreground flex flex-wrap items-center justify-between gap-1.5 border-t border-[#CFA66B]/55 bg-[#FAF7F0] px-3 py-2 text-xs font-black text-[#2A2622] min-w-0">
                <span className="px-3 py-0.5 rounded-full bg-[#EBF2EA] border border-[#8EB296]/80 text-[#254A33]">
                  📖 金叶古树书屋 · 高低木凳多视角观察剧场
                </span>
                <span className="px-3 py-0.5 rounded-full bg-[#F5EFE4] border border-[#CFA66B]/80 text-[#5A3F1B]">
                  换个高度看同一只水杯，发现新视角
                </span>
              </div>
              <div className="px-3 pb-3 pt-1 bg-[#FAF7F0]">
                <CompanionStagePresence
                  sceneKey="story-grove-catalog"
                  mood={isCurrentHeavyWeather ? 'comforting' : 'idle'}
                  compact={true}
                  bubbleText={
                    isCurrentHeavyWeather
                      ? '今天身体感受比较强烈，我们可以先看轻松的故事叶，随时都可以停下来休息。'
                      : '挑一片你感兴趣的故事叶翻开看看吧，每一页我都会在旁边陪着你。'
                  }
                  onReplaySpeech={() =>
                    handleSpeak(
                      '欢迎来到故事林。点点童话场景里的东西，自己试试不同的办法，看看伙伴们会有什么反应！'
                    )
                  }
                  replayAriaLabel={`听${activeCompanion.name}介绍故事林`}
                />
              </div>
            </div>

            {isCurrentHeavyWeather && (
              <div className="bg-[#EAF1F5] border border-[#8AAEC3] rounded-2xl p-3.5 flex items-center gap-3 text-[#234358]">
                <img
                  src={companionAvatarUrl(activeCompanionId)}
                  alt=""
                  aria-hidden="true"
                  onError={handleStoryPortraitError}
                  className="w-10 h-10 rounded-full object-contain bg-[#FAF7F0] border border-[#8AAEC3] shrink-0"
                />
                <div className="text-xs sm:text-sm min-w-0">
                  <span className="font-bold block">{activeCompanion.name}悄悄话：</span>
                  今天身体感受比较强烈，推荐先玩轻松的轻叶（如《一只杯子》），不给自己压力。
                </div>
              </div>
            )}

            {/* Stage C: 跨游戏认知迁移综合童话挑战入口 */}
            <Interactive3DCard
              maxTilt={4}
              className="qy-3d-book-stack rounded-[26px] bg-linear-to-r from-[#2C365C] via-[#2F4A44] to-[#254A33] text-[#FAF7F0] p-4 sm:p-5 border-2 border-[#CFA66B]/85 shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-black bg-[#F0D59B] text-[#2A2622] px-2.5 py-0.5 rounded-full">
                  树屋露营夜 · 自主探索新情境
                </span>
                {hasCompletedCampTransfer && (
                  <span
                    data-testid="camp-transfer-completed-pill"
                    className="text-xs font-extrabold text-[#B8DFC0] flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-4 h-4" /> 已点亮树屋露营灯
                  </span>
                )}
              </div>
              <h4 className="text-base sm:text-lg font-black text-[#FAF7F0]">
                {STORY_GROVE_CAMP_TRANSFER_CHALLENGE.title}
              </h4>
              <p className="text-xs sm:text-sm text-[#EAE2D3] mt-1 leading-relaxed">
                帐篷外有摇晃黑影、同伴紧追着问秘密、手电筒只有一把——不规定标准做法，由你自己观察和选择！
              </p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-[#F0D59B] font-semibold">
                  4 处露营物件可点 · 自由组合或调整方法
                </span>
                <button
                  type="button"
                  data-testid="open-camp-transfer-challenge"
                  onClick={handleStartTransferChallenge}
                  className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-2 rounded-2xl bg-[#E2B96F] hover:bg-[#D7AA5B] text-[#2A2622] font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <span>进入树屋露营夜</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </Interactive3DCard>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {INITIAL_LEAF_SCENARIOS.map((leaf) => {
                const isDone =
                  completedLeaves.includes(leaf.id) ||
                  savedMetricsSnapshot.completedStoryLeafIds.includes(leaf.id);
                const isAudited = isStoryItemEnabled(leaf.id);
                const leafBoundaryItem = (leaf.boundary || Boundary.NONE) as Boundary;
                const isRedlineSafetyLeaf =
                  leafBoundaryItem === Boundary.PHYSICAL_HARM ||
                  leafBoundaryItem === Boundary.PHYSICAL_SAFETY ||
                  leafBoundaryItem === Boundary.PRIVACY_BOUNDARY ||
                  leaf.id === 'hitting-boundary';
                const isInteractiveSceneLeaf =
                  !isRedlineSafetyLeaf && isInteractiveStoryLeafId(leaf.id);
                return (
                  <button
                    key={leaf.id}
                    data-testid={`story-catalog-leaf-${leaf.id}`}
                    onClick={() => {
                      sounds.playPaperFold?.();
                      handleStartLeaf(leaf.id);
                    }}
                    className="qy-3d-book-stack qy-3d-wood-tile text-left p-4 sm:p-5 rounded-[26px] qy-glass-wood border-1.5 border-[#CBBBA0] hover:border-[#CFA66B] group flex flex-col justify-between cursor-pointer min-h-[136px] min-w-[56px]"
                    aria-label={`探索故事叶：${leaf.title}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                        <span className="text-xs font-black text-[#3B6E4C]">{leaf.category}</span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isInteractiveSceneLeaf ? (
                            <span className="text-xs font-extrabold text-[#234358] bg-[#EAF1F5] border border-[#8AAEC3] px-2 py-0.5 rounded-full">
                              可动手场景 · 4物件
                            </span>
                          ) : null}
                          {leafBoundaryItem !== Boundary.NONE ? (
                            <span className="text-xs font-extrabold text-[#6D342B] bg-[#F6ECE8] border border-[#C98E80] px-2 py-0.5 rounded-full">
                              {isRedlineSafetyLeaf ? '安全保护盾 · 不权衡利弊' : '成人责任边界 · 不权衡'}
                            </span>
                          ) : null}
                          {!isAudited && (
                            <span className="text-xs font-bold text-[#5A3F1B] bg-[#F8F0DF] border border-[#CFA66B] px-2 py-0.5 rounded-full">
                              已暂时隐藏
                            </span>
                          )}
                          {isDone && (
                            <span className="text-xs font-extrabold text-[#254A33] flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" /> 已探索
                            </span>
                          )}
                        </div>
                      </div>
                      <h4 className="text-base sm:text-lg font-black text-[#2A2622] group-hover:text-[#5A3F1B] transition-colors">
                        {leaf.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#5B5248] mt-1 line-clamp-2 leading-relaxed">
                        {isAudited
                          ? leaf.summary
                          : '身边的大人在家庭设置里暂时收起了这片故事叶，可以先看看其他故事叶哦。'}
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#CBBBA0]/50 flex items-center justify-between text-xs sm:text-sm text-[#5A3F1B] font-bold">
                      <span>{isAudited ? `主角：${leaf.character}` : '已由大人暂时收起'}</span>
                      <span className="flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        {isAudited ? '点一点翻开 · 看看详情' : '查看提示'} <ArrowRight className="w-4 h-4" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= NON-CATALOG FALLBACK: 家长暂时隐藏该故事叶 ================= */}
        {stage !== 'catalog' && !isCurrentLeafApproved && (
          <div className="space-y-6">
            <div className="flex items-center justify-end">
              <span className="text-xs bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B] px-3 py-1 rounded-full font-bold">
                {currentLeaf.category} · {currentLeaf.character}
              </span>
            </div>

            <div
              data-testid="story-leaf-audit-gate-blocked"
              className="qy-glass-wood p-5 sm:p-7 rounded-3xl border-2 border-[#CFA66B] text-center space-y-4"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#FAF7F0] border border-[#CFA66B]/80 flex items-center justify-center mx-auto shadow-inner">
                <IslandUiIconSvg name="waiting_lantern" className="w-11 h-11" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg sm:text-xl font-black text-[#2A2622]">
                  这片故事叶正在休息中
                </h3>
                <p className="text-sm sm:text-base text-[#5B5248] max-w-md mx-auto leading-relaxed font-medium">
                  身边的大人在家庭设置里暂时收起了《{currentLeaf.title}》，你可以先看看别的故事叶，或回小岛上其他温暖的角落玩一玩。
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
                <button
                  type="button"
                  onClick={handleCloseStoryGrove}
                  className="qy-tactile-press min-h-[56px] min-w-[56px] px-5 py-3 bg-[#3B6E4C] hover:bg-[#2F593D] text-[#FAF7F0] font-black rounded-2xl text-sm sm:text-base cursor-pointer shadow-sm flex items-center justify-center gap-2"
                >
                  <Home className="w-5 h-5" />
                  <span>回小岛去别的地点玩</span>
                </button>
                <button
                  type="button"
                  onClick={handleReturnToCatalog}
                  className="qy-tactile-press min-h-[56px] min-w-[56px] px-5 py-3 bg-[#FAF7F0] hover:bg-[#F8F0DF] text-[#2A2622] font-bold rounded-2xl text-sm sm:text-base border-2 border-[#CBBBA0] cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>看其他故事叶</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= STAGE B: 可操作童话场景叶片 (cup-size & toy-share) ================= */}
        {stage === 'doorIntro' &&
          isCurrentLeafApproved &&
          interactiveLeafDef &&
          leafMode === 'interactiveScene' && (
            <div className="space-y-3" data-testid={`interactive-leaf-view-${interactiveLeafDef.id}`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  data-testid="story-inspected-counter"
                  className="text-xs bg-[#EBF2EA] text-[#254A33] px-3 py-1.5 rounded-full font-extrabold border border-[#8EB296]"
                >
                  已观察物件 {inspectedHotspotIds.length}/{interactiveLeafDef.hotspots.length}
                </span>
                {canEnterTradeoffEvaluation ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!canEnterTradeoffEvaluation) return;
                      setLeafMode('classicDoors');
                    }}
                    className="qy-tactile-press min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-2xl bg-[#F8F0DF] hover:bg-[#F0DFBE] text-[#5A3F1B] border border-[#CFA66B] text-xs font-black cursor-pointer"
                  >
                    三扇门卡片
                  </button>
                ) : (
                  <span
                    data-testid="story-boundary-guard-pill"
                    className="text-xs bg-[#F6ECE8] text-[#6D342B] px-3 py-1.5 rounded-full font-extrabold border border-[#C98E80]"
                  >
                    🛡️ 成人责任边界 · 不做利弊权衡
                  </span>
                )}
              </div>

              {(() => {
                const leafBackdropUrl =
                  interactiveLeafDef.id === 'cup-size'
                    ? '/visual-v2/story-cup-pilot/exports/webp/01_SCENE_LAYERS/desktop/L1_sky_distant.webp'
                    : interactiveLeafDef.id === 'two-homes-rules'
                      ? '/visual-v2/scene-stage/scene_two_homes_bridge.webp'
                      : '/visual-v2/scene-stage/scene_story_grove.webp';

                const leafCompanionMood: CompanionStageMood =
                  effectiveLeafOutcome?.isGoalCompleted
                    ? 'cheering'
                    : interactiveLeafDef.id === 'not-my-fault' ||
                        interactiveLeafDef.id === 'two-homes-rules'
                      ? 'comforting'
                      : activeHotspotId || selectedSceneActionId
                        ? 'thinking'
                        : 'listening';

                const leafCompanionBubble = effectiveLeafOutcome?.isGoalCompleted
                  ? '太棒啦！你亲自观察了画面里的线索，找到了温暖又稳妥的好办法。'
                  : activeHotspotId
                    ? `${activeCompanion.name}正陪你一起细看刚才点开的线索，再试试别的角落或做法吧。`
                    : interactiveLeafDef.id === 'cup-size'
                      ? '按住桌上的蓝水杯往左拖到小积木旁、往右拖到大水桶旁，看看杯子本身变没变。'
                      : interactiveLeafDef.id === 'not-my-fault'
                        ? '慢慢看清小熊的日常圈和大人的决定圈，大人的决定绝不是小孩的错。'
                        : interactiveLeafDef.id === 'two-homes-rules'
                          ? '拨一拨小拨盘看看两边的生活习惯，安全底线在任何地方都一样稳稳守护你。'
                          : '先点点画面里的物件看清每处细节，我就在旁边陪着你。';

                return (
                  <StorybookStageShell
                    backdropUrl={leafBackdropUrl}
                    testId={`storybook-stage-shell-${interactiveLeafDef.id}`}
                    enable3dParallax={interactiveLeafDef.id !== 'cup-size'}
                    dioramaDepth="deep"
                    showSpecular={true}
                    topBar={
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            {INTERACTIVE_LEAF_CAST_CAMEOS[interactiveLeafDef.id] ? (
                              <div className="flex items-center -space-x-2 shrink-0">
                                {(INTERACTIVE_LEAF_CAST_CAMEOS[interactiveLeafDef.id] || []).map(
                                  (cameo) => (
                                    <img
                                      key={cameo.src}
                                      src={cameo.src}
                                      alt={cameo.alt}
                                      onError={handleStoryPortraitError}
                                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-contain bg-[#FAF7F0] border border-[#CFA66B] p-0.5 shadow-2xs"
                                    />
                                  )
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center -space-x-2 shrink-0">
                                <img
                                  src="/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/tiaotiao_story_squirrel/states/idle.webp"
                                  alt="小松鼠跳跳"
                                  onError={handleStoryPortraitError}
                                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-contain bg-[#FAF7F0] border border-[#CFA66B] p-0.5 shadow-2xs"
                                />
                                <img
                                  src="/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/pupu_story_elephant/states/idle.webp"
                                  alt="小象噗噗"
                                  onError={handleStoryPortraitError}
                                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-contain bg-[#FAF7F0] border border-[#8AAEC3] p-0.5 shadow-2xs"
                                />
                              </div>
                            )}
                            <h3 className="text-[16px] sm:text-lg font-black text-[#2A2622] leading-snug min-w-0 flex-1">
                              {interactiveLeafDef.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSpeak(interactiveLeafDef.sceneSettingPrompt)}
                            className="w-14 h-14 min-w-[56px] min-h-[56px] p-2 rounded-2xl bg-[#F8F0DF] hover:bg-[#F0DFBE] border border-[#CFA66B]/70 text-[#5A3F1B] flex items-center justify-center cursor-pointer shrink-0"
                            aria-label="朗读场景提示"
                          >
                            <Volume2 className="w-5 h-5" />
                          </button>
                        </div>
                        <p className="text-xs sm:text-sm text-[#5A3F1B] font-bold leading-snug">
                          {interactiveLeafDef.subtitle}
                        </p>
                      </div>
                    }
                    companion={
                      <CompanionStagePresence
                        sceneKey={`story-leaf-${interactiveLeafDef.id}`}
                        mood={leafCompanionMood}
                        compact={true}
                        bubbleText={leafCompanionBubble}
                        onReplaySpeech={() => handleSpeak(interactiveLeafDef.sceneSettingPrompt)}
                        replayAriaLabel={`听${activeCompanion.name}朗读本页故事提示`}
                      />
                    }
                  >
                    <div className="space-y-2.5 min-w-0">
                      {/* 外部原生 HTML 顶部动态结论/状态横幅（零 SVG 文字节点压字） */}
                      {interactiveLeafDef.id === 'cup-size' && (
                        <div
                          data-testid="cup-comparison-cue"
                          className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-[#C6A982]/70 bg-[#F5EFE4] px-3 py-2 text-xs font-extrabold min-w-0"
                        >
                          <span
                            data-testid="cup-constant-size-gauge"
                            className="inline-flex items-center gap-1 rounded-full bg-[#EAF1F5] border border-[#8AAEC3] px-2.5 py-1 text-[#234358]"
                          >
                            ☕ 蓝水杯自身高度：2格高(不变)
                          </span>
                          {cupPosition === 'NEXT_TO_BLOCK' && (
                            <span
                              data-testid="cup-vs-block-visual-badge"
                              className="inline-flex items-center gap-1 rounded-full bg-[#EBF2EA] border border-[#688E70] px-2.5 py-1 text-[#254A33]"
                            >
                              🐿️ 比小积木高 · 跳跳觉得是大杯子
                            </span>
                          )}
                          {cupPosition === 'NEXT_TO_BUCKET' && (
                            <span
                              data-testid="cup-vs-bucket-visual-badge"
                              className="inline-flex items-center gap-1 rounded-full bg-[#EAF1F5] border border-[#4E7D99] px-2.5 py-1 text-[#1D3E53]"
                            >
                              🐘 比大水桶矮 · 噗噗觉得是小杯子
                            </span>
                          )}
                          {cupPosition === 'CENTER_TABLE' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F0] border border-[#CFA66B]/80 px-2.5 py-1 text-[#5A3F1B]">
                              🎯 放在木桌中间：左右拖动水杯比一比
                            </span>
                          )}
                          {selectedSceneActionId === 'act_compare_both_sides' &&
                            effectiveLeafOutcome?.hasAllRequiredEvidence && (
                              <span
                                data-testid="svg-effect-compare-both"
                                className="w-full rounded-xl bg-[#EBF2EA] border border-[#688E70] px-3 py-1.5 text-[#254A33]"
                              >
                                ✨ 同一只水杯：跟小积木比显得大 ↑ · 跟大水桶比显得小 ↓
                              </span>
                            )}
                          {selectedSceneActionId === 'act_compare_both_sides' &&
                            !effectiveLeafOutcome?.hasAllRequiredEvidence && (
                              <span
                                data-testid="svg-effect-pending-evidence"
                                className="w-full rounded-xl bg-[#EAF1F5] border border-[#8AAEC3] px-3 py-1.5 text-[#234358]"
                              >
                                👆 把蓝水杯先后移到小积木和大水桶旁亲自比比看！
                              </span>
                            )}
                          {selectedSceneActionId === 'act_only_look_squirrel' && (
                            <span
                              data-testid="svg-effect-single-side"
                              className="w-full rounded-xl bg-[#F6ECE8] border border-[#C98E80] px-3 py-1.5 text-[#6D342B]"
                            >
                              🔍 右边的大水桶还没对比到呢，把水杯移过去看看吧…
                            </span>
                          )}
                          {selectedSceneActionId === 'act_ask_usage_need' &&
                            effectiveLeafOutcome?.hasAllRequiredEvidence && (
                              <span
                                data-testid="svg-effect-ask-need"
                                className="w-full rounded-xl bg-[#F8F0DF] border border-[#CFA66B] px-3 py-1.5 text-[#5A3F1B]"
                              >
                                🌱 跳跳想浇 3 棵小花苗 · 噗噗想装满一整桶水
                              </span>
                            )}
                        </div>
                      )}

                      {interactiveLeafDef.id === 'toy-share' &&
                        (effectiveLeafOutcome?.effectiveSceneVisualEffect === 'COOPERATE_ROLES' ||
                          effectiveLeafOutcome?.effectiveSceneVisualEffect === 'HOURGLASS_TURNS' ||
                          selectedSceneActionId === 'act_grab_first') && (
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            {effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                              'COOPERATE_ROLES' && (
                              <div
                                data-testid="svg-effect-cooperate-roles"
                                className="w-full rounded-2xl bg-[#EBF2EA] border border-[#688E70] px-3 py-2 text-xs font-extrabold text-[#254A33]"
                              >
                                🚂 小火车稳稳进站！司机与站长默契分工真热闹
                              </div>
                            )}
                            {effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                              'HOURGLASS_TURNS' && (
                              <div
                                data-testid="svg-effect-hourglass-turns"
                                className="w-full rounded-2xl bg-[#F8F0DF] border border-[#CFA66B] px-3 py-2 text-xs font-extrabold text-[#5A3F1B]"
                              >
                                ⏳ 松果沙漏计时约定：跑完两圈到站准时交接！
                              </div>
                            )}
                            {selectedSceneActionId === 'act_grab_first' && (
                              <div
                                data-testid="svg-effect-grab-first"
                                className="w-full rounded-2xl bg-[#F6ECE8] border border-[#C98E80] px-3 py-2 text-xs font-extrabold text-[#6D342B]"
                              >
                                ⚠️ 争抢让小火车偏离了木轨道，积木车站空荡荡的…
                              </div>
                            )}
                          </div>
                        )}

                      {interactiveLeafDef.id === 'rain-weather' &&
                        (effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                          'RAIN_BOTH_PERSPECTIVES' ||
                          effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                            'RAIN_INDOOR_PICNIC_INVITE' ||
                          selectedSceneActionId === 'act_rain_blame_sky_only') && (
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            {(effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                              'RAIN_BOTH_PERSPECTIVES' ||
                              effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                                'RAIN_INDOOR_PICNIC_INVITE') && (
                              <div
                                data-testid="svg-effect-rain-both"
                                className="w-full rounded-2xl bg-[#EBF2EA] border border-[#688E70] px-3 py-2 text-xs font-extrabold text-[#254A33]"
                              >
                                🌦️ 同一场春雨：荷塘麦苗喝饱水 · 木廊檐下听雨享点心
                              </div>
                            )}
                            {selectedSceneActionId === 'act_rain_blame_sky_only' && (
                              <div
                                data-testid="svg-effect-rain-single-blame"
                                className="w-full rounded-2xl bg-[#F6ECE8] border border-[#C98E80] px-3 py-2 text-xs font-extrabold text-[#6D342B]"
                              >
                                🌧️ 只顾着埋怨下雨，还没看到荷塘与麦苗欢喜的另一面…
                              </div>
                            )}
                          </div>
                        )}

                      {interactiveLeafDef.id === 'not-my-fault' && (
                        <button
                          type="button"
                          onClick={() => handleInspectStoryHotspot('obj_bobo_worry_bubble')}
                          className={`min-h-[56px] min-w-[56px] w-full rounded-2xl border px-3 py-2 text-xs font-extrabold text-left flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-opacity motion-reduce:transition-none ${
                            boboCircleSorted ||
                            effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                              'FAULT_SEPARATE_CIRCLES'
                              ? 'bg-[#ECEFF6]/65 border-[#96A1C7]/60 text-[#2C365C]/75'
                              : 'bg-[#ECEFF6] border-[#96A1C7] text-[#2C365C]'
                          }`}
                        >
                          <span>💭 波波脑海里的猜测泡泡：“是不是因为我打翻果酱？”</span>
                          <span className="rounded-full bg-[#FAF7F0] border border-[#96A1C7] px-2.5 py-0.5 text-xs font-black text-[#2C365C]">
                            {boboCircleSorted ||
                            effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                              'FAULT_SEPARATE_CIRCLES'
                              ? '已认清：只是猜测，不是事实'
                              : '点我看看是不是事实'}
                          </span>
                        </button>
                      )}

                      {/* 2.5D 水彩绘本交互画布（SVG 内部严格零文字节点） */}
                      <div
                        data-testid={`interactive-leaf-scene-${interactiveLeafDef.id}`}
                        data-scene-effect={
                          selectedSceneActionId
                            ? effectiveLeafOutcome?.effectiveSceneVisualEffect || 'OBSERVING'
                            : 'INITIAL_OBSERVE'
                        }
                        data-cup-position={
                          interactiveLeafDef.id === 'cup-size' ? cupPosition : undefined
                        }
                        data-compared-count={
                          interactiveLeafDef.id === 'cup-size'
                            ? comparedCupPositions.length
                            : undefined
                        }
                        className={`relative rounded-2xl overflow-hidden border-2 border-[#CFA66B] bg-[#F5EFE4] aspect-[420/220] min-h-[188px] w-full select-none ${
                          interactiveLeafDef.id === 'cup-size' ? 'touch-none' : 'touch-pan-y'
                        }`}
                      >
                        {interactiveLeafDef.id === 'cup-size' ? (
                          <>
                            {/* story-cup-pilot 5 层树屋木桌透视水彩底图 (L1..L4) */}
                            <img
                              src="/visual-v2/story-cup-pilot/exports/webp/01_SCENE_LAYERS/desktop/L1_sky_distant.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
                            />
                            <img
                              src="/visual-v2/story-cup-pilot/exports/webp/01_SCENE_LAYERS/desktop/L2_treehouse_arch.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
                            />
                            <img
                              src="/visual-v2/story-cup-pilot/exports/webp/01_SCENE_LAYERS/desktop/L3_shelves_lamps_foliage.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
                            />
                            <img
                              src="/visual-v2/story-cup-pilot/exports/webp/01_SCENE_LAYERS/desktop/L4_tabletop.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
                            />

                            <svg
                              ref={svgCupRef}
                              data-testid="story-interactive-svg-cup-size"
                              viewBox="0 0 420 220"
                              className="relative z-10 w-full h-full touch-none"
                              role="img"
                              aria-label="一只杯子是大还是小树屋木桌场景（可按住蓝水杯左右拖动对比）"
                              onPointerMove={handleCupSvgPointerMove}
                              onPointerUp={handleCupSvgPointerUp}
                              onPointerCancel={handleCupSvgPointerCancel}
                            >
                              {/* 3 个桌面吸附放置区（严格保留原坐标与 data-testid） */}
                              <rect
                                data-testid="cup-dropzone-NEXT_TO_BLOCK"
                                x="94"
                                y="86"
                                width="62"
                                height="56"
                                rx="12"
                                fill={hoveredCupDropZone === 'NEXT_TO_BLOCK' ? '#B8DFC0' : '#FAF7F0'}
                                fillOpacity={
                                  isDraggingCup
                                    ? hoveredCupDropZone === 'NEXT_TO_BLOCK'
                                      ? '0.68'
                                      : '0.32'
                                    : '0.18'
                                }
                                stroke={hoveredCupDropZone === 'NEXT_TO_BLOCK' ? '#3B6E4C' : '#C2813B'}
                                strokeWidth={hoveredCupDropZone === 'NEXT_TO_BLOCK' ? '2.5' : '1.6'}
                                strokeDasharray="4 3"
                                onClick={() => handleMoveCupToPosition('NEXT_TO_BLOCK')}
                                style={{ cursor: 'pointer' }}
                              />
                              <rect
                                data-testid="cup-dropzone-CENTER_TABLE"
                                x="174"
                                y="86"
                                width="62"
                                height="56"
                                rx="12"
                                fill={hoveredCupDropZone === 'CENTER_TABLE' ? '#CFE1EC' : '#FAF7F0'}
                                fillOpacity={
                                  isDraggingCup
                                    ? hoveredCupDropZone === 'CENTER_TABLE'
                                      ? '0.68'
                                      : '0.32'
                                    : '0.18'
                                }
                                stroke={hoveredCupDropZone === 'CENTER_TABLE' ? '#3A6D8C' : '#C2813B'}
                                strokeWidth={hoveredCupDropZone === 'CENTER_TABLE' ? '2.5' : '1.6'}
                                strokeDasharray="4 3"
                                onClick={() => handleMoveCupToPosition('CENTER_TABLE')}
                                style={{ cursor: 'pointer' }}
                              />
                              <rect
                                data-testid="cup-dropzone-NEXT_TO_BUCKET"
                                x="236"
                                y="86"
                                width="62"
                                height="56"
                                rx="12"
                                fill={hoveredCupDropZone === 'NEXT_TO_BUCKET' ? '#B8DFC0' : '#FAF7F0'}
                                fillOpacity={
                                  isDraggingCup
                                    ? hoveredCupDropZone === 'NEXT_TO_BUCKET'
                                      ? '0.68'
                                      : '0.32'
                                    : '0.18'
                                }
                                stroke={hoveredCupDropZone === 'NEXT_TO_BUCKET' ? '#3B6E4C' : '#C2813B'}
                                strokeWidth={hoveredCupDropZone === 'NEXT_TO_BUCKET' ? '2.5' : '1.6'}
                                strokeDasharray="4 3"
                                onClick={() => handleMoveCupToPosition('NEXT_TO_BUCKET')}
                                style={{ cursor: 'pointer' }}
                              />

                              {isDraggingCup && hoveredCupDropZone && (
                                <circle
                                  data-testid="cup-snap-highlight"
                                  data-snap-zone={hoveredCupDropZone}
                                  cx={
                                    hoveredCupDropZone === 'NEXT_TO_BLOCK'
                                      ? '125'
                                      : hoveredCupDropZone === 'NEXT_TO_BUCKET'
                                        ? '267'
                                        : '205'
                                  }
                                  cy="114"
                                  r="30"
                                  fill="none"
                                  stroke="#3B6E4C"
                                  strokeWidth="3"
                                  strokeDasharray="5 3"
                                />
                              )}

                              {/* 左侧：小松鼠跳跳立绘 + 透明水彩小木块 obj_wooden_block.webp */}
                              <g
                                transform="translate(22, 62)"
                                onClick={() => handleMoveCupToPosition('NEXT_TO_BLOCK')}
                                style={{ cursor: 'pointer' }}
                              >
                                <circle
                                  cx="30"
                                  cy="36"
                                  r="28"
                                  fill={cupPosition === 'NEXT_TO_BLOCK' ? '#F8F0DF' : '#FAF7F0'}
                                  fillOpacity="0.88"
                                  stroke={cupPosition === 'NEXT_TO_BLOCK' ? '#C2813B' : '#CBBBA0'}
                                  strokeWidth="2"
                                />
                                <image
                                  href={
                                    cupPosition === 'NEXT_TO_BLOCK'
                                      ? '/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/tiaotiao_story_squirrel/states/celebrate.webp'
                                      : '/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/tiaotiao_story_squirrel/states/idle.webp'
                                  }
                                  x="2"
                                  y="6"
                                  width="56"
                                  height="56"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                                <image
                                  href="/visual-v2/story-cup-pilot/exports/webp/03_INTERACTIVE_PROPS/obj_wooden_block.webp"
                                  x="44"
                                  y="46"
                                  width="44"
                                  height="44"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                                {(inspectedHotspotIds.includes('obj_wooden_block') ||
                                  comparedCupPositions.includes('NEXT_TO_BLOCK')) && (
                                  <circle
                                    cx="66"
                                    cy="68"
                                    r="22"
                                    fill="none"
                                    stroke="#3B6E4C"
                                    strokeWidth="2.2"
                                    strokeDasharray="4 2"
                                  />
                                )}
                              </g>

                              {/* 右侧：小象噗噗立绘 + 透明水彩大水桶 obj_elephant_bucket.webp */}
                              <g
                                transform="translate(296, 46)"
                                onClick={() => handleMoveCupToPosition('NEXT_TO_BUCKET')}
                                style={{ cursor: 'pointer' }}
                              >
                                <circle
                                  cx="76"
                                  cy="44"
                                  r="32"
                                  fill={cupPosition === 'NEXT_TO_BUCKET' ? '#EAF1F5' : '#FAF7F0'}
                                  fillOpacity="0.88"
                                  stroke={cupPosition === 'NEXT_TO_BUCKET' ? '#3A6D8C' : '#CBBBA0'}
                                  strokeWidth="2"
                                />
                                <image
                                  href={
                                    cupPosition === 'NEXT_TO_BUCKET'
                                      ? '/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/pupu_story_elephant/states/celebrate.webp'
                                      : '/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/pupu_story_elephant/states/idle.webp'
                                  }
                                  x="42"
                                  y="8"
                                  width="68"
                                  height="68"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                                <image
                                  href="/visual-v2/story-cup-pilot/exports/webp/03_INTERACTIVE_PROPS/obj_elephant_bucket.webp"
                                  x="-2"
                                  y="38"
                                  width="64"
                                  height="68"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                                {(inspectedHotspotIds.includes('obj_elephant_bucket') ||
                                  comparedCupPositions.includes('NEXT_TO_BUCKET')) && (
                                  <circle
                                    cx="30"
                                    cy="72"
                                    r="30"
                                    fill="none"
                                    stroke="#3B6E4C"
                                    strokeWidth="2.2"
                                    strokeDasharray="4 2"
                                  />
                                )}
                              </g>

                              {/* 底部：树枝刻度尺 obj_twig_ruler.webp */}
                              <g
                                transform="translate(115, 164)"
                                onClick={() => handleInspectStoryHotspot('obj_twig_ruler')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="-6"
                                  width="190"
                                  height="44"
                                  rx="10"
                                  fill="transparent"
                                />
                                <image
                                  href="/visual-v2/story-cup-pilot/exports/webp/03_INTERACTIVE_PROPS/obj_twig_ruler.webp"
                                  x="18"
                                  y="-4"
                                  width="154"
                                  height="42"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                                {inspectedHotspotIds.includes('obj_twig_ruler') && (
                                  <rect
                                    x="16"
                                    y="2"
                                    width="158"
                                    height="28"
                                    rx="10"
                                    fill="none"
                                    stroke="#3B6E4C"
                                    strokeWidth="2"
                                    strokeDasharray="4 2"
                                  />
                                )}
                              </g>

                              {/* 可拖拽透明水彩蓝水杯 obj_blue_cup.webp */}
                              <g
                                data-testid="movable-blue-cup-prop"
                                data-cup-position={cupPosition}
                                data-dragging={isDraggingCup ? 'true' : 'false'}
                                onPointerDown={handleCupPointerDown}
                                style={{ cursor: isDraggingCup ? 'grabbing' : 'grab' }}
                                transform={
                                  isDraggingCup && dragCupSvgX !== null
                                    ? `translate(${Math.round(Math.max(58, Math.min(308, dragCupSvgX - 24)))}, 82)`
                                    : cupPosition === 'NEXT_TO_BLOCK'
                                      ? 'translate(102, 88)'
                                      : cupPosition === 'NEXT_TO_BUCKET'
                                        ? 'translate(242, 88)'
                                        : 'translate(182, 88)'
                                }
                              >
                                <rect
                                  x="-10"
                                  y="-8"
                                  width="72"
                                  height="72"
                                  fill="transparent"
                                />
                                {isDraggingCup && (
                                  <ellipse
                                    cx="26"
                                    cy="52"
                                    rx="24"
                                    ry="8"
                                    fill="#F0D59B"
                                    opacity="0.7"
                                  />
                                )}
                                <image
                                  href="/visual-v2/story-cup-pilot/exports/webp/03_INTERACTIVE_PROPS/obj_blue_cup.webp"
                                  x="-2"
                                  y="0"
                                  width="56"
                                  height="56"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                              </g>

                              {/* 纯几何比例对比弧线与单边未看柔化暗角（无任何文字遮挡） */}
                              {cupPosition === 'NEXT_TO_BLOCK' && (
                                <path
                                  d="M 88 124 Q 104 94 122 104"
                                  fill="none"
                                  stroke="#3B6E4C"
                                  strokeWidth="2.5"
                                  strokeDasharray="4 2"
                                  pointerEvents="none"
                                />
                              )}
                              {cupPosition === 'NEXT_TO_BUCKET' && (
                                <path
                                  d="M 278 106 Q 294 84 316 94"
                                  fill="none"
                                  stroke="#3A6D8C"
                                  strokeWidth="2.5"
                                  strokeDasharray="4 2"
                                  pointerEvents="none"
                                />
                              )}
                              {selectedSceneActionId === 'act_compare_both_sides' &&
                                effectiveLeafOutcome?.hasAllRequiredEvidence && (
                                  <g pointerEvents="none">
                                    <path
                                      d="M 92 114 Q 146 66 196 98"
                                      fill="none"
                                      stroke="#3B6E4C"
                                      strokeWidth="2.8"
                                      strokeDasharray="5 3"
                                    />
                                    <path
                                      d="M 224 98 Q 272 62 318 92"
                                      fill="none"
                                      stroke="#3A6D8C"
                                      strokeWidth="2.8"
                                      strokeDasharray="5 3"
                                    />
                                  </g>
                                )}
                              {selectedSceneActionId === 'act_only_look_squirrel' && (
                                <rect
                                  x="252"
                                  y="16"
                                  width="158"
                                  height="148"
                                  rx="14"
                                  fill="#2C365C"
                                  opacity="0.26"
                                  pointerEvents="none"
                                />
                              )}
                            </svg>

                            {/* L5 前景树叶层（pointer-events-none 营造 2.5D 景深） */}
                            <img
                              src="/visual-v2/story-cup-pilot/exports/webp/01_SCENE_LAYERS/desktop/L5_foreground_foliage.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 z-20 h-full w-full object-cover opacity-85 select-none"
                            />
                          </>
                        ) : interactiveLeafDef.id === 'toy-share' ? (
                          <>
                            <img
                              src="/visual-v2/storybook-v5/props/story_red_wooden_train_set.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-92 select-none"
                            />
                            <svg
                              data-testid="story-interactive-svg-toy-share"
                              viewBox="0 0 420 220"
                              className="relative z-10 w-full h-full"
                              role="img"
                              aria-label="两个人想玩同一辆小火车水彩木轨道剧场"
                            >
                              {/* 左侧：小熊波波立绘与松果沙漏热区 */}
                              <g
                                transform="translate(14, 30)"
                                onClick={() => handleInspectStoryHotspot('obj_acorn_hourglass')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect x="0" y="0" width="96" height="156" rx="16" fill="transparent" />
                                <circle
                                  cx="42"
                                  cy="44"
                                  r="32"
                                  fill="#FAF7F0"
                                  fillOpacity="0.9"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_acorn_hourglass')
                                      ? '#3B6E4C'
                                      : '#CFA66B'
                                  }
                                  strokeWidth="2.4"
                                />
                                <image
                                  href="/visual-v2/storybook-v3/cast/bobo_bear.webp"
                                  x="12"
                                  y="14"
                                  width="60"
                                  height="60"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                              </g>

                              {/* 中央：红色木火车热区（随行动产生柔和位移反馈，绝不撞上角色） */}
                              <g
                                transform={
                                  effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                                  'COOPERATE_ROLES'
                                    ? 'translate(178, 66)'
                                    : selectedSceneActionId === 'act_grab_first'
                                      ? 'translate(148, 72) rotate(-6 56 44)'
                                      : 'translate(162, 68)'
                                }
                                onClick={() => handleInspectStoryHotspot('obj_red_train')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="108"
                                  height="96"
                                  rx="18"
                                  fill="#FAF7F0"
                                  fillOpacity="0.16"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_red_train')
                                      ? '#3B6E4C'
                                      : '#CFA66B'
                                  }
                                  strokeWidth="2.4"
                                  strokeDasharray="5 3"
                                />
                              </g>

                              {/* 右上：积木车站热区 */}
                              <g
                                transform="translate(278, 22)"
                                onClick={() => handleInspectStoryHotspot('obj_station_blocks')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="124"
                                  height="84"
                                  rx="16"
                                  fill="#FAF7F0"
                                  fillOpacity="0.18"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_station_blocks')
                                      ? '#3B6E4C'
                                      : '#8AAEC3'
                                  }
                                  strokeWidth="2.2"
                                  strokeDasharray="5 3"
                                />
                              </g>

                              {/* 右下：小刺猬绒绒立绘与发车铃旗热区 */}
                              <g
                                transform="translate(316, 108)"
                                onClick={() => handleInspectStoryHotspot('obj_whistle_flag')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect x="-12" y="-6" width="98" height="96" rx="16" fill="transparent" />
                                <circle
                                  cx="42"
                                  cy="42"
                                  r="32"
                                  fill="#EBF2EA"
                                  fillOpacity="0.92"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_whistle_flag')
                                      ? '#3B6E4C'
                                      : '#8EB296'
                                  }
                                  strokeWidth="2.4"
                                />
                                <image
                                  href="/visual-v2/storybook-v4/cast/rongrong_hedgehog.webp"
                                  x="12"
                                  y="12"
                                  width="60"
                                  height="60"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                              </g>
                            </svg>
                          </>
                        ) : interactiveLeafDef.id === 'rain-weather' ? (
                          <>
                            <img
                              src="/visual-v2/scene-stage/scene_story_grove.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 select-none"
                            />
                            <img
                              src="/visual-v2/storybook-v5/props/story_sprouts_and_paper_kite.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-92 select-none"
                            />
                            <svg
                              data-testid="story-interactive-svg-rain-weather"
                              viewBox="0 0 420 220"
                              className="relative z-10 w-full h-full"
                              role="img"
                              aria-label="下雨了对谁好对谁不好荷塘麦苗与木廊纸风筝水彩场景"
                            >
                              {/* 左岸：小青蛙呱呱与荷叶池塘 */}
                              <g
                                transform="translate(18, 86)"
                                onClick={() => handleInspectStoryHotspot('obj_frog_pond')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect x="0" y="0" width="108" height="114" rx="18" fill="transparent" />
                                <circle
                                  cx="48"
                                  cy="52"
                                  r="34"
                                  fill="#EBF2EA"
                                  fillOpacity="0.9"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_frog_pond')
                                      ? '#3B6E4C'
                                      : '#688E70'
                                  }
                                  strokeWidth="2.5"
                                />
                                <image
                                  href="/visual-v2/storybook-v4/cast/guagua_frog.webp"
                                  x="16"
                                  y="20"
                                  width="64"
                                  height="64"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                              </g>

                              {/* 中部：喝饱水的小麦苗水彩热区 */}
                              <g
                                transform="translate(142, 92)"
                                onClick={() => handleInspectStoryHotspot('obj_thirsty_sprouts')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="124"
                                  height="104"
                                  rx="18"
                                  fill="#FAF7F0"
                                  fillOpacity="0.16"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_thirsty_sprouts')
                                      ? '#3B6E4C'
                                      : '#8EB296'
                                  }
                                  strokeWidth="2.2"
                                  strokeDasharray="5 3"
                                />
                              </g>

                              {/* 右上：干爽木屋廊檐热区 */}
                              <g
                                transform="translate(278, 16)"
                                onClick={() => handleInspectStoryHotspot('obj_wooden_porch')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="126"
                                  height="70"
                                  rx="16"
                                  fill="#FAF7F0"
                                  fillOpacity="0.2"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_wooden_porch')
                                      ? '#3B6E4C'
                                      : '#CFA66B'
                                  }
                                  strokeWidth="2.2"
                                  strokeDasharray="5 3"
                                />
                              </g>

                              {/* 右下：小兔提莫与收起的纸风筝 */}
                              <g
                                transform="translate(298, 92)"
                                onClick={() => handleInspectStoryHotspot('obj_rabbit_kite')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect x="-12" y="0" width="114" height="112" rx="18" fill="transparent" />
                                <circle
                                  cx="52"
                                  cy="52"
                                  r="34"
                                  fill="#F8F0DF"
                                  fillOpacity="0.92"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_rabbit_kite')
                                      ? '#3B6E4C'
                                      : '#CFA66B'
                                  }
                                  strokeWidth="2.5"
                                />
                                <image
                                  href="/visual-v2/storybook-v3/cast/timo_rabbit.webp"
                                  x="20"
                                  y="20"
                                  width="64"
                                  height="64"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                              </g>
                            </svg>
                          </>
                        ) : interactiveLeafDef.id === 'rain-play' ? (
                          <>
                            <img
                              src="/visual-v2/storybook-v5/props/story_cozy_blanket_tent_chime.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-95 select-none"
                            />
                            <svg
                              data-testid="story-interactive-svg-rain-play"
                              viewBox="0 0 420 220"
                              className="relative z-10 w-full h-full"
                              role="img"
                              aria-label="下雨天出不了门窗边雨滴风铃与毛毯暖光小帐篷水彩场景"
                            >
                              {/* 左窗雨滴热区 */}
                              <g
                                transform="translate(18, 18)"
                                onClick={() => handleInspectStoryHotspot('obj_window_raindrops')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="126"
                                  height="112"
                                  rx="16"
                                  fill="#EAF1F5"
                                  fillOpacity={rainChimeNoteCount > 0 ? '0.28' : '0.14'}
                                  stroke={
                                    inspectedHotspotIds.includes('obj_window_raindrops')
                                      ? '#3B6E4C'
                                      : '#8AAEC3'
                                  }
                                  strokeWidth="2.4"
                                  strokeDasharray="5 3"
                                />
                              </g>

                              {/* 窗沿贝壳风铃与绘本热区 */}
                              <g
                                transform="translate(152, 20)"
                                onClick={() => handleInspectStoryHotspot('obj_rain_chime_storybook')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="84"
                                  height="96"
                                  rx="16"
                                  fill="#F8F0DF"
                                  fillOpacity="0.18"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_rain_chime_storybook')
                                      ? '#3B6E4C'
                                      : '#CFA66B'
                                  }
                                  strokeWidth="2.2"
                                  strokeDasharray="5 3"
                                />
                              </g>

                              {/* 左下等待的小皮球热区 */}
                              <g
                                transform="translate(34, 138)"
                                onClick={() => handleInspectStoryHotspot('obj_waiting_soccer_ball')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="104"
                                  height="68"
                                  rx="16"
                                  fill="#FAF7F0"
                                  fillOpacity="0.2"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_waiting_soccer_ball')
                                      ? '#3B6E4C'
                                      : '#CBBBA0'
                                  }
                                  strokeWidth="2.2"
                                  strokeDasharray="4 3"
                                />
                              </g>

                              {/* 右侧毛毯小帐篷与可点亮暖灯（保留 rain-play-tent-lamp-bulb） */}
                              <g
                                transform="translate(244, 28)"
                                onClick={() => handleInspectStoryHotspot('obj_cozy_indoor_tent')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="160"
                                  height="172"
                                  rx="20"
                                  fill={
                                    rainPlayTentLit ||
                                    effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                                      'RAIN_TENT_LANTERN_COZY'
                                      ? '#F8E7BF'
                                      : '#FAF7F0'
                                  }
                                  fillOpacity={
                                    rainPlayTentLit ||
                                    effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                                      'RAIN_TENT_LANTERN_COZY'
                                      ? '0.32'
                                      : '0.14'
                                  }
                                  stroke={
                                    inspectedHotspotIds.includes('obj_cozy_indoor_tent')
                                      ? '#3B6E4C'
                                      : '#CFA66B'
                                  }
                                  strokeWidth="2.5"
                                  strokeDasharray="5 3"
                                />
                                <circle
                                  data-testid="rain-play-tent-lamp-bulb"
                                  cx="82"
                                  cy="66"
                                  r={
                                    rainPlayTentLit ||
                                    effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                                      'RAIN_TENT_LANTERN_COZY'
                                      ? '18'
                                      : '9'
                                  }
                                  fill={
                                    rainPlayTentLit ||
                                    effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                                      'RAIN_TENT_LANTERN_COZY'
                                      ? '#F5B841'
                                      : '#CBBBA0'
                                  }
                                  fillOpacity={
                                    rainPlayTentLit ||
                                    effectiveLeafOutcome?.effectiveSceneVisualEffect ===
                                      'RAIN_TENT_LANTERN_COZY'
                                      ? '0.78'
                                      : '0.45'
                                  }
                                />
                              </g>
                            </svg>
                          </>
                        ) : interactiveLeafDef.id === 'not-my-fault' ? (
                          <>
                            <img
                              src="/visual-v2/storybook-v5/props/story_jam_toast_and_cushion.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-90 select-none"
                            />
                            <svg
                              data-testid="story-interactive-svg-not-my-fault"
                              viewBox="0 0 420 220"
                              className="relative z-10 w-full h-full"
                              role="img"
                              aria-label="小熊波波日常小事圈与大人住处决定圈清晰分离水彩场景"
                            >
                              {/* 左侧：小熊波波与日常果酱吐司圈（互不碰撞） */}
                              <g
                                transform="translate(18, 28)"
                                onClick={() => handleInspectStoryHotspot('obj_jam_toast_child_circle')}
                                style={{ cursor: 'pointer' }}
                              >
                                <circle
                                  cx="66"
                                  cy="82"
                                  r="58"
                                  fill="#EBF2EA"
                                  fillOpacity="0.45"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_jam_toast_child_circle')
                                      ? '#3B6E4C'
                                      : '#688E70'
                                  }
                                  strokeWidth="3"
                                />
                                <image
                                  href="/visual-v2/storybook-v3/cast/bobo_bear.webp"
                                  x="28"
                                  y="44"
                                  width="76"
                                  height="76"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                              </g>

                              {/* 中央：柔软安心抱枕与画纸独立热区（预留充足净距） */}
                              <g
                                transform="translate(166, 62)"
                                onClick={() => handleInspectStoryHotspot('obj_warm_plush_hug')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="88"
                                  height="96"
                                  rx="20"
                                  fill="#FAF7F0"
                                  fillOpacity="0.22"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_warm_plush_hug')
                                      ? '#3B6E4C'
                                      : '#CFA66B'
                                  }
                                  strokeWidth="2.4"
                                  strokeDasharray="5 3"
                                />
                              </g>

                              {/* 右侧：大人住处决定圈（清晰独立边界） */}
                              <g
                                transform="translate(272, 28)"
                                onClick={() => handleInspectStoryHotspot('obj_adult_housing_circle')}
                                style={{ cursor: 'pointer' }}
                              >
                                <circle
                                  cx="66"
                                  cy="82"
                                  r="58"
                                  fill="#F8F0DF"
                                  fillOpacity="0.62"
                                  stroke={
                                    boboCircleSorted ||
                                    inspectedHotspotIds.includes('obj_adult_housing_circle')
                                      ? '#C2813B'
                                      : '#CFA66B'
                                  }
                                  strokeWidth="3"
                                />
                                <polygon
                                  points="34,82 54,62 74,82"
                                  fill="#8AAEC3"
                                  stroke="#3A6D8C"
                                  strokeWidth="2"
                                />
                                <rect
                                  x="40"
                                  y="82"
                                  width="28"
                                  height="22"
                                  rx="4"
                                  fill="#FAF7F0"
                                  stroke="#3A6D8C"
                                  strokeWidth="2"
                                />
                                <polygon
                                  points="64,82 84,62 104,82"
                                  fill="#CFA66B"
                                  stroke="#8C6239"
                                  strokeWidth="2"
                                />
                                <rect
                                  x="70"
                                  y="82"
                                  width="28"
                                  height="22"
                                  rx="4"
                                  fill="#FAF7F0"
                                  stroke="#8C6239"
                                  strokeWidth="2"
                                />
                              </g>
                            </svg>
                          </>
                        ) : (
                          <>
                            <img
                              src="/visual-v2/scene-stage/scene_two_homes_bridge.webp"
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-82 select-none"
                            />
                            <svg
                              data-testid="story-interactive-svg-two-homes-rules"
                              data-active-roof={activeRoofSide}
                              viewBox="0 0 420 220"
                              className="relative z-10 w-full h-full"
                              role="img"
                              aria-label="不同屋檐下的规则不一样双岸暖屋与作息小拨盘水彩场景"
                            >
                              {/* 左岸绿屋顶暖屋热区 */}
                              <g
                                transform="translate(18, 34)"
                                onClick={() => handleInspectStoryHotspot('obj_house_a_tidy_story')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="126"
                                  height="128"
                                  rx="18"
                                  fill={activeRoofSide === 'HOUSE_A' ? '#EBF2EA' : '#FAF7F0'}
                                  fillOpacity={activeRoofSide === 'HOUSE_A' ? '0.52' : '0.18'}
                                  stroke={activeRoofSide === 'HOUSE_A' ? '#254A33' : '#8EB296'}
                                  strokeWidth={activeRoofSide === 'HOUSE_A' ? '3.2' : '2'}
                                />
                              </g>

                              {/* 中央双屋檐圆木拨盘 + 小兔提莫立绘（timo_rabbit.webp） */}
                              <g
                                transform="translate(162, 18)"
                                onClick={() => handleInspectStoryHotspot('obj_pocket_routine_dial')}
                                style={{ cursor: 'pointer' }}
                              >
                                <circle
                                  cx="48"
                                  cy="42"
                                  r="32"
                                  fill="#F8F0DF"
                                  fillOpacity="0.94"
                                  stroke="#C2813B"
                                  strokeWidth="3"
                                />
                                <line
                                  x1="48"
                                  y1="42"
                                  x2={activeRoofSide === 'HOUSE_A' ? '22' : '74'}
                                  y2="28"
                                  stroke="#5A3F1B"
                                  strokeWidth="3.5"
                                  strokeLinecap="round"
                                />
                                <circle cx="48" cy="42" r="5" fill="#C2813B" />
                                <circle
                                  cx="48"
                                  cy="118"
                                  r="34"
                                  fill="#FAF7F0"
                                  fillOpacity="0.92"
                                  stroke="#CFA66B"
                                  strokeWidth="2.4"
                                />
                                <image
                                  href="/visual-v2/storybook-v3/cast/timo_rabbit.webp"
                                  x="18"
                                  y="88"
                                  width="60"
                                  height="60"
                                  preserveAspectRatio="xMidYMid meet"
                                />
                              </g>

                              {/* 右岸暖橙屋顶暖屋热区 */}
                              <g
                                transform="translate(276, 34)"
                                onClick={() => handleInspectStoryHotspot('obj_house_b_blocks_milk')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="126"
                                  height="128"
                                  rx="18"
                                  fill={activeRoofSide === 'HOUSE_B' ? '#F8F0DF' : '#FAF7F0'}
                                  fillOpacity={activeRoofSide === 'HOUSE_B' ? '0.52' : '0.18'}
                                  stroke={activeRoofSide === 'HOUSE_B' ? '#7A5423' : '#CFA66B'}
                                  strokeWidth={activeRoofSide === 'HOUSE_B' ? '3.2' : '2'}
                                />
                              </g>

                              {/* 底部共同安全护栏光带热区（文字迁至下方响应式 HTML 护栏条） */}
                              <g
                                transform="translate(18, 174)"
                                onClick={() => handleInspectStoryHotspot('obj_shared_safety_fence')}
                                style={{ cursor: 'pointer' }}
                              >
                                <rect
                                  x="0"
                                  y="0"
                                  width="384"
                                  height="34"
                                  rx="14"
                                  fill="#EAF1F5"
                                  fillOpacity="0.46"
                                  stroke={
                                    inspectedHotspotIds.includes('obj_shared_safety_fence')
                                      ? '#3B6E4C'
                                      : '#8AAEC3'
                                  }
                                  strokeWidth="2.4"
                                  strokeDasharray="6 3"
                                />
                              </g>
                            </svg>
                          </>
                        )}
                      </div>

                      {/* 外部原生 HTML 角色与道具绘本纸签栏（按故事叶定制，彻底根除 SVG 压字与越界） */}
                      {interactiveLeafDef.id === 'cup-size' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs font-bold min-w-0">
                          <div className="rounded-xl bg-[#FAF7F0] border border-[#C6A982]/75 px-3 py-1.5 text-[#5A3F1B]">
                            🐿️ 小松鼠跳跳：拿小积木比，水杯像小高塔
                          </div>
                          <div className="rounded-xl bg-[#F5EFE4] border border-[#C6A982]/75 px-3 py-1.5 text-[#3D2C1E]">
                            📏 树枝小尺子：量一量水杯一直是 2 格高
                          </div>
                          <div className="rounded-xl bg-[#FAF7F0] border border-[#8AAEC3]/80 px-3 py-1.5 text-[#234358]">
                            🐘 小象噗噗：拿大水桶比，水杯显得小小巧巧
                          </div>
                        </div>
                      )}

                      {interactiveLeafDef.id === 'toy-share' && (
                        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl bg-[#F5EFE4] border border-[#C6A982]/70 px-3 py-2 text-xs font-bold text-[#3D2C1E] min-w-0">
                          <span className="rounded-full bg-[#FAF7F0] border border-[#CFA66B] px-2.5 py-0.5 text-[#5A3F1B]">
                            🐻 小熊波波：想推红色火车头跑长轨
                          </span>
                          <span className="rounded-full bg-[#FAF7F0] border border-[#CFA66B] px-2.5 py-0.5 text-[#5A3F1B]">
                            ⏳ 松果沙漏 · 🚂 红木火车 · 🏠 积木车站与铃旗
                          </span>
                          <span className="rounded-full bg-[#EBF2EA] border border-[#8EB296] px-2.5 py-0.5 text-[#254A33]">
                            🦔 小刺猬绒绒：搭好车站等火车进站
                          </span>
                        </div>
                      )}

                      {interactiveLeafDef.id === 'rain-weather' && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs font-bold min-w-0 leading-snug">
                          <div className="rounded-xl bg-[#EBF2EA] border border-[#8EB296] px-2.5 py-2 text-[#254A33]">
                            <span className="block sm:inline">🐸 呱呱</span>
                            <span className="hidden sm:inline"> · </span>
                            <span className="block sm:inline">荷叶池塘</span>
                          </div>
                          <div className="rounded-xl bg-[#EBF2EA] border border-[#8EB296] px-2.5 py-2 text-[#254A33] flex items-center">
                            <span>🌱 喝饱水的小麦苗</span>
                          </div>
                          <div className="rounded-xl bg-[#F8F0DF] border border-[#CFA66B] px-2.5 py-2 text-[#5A3F1B] flex items-center">
                            <span>🏡 干爽木屋廊檐</span>
                          </div>
                          <div className="rounded-xl bg-[#F6ECE8] border border-[#C98E80] px-2.5 py-2 text-[#6D342B]">
                            <span className="block sm:inline">🐰 提莫</span>
                            <span className="hidden sm:inline"> · </span>
                            <span className="block sm:inline">收起的纸风筝</span>
                          </div>
                        </div>
                      )}

                      {interactiveLeafDef.id === 'rain-play' && (
                        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl bg-[#F5EFE4] border border-[#C6A982]/70 px-3 py-2 text-xs font-bold text-[#3D2C1E] min-w-0">
                          <span className="rounded-full bg-[#EAF1F5] border border-[#8AAEC3] px-2.5 py-0.5 text-[#234358]">
                            💧 窗玻璃雨滴{rainChimeNoteCount > 0 ? ` · ♪ 叮咚 ×${rainChimeNoteCount}` : ''}
                          </span>
                          <span className="rounded-full bg-[#FAF7F0] border border-[#CFA66B] px-2.5 py-0.5 text-[#5A3F1B]">
                            🎐 贝壳风铃与绘本 · ⚽ 休息的小皮球
                          </span>
                          <span className="rounded-full bg-[#F8F0DF] border border-[#CFA66B] px-2.5 py-0.5 text-[#5A3F1B]">
                            ⛺ {rainPlayTentLit ? '毛毯小帐篷暖灯亮起' : '暖光毛毯小帐篷'}
                          </span>
                        </div>
                      )}

                      {interactiveLeafDef.id === 'not-my-fault' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs font-bold min-w-0">
                          <div className="rounded-xl bg-[#EBF2EA] border border-[#8EB296] px-3 py-2 text-[#254A33]">
                            🐻 小熊日常圈：打翻果酱擦干净就好
                          </div>
                          <div className="rounded-xl bg-[#FAF7F0] border border-[#CFA66B] px-3 py-2 text-[#5A3F1B]">
                            🧸 安心软抱枕与画纸：可以先抱抱休息
                          </div>
                          <div className="rounded-xl bg-[#F8F0DF] border border-[#C2813B] px-3 py-2 text-[#5A3F1B]">
                            🏡 大人决定圈：工作与住处安排由大人负责，不是我的错
                          </div>
                        </div>
                      )}

                      {interactiveLeafDef.id === 'two-homes-rules' && (
                        <div className="space-y-1.5 min-w-0">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-bold">
                            <div
                              className={`rounded-xl border px-3 py-2 ${
                                activeRoofSide === 'HOUSE_A'
                                  ? 'bg-[#EBF2EA] border-[#254A33] text-[#254A33]'
                                  : 'bg-[#FAF7F0] border-[#8EB296] text-[#3D2C1E]'
                              }`}
                            >
                              🏡 绿屋顶日常作息：收好玩具 · 8:30 读绘本
                            </div>
                            <div
                              className={`rounded-xl border px-3 py-2 ${
                                activeRoofSide === 'HOUSE_B'
                                  ? 'bg-[#F8F0DF] border-[#7A5423] text-[#5A3F1B]'
                                  : 'bg-[#FAF7F0] border-[#CFA66B] text-[#3D2C1E]'
                              }`}
                            >
                              🏠 暖橙屋顶日常作息：保留积木作品 · 9:00 喝温奶
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#EAF1F5] border border-[#8AAEC3] px-3 py-2 text-xs font-extrabold text-[#234358]">
                            🛡️ 两边一致的安全护栏：身体保护与安全底线永远一致，日常习惯不用小孩判谁对谁错
                          </div>
                        </div>
                      )}

                                      {cupDragRecoveryNote && (
                  <div
                    data-testid="cup-drag-recovery-hint"
                    className="p-2 rounded-xl bg-[var(--qy-twilight-bg)] border border-[var(--qy-twilight-border)] text-xs text-[var(--qy-twilight-ink)] font-bold text-center"
                  >
                    {cupDragRecoveryNote}
                  </div>
                )}

                {/* 场景物件观察条：不遮挡童话插画本体，390px 双列 / 桌面四列清晰触控 */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
                  {interactiveLeafDef.hotspots.map((hotspot) => {
                    const isInspected = inspectedHotspotIds.includes(hotspot.id);
                    const isCurrent = activeHotspotId === hotspot.id;
                    return (
                      <button
                        key={hotspot.id}
                        type="button"
                        data-testid={`story-hotspot-${hotspot.id}`}
                        onClick={() => handleInspectStoryHotspot(hotspot.id)}
                        className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-2.5 py-2 rounded-2xl text-xs font-black cursor-pointer flex items-center justify-center gap-1 border-2 ${
                          isCurrent
                            ? 'bg-[var(--qy-ochre-bg)] text-[#2A2622] border-[#C2813B]'
                            : isInspected
                              ? 'bg-[var(--qy-moss-ink)] text-[#FAF7F0] border-[var(--qy-moss-border)]'
                              : 'bg-[var(--qy-paper-cream-0)] text-[#2A2622] border-[var(--qy-ochre-border)] hover:bg-[var(--qy-ochre-bg)]'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{hotspot.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Showcase A Direct Prop Manipulation Bar for cup-size (Fallback alongside direct SVG drag) */}
                {interactiveLeafDef.id === 'cup-size' && (
                  <div
                    data-testid="cup-prop-manipulation-bar"
                    className="grid grid-cols-3 gap-2 pt-1"
                  >
                    <button
                      type="button"
                      data-testid="move-cup-to-block"
                      onClick={() => handleMoveCupToPosition('NEXT_TO_BLOCK')}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer flex items-center justify-center gap-1 ${
                        cupPosition === 'NEXT_TO_BLOCK'
                          ? 'bg-[var(--qy-moss-ink)] text-[#FAF7F0] border-[var(--qy-moss-border)]'
                          : 'bg-[var(--qy-ochre-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[#2A2622] border-[var(--qy-ochre-border)]'
                      }`}
                    >
                      <span>👈 移到小积木旁</span>
                    </button>
                    <button
                      type="button"
                      data-testid="move-cup-to-center"
                      onClick={() => handleMoveCupToPosition('CENTER_TABLE')}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer flex items-center justify-center gap-1 ${
                        cupPosition === 'CENTER_TABLE'
                          ? 'bg-[var(--qy-twilight-ink)] text-[#FAF7F0] border-[var(--qy-twilight-border)]'
                          : 'bg-[var(--qy-paper-cream-1)] hover:bg-[var(--qy-paper-cream-2)] text-[#463E35] border-[var(--qy-pebble-border)]'
                      }`}
                    >
                      <span>🎯 放回木桌中间</span>
                    </button>
                    <button
                      type="button"
                      data-testid="move-cup-to-bucket"
                      onClick={() => handleMoveCupToPosition('NEXT_TO_BUCKET')}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer flex items-center justify-center gap-1 ${
                        cupPosition === 'NEXT_TO_BUCKET'
                          ? 'bg-[var(--qy-moss-ink)] text-[#FAF7F0] border-[var(--qy-moss-border)]'
                          : 'bg-[var(--qy-ochre-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[#2A2622] border-[var(--qy-ochre-border)]'
                      }`}
                    >
                       <span>移到大水桶旁 👉</span>
                    </button>
                  </div>
                )}

                {interactiveLeafDef.id === 'rain-play' ? (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="rain-play-chime-btn"
                      onClick={() => handleInspectStoryHotspot('obj_window_raindrops')}
                      className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 py-2 rounded-2xl text-xs font-black border-2 bg-[var(--qy-twilight-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)] cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <span>💧 轻拨窗边雨滴风铃</span>
                    </button>
                    <button
                      type="button"
                      data-testid="rain-play-tent-lamp-btn"
                      onClick={() => handleInspectStoryHotspot('obj_cozy_indoor_tent')}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                        rainPlayTentLit
                          ? 'bg-[var(--qy-ochre-ink)] text-[#FAF7F0] border-[#8C6239]'
                          : 'bg-[var(--qy-ochre-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[#2A2622] border-[var(--qy-ochre-border)]'
                      }`}
                    >
                      <span>{rainPlayTentLit ? '⛺ 帐篷暖灯已点亮' : '⛺ 点亮毛毯帐篷暖灯'}</span>
                    </button>
                  </div>
                ) : null}

                {interactiveLeafDef.id === 'not-my-fault' ? (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="not-my-fault-child-circle-btn"
                      onClick={() => handleInspectStoryHotspot('obj_jam_toast_child_circle')}
                      className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 py-2 rounded-2xl text-xs font-black border-2 bg-[var(--qy-moss-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)] cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <span>🍞 擦干净果酱（日常小事圈）</span>
                    </button>
                    <button
                      type="button"
                      data-testid="not-my-fault-adult-circle-btn"
                      onClick={() => handleInspectStoryHotspot('obj_adult_housing_circle')}
                      className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                        boboCircleSorted
                          ? 'bg-[var(--qy-ochre-ink)] text-[#FAF7F0] border-[#8C6239]'
                          : 'bg-[var(--qy-ochre-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[#2A2622] border-[var(--qy-ochre-border)]'
                      }`}
                    >
                      <span>{boboCircleSorted ? '🛡️ 已放回大人决定圈' : '🫧 把大人决定放回大人圈'}</span>
                    </button>
                  </div>
                ) : null}

                {interactiveLeafDef.id === 'two-homes-rules' ? (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="two-homes-dial-house-a"
                      onClick={() => handleInspectStoryHotspot('obj_house_a_tidy_story')}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                        activeRoofSide === 'HOUSE_A'
                          ? 'bg-[var(--qy-moss-ink)] text-[#FAF7F0] border-[var(--qy-moss-border)]'
                          : 'bg-[var(--qy-paper-cream-1)] text-[#2A2622] border-[var(--qy-pebble-border)]'
                      }`}
                    >
                      <span>🏡 拨到绿屋顶作息</span>
                    </button>
                    <button
                      type="button"
                      data-testid="two-homes-dial-house-b"
                      onClick={() => handleInspectStoryHotspot('obj_house_b_blocks_milk')}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                        activeRoofSide === 'HOUSE_B'
                          ? 'bg-[var(--qy-ochre-ink)] text-[#FAF7F0] border-[var(--qy-ochre-border)]'
                          : 'bg-[var(--qy-paper-cream-1)] text-[#2A2622] border-[var(--qy-pebble-border)]'
                      }`}
                    >
                      <span>🏠 拨到暖橙屋顶作息</span>
                    </button>
                  </div>
                ) : null}

                {activeHotspotId ? (
                  (() => {
                    const h = interactiveLeafDef.hotspots.find((item) => item.id === activeHotspotId);
                    if (!h) return null;
                    return (
                      <div
                        data-testid="story-hotspot-observation-card"
                        className="p-2.5 rounded-2xl bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] space-y-1 animate-in fade-in"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-black text-[var(--qy-ochre-ink)]">
                            你观察了：{h.label}
                          </span>
                          <span className="text-xs font-bold text-[var(--qy-moss-ink)] bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] px-2 py-0.5 rounded-full">
                            {h.speakerName}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#2A2622] font-medium">{h.inspectObservation}</p>
                        <p className="text-xs sm:text-sm text-[var(--qy-ochre-ink)] font-bold">{h.inspectCharacterLine}</p>
                      </div>
                    );
                  })()
                ) : (
                  <div className="p-2.5 rounded-2xl bg-[var(--qy-paper-cream-1)] border border-[var(--qy-pebble-border)] text-xs text-[#463E35] text-center font-bold">
                    {interactiveLeafDef.id === 'cup-size'
                      ? '👆 按住画面里的蓝水杯直接拖到小积木或大水桶旁（也可点按钮），亲自比一比！'
                      : '👆 先点点上方画面里的物件，看看每个角色遇到了什么情况吧！'}
                  </div>
                )}
                    </div>
                  </StorybookStageShell>
                );
              })()}

              <div className="qy-glass-wood qy-3d-book-stack p-3 sm:p-4 rounded-3xl border border-[var(--qy-ochre-border)] shadow-sm space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm sm:text-base font-black text-[#2A2622]">
                    试试你的做法（会直接改变场景）
                  </h4>
                  {revisionCount > 0 && (
                    <span
                      data-testid="story-revised-badge"
                      className="text-xs font-extrabold bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] px-2.5 py-0.5 rounded-full border border-[var(--qy-moss-border)]"
                    >
                      已根据后果调整做法 ({revisionCount})
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {interactiveLeafDef.actions.map((action) => {
                    const isSelected = selectedSceneActionId === action.id;
                    return (
                      <button
                        key={action.id}
                        type="button"
                        data-testid={`story-action-${action.id}`}
                        onClick={() => handleSelectStoryAction(action.id)}
                        className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] p-2.5 sm:p-3 rounded-2xl border-2 text-left cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] ring-2 ring-[var(--qy-moss-border)]/45'
                            : 'bg-[var(--qy-paper-cream-1)] hover:bg-[var(--qy-ochre-bg)] border-[var(--qy-pebble-border)] text-[#2A2622]'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <span className="inline-block text-xs font-extrabold text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] px-2 py-0.5 rounded-full mr-1.5">
                            {action.shortTag}
                          </span>
                          <span className="text-xs sm:text-sm font-bold">{action.label}</span>
                        </div>
                        <ArrowRight className="w-4 h-4 shrink-0 text-[#5B5248]" />
                      </button>
                    );
                  })}
                </div>

                {selectedSceneActionId &&
                  effectiveLeafOutcome &&
                  (() => {
                    const selectedAction = interactiveLeafDef.actions.find(
                      (a) => a.id === selectedSceneActionId
                    );
                    if (!selectedAction) return null;
                    const isLeafCompleted = effectiveLeafOutcome.isGoalCompleted;
                    const missingLabels = effectiveLeafOutcome.missingHotspotIds
                      .map(
                        (id) =>
                          interactiveLeafDef.hotspots.find((h) => h.id === id)?.label || id
                      )
                      .join('、');

                    return (
                      <div
                        data-testid="story-action-outcome-panel"
                        data-has-required-evidence={
                          effectiveLeafOutcome.hasAllRequiredEvidence ? 'true' : 'false'
                        }
                        className="mt-2.5 p-3 rounded-2xl bg-[var(--qy-ochre-bg)] border-2 border-[var(--qy-ochre-border)] space-y-2.5 animate-in fade-in"
                      >
                        <div className="text-xs sm:text-sm font-black text-[#2A2622]">
                          画面变化：{effectiveLeafOutcome.effectiveConsequenceSummary}
                        </div>

                        <div
                          data-testid="story-character-reactions"
                          className="grid sm:grid-cols-2 gap-2"
                        >
                          {effectiveLeafOutcome.effectiveCharacterResponses.map((resp, idx) => (
                            <div
                              key={idx}
                              className={`p-2.5 rounded-xl border text-xs sm:text-sm ${
                                resp.mood === 'UPSET'
                                  ? 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)]'
                                  : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] text-[#2A2622]'
                              }`}
                            >
                              <div className="font-black text-[var(--qy-moss-ink)] mb-0.5">
                                {resp.speaker}：
                              </div>
                              <div className="font-medium leading-snug">“{resp.line}”</div>
                            </div>
                          ))}
                        </div>

                        {selectedAction.encouragesRevision && (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
                            <span className="text-xs font-bold text-[var(--qy-hibiscus-ink)]">
                              {selectedAction.revisionPrompt}
                            </span>
                            <button
                              type="button"
                              data-testid="story-revise-action-btn"
                              onClick={handleReturnToSceneObserve}
                              className="min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl bg-[var(--qy-ochre-ink)] hover:bg-[#493215] text-[#FAF7F0] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                            >
                              <RefreshCw className="w-4 h-4" />
                              <span>回到场景换个办法试试</span>
                            </button>
                          </div>
                        )}

                        {!selectedAction.encouragesRevision && !isLeafCompleted && (
                          <div
                            data-testid="story-missing-evidence-prompt"
                            className="p-2.5 rounded-xl bg-[var(--qy-twilight-bg)] border border-[var(--qy-twilight-border)] text-xs text-[var(--qy-twilight-ink)] font-bold"
                          >
                            再去上方画面亲自观察或拖动水杯对比「{missingLabels}」，就能完整验证这个办法并点亮小岛果子啦！
                          </div>
                        )}

                        {isLeafCompleted && (
                          <div
                            data-testid="story-island-linkage-banner"
                            className="p-3 rounded-2xl bg-[var(--qy-moss-bg)] border-2 border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2"
                          >
                            <span>🌱 {selectedAction.islandLinkNote}</span>
                            <button
                              type="button"
                              data-testid="story-complete-return-island-btn"
                              onClick={handleCloseStoryGrove}
                              className="min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl bg-[var(--qy-moss-ink)] hover:bg-[#1C3826] text-[#FAF7F0] font-black text-xs cursor-pointer shrink-0"
                            >
                              回小岛看变化
                            </button>
                          </div>
                        )}

                        {/* Collapsible Parent Co-Read Explanation */}
                        <div className="pt-1 border-t border-[var(--qy-ochre-border)]/70">
                          <button
                            type="button"
                            data-testid="parent-co-read-drawer-toggle"
                            onClick={() => setShowParentCoReadDrawer((v) => !v)}
                            className="min-h-[56px] min-w-[56px] px-2 text-xs font-bold text-[var(--qy-ochre-ink)] hover:opacity-80 cursor-pointer flex items-center gap-1"
                          >
                            <span>
                              {showParentCoReadDrawer
                                ? '收起家长共读小贴士 ▲'
                                : '展开家长共读小贴士 ▼'}
                            </span>
                          </button>
                          {showParentCoReadDrawer && (
                            <div
                              data-testid="parent-co-read-drawer-content"
                              className="mt-1.5 max-h-[45dvh] overflow-y-auto overscroll-contain p-2.5 rounded-xl bg-[var(--qy-paper-cream-0)] border border-[var(--qy-ochre-border)] text-xs text-[#463E35] font-medium"
                            >
                              思考小发现：{selectedAction.cognitiveTakeaway}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
              </div>
            </div>
          )}

        {/* ================= STAGE C: 跨游戏认知迁移综合童话挑战 (leaf-camp-transfer) ================= */}
        {stage === 'transferChallenge' && isCurrentLeafApproved && (
          <div className="space-y-3" data-testid="story-grove-transfer-challenge-view">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                data-testid="camp-transfer-clue-counter"
                className="text-xs bg-[#ECEFF6] text-[#2C365C] px-3 py-1 rounded-full font-extrabold border border-[#96A1C7]"
              >
                已观察 {campInspectedIds.length}/
                {STORY_GROVE_CAMP_TRANSFER_CHALLENGE.hotspots.length}
              </span>
              {hasCompletedCampTransfer ? (
                <span
                  data-testid="camp-historical-lantern-badge"
                  className="text-xs bg-[#F8F0DF] text-[#5A3F1B] px-3 py-1 rounded-full font-extrabold border border-[#CFA66B]"
                >
                  🏮 小岛历史暖灯常亮中
                </span>
              ) : (
                savedMetricsSnapshot.historicalCompletedCampGoals.length > 0 && (
                  <span
                    data-testid="camp-historical-partial-badge"
                    className="text-xs bg-[#EAF1F5] text-[#234358] px-3 py-1 rounded-full font-extrabold border border-[#8AAEC3]"
                  >
                    ✨ 历史累计探索 {savedMetricsSnapshot.historicalCompletedCampGoals.length}/3 项
                  </span>
                )
              )}
            </div>

            <StorybookStageShell
              backdropUrl="/visual-v2/scene-stage/scene_story_grove.webp"
              testId="storybook-stage-shell-camp-transfer"
              enable3dParallax={false}
              dioramaDepth="deep"
              showSpecular={true}
              topBar={
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <h3 className="text-[16px] sm:text-lg font-black text-[#2A2622] leading-snug min-w-0 flex-1">
                      {STORY_GROVE_CAMP_TRANSFER_CHALLENGE.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        handleSpeak(
                          STORY_GROVE_CAMP_TRANSFER_CHALLENGE.openingNarrative,
                          'camp_transfer'
                        )
                      }
                      className="w-14 h-14 min-w-[56px] min-h-[56px] p-2 rounded-2xl bg-[#ECEFF6] hover:bg-[#DDE3F0] border border-[#96A1C7]/70 text-[#2C365C] flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="朗读露营夜情境"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-[#2C365C] font-bold leading-snug">
                    {STORY_GROVE_CAMP_TRANSFER_CHALLENGE.subtitle}
                  </p>
                </div>
              }
              companion={
                <CompanionStagePresence
                  sceneKey="camp-transfer"
                  mood={
                    currentCampGoalProgress.isCurrentActionConflict
                      ? 'comforting'
                      : currentCampGoalProgress.isAllGoalsCompleted
                        ? 'cheering'
                        : campInspectedIds.length > 0
                          ? 'thinking'
                          : 'listening'
                  }
                  compact={true}
                  bubbleText={
                    currentCampGoalProgress.isAllGoalsCompleted &&
                    !currentCampGoalProgress.isCurrentActionConflict
                      ? '今晚的三件小事都被你稳稳照顾到了，树屋帐篷里暖洋洋的！'
                      : currentCampGoalProgress.isCurrentActionConflict
                        ? '别着急，深呼吸一下，我们可以重新转动手电筒照清楚再换个办法。'
                        : '先滑动手电筒光束照一照四周的动静与身边的伙伴，想按什么顺序试都由你决定。'
                  }
                  onReplaySpeech={() =>
                    handleSpeak(
                      STORY_GROVE_CAMP_TRANSFER_CHALLENGE.openingNarrative,
                      'camp_transfer'
                    )
                  }
                  replayAriaLabel={`听${activeCompanion.name}朗读露营夜开场`}
                />
              }
            >
              <div className="space-y-2.5 min-w-0">

              {/* Sprint 4 FIX-01: 3 Observable Sub-Goal Progress Badges */}
              <div
                data-testid="camp-multi-goal-progress-bar"
                className="grid grid-cols-3 gap-1.5"
              >
                {STORY_GROVE_CAMP_TRANSFER_CHALLENGE.goals.map((goal) => {
                  const isMetNow = currentCampGoalProgress.completedGoals.includes(goal.id);
                  const isMetHistorically =
                    savedMetricsSnapshot.historicalCompletedCampGoals.includes(goal.id);
                  return (
                    <div
                      key={goal.id}
                      data-testid={`camp-goal-badge-${goal.id}`}
                      data-completed={isMetNow ? 'true' : 'false'}
                      data-historical-completed={isMetHistorically ? 'true' : 'false'}
                      className={`px-2 py-1.5 rounded-xl border text-xs font-black flex items-center justify-between gap-1 ${
                        isMetNow
                          ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                          : isMetHistorically
                            ? 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]'
                            : 'bg-[var(--qy-paper-cream-1)] border-[var(--qy-pebble-border)] text-[#5B5248]'
                      }`}
                    >
                      <span className="truncate">{goal.title}</span>
                      <span>{isMetNow ? '✓' : isMetHistorically ? '★' : '○'}</span>
                    </div>
                  );
                })}
              </div>

              {/* Treehouse Camp Night Interactive SVG with Direct Touch/Drag Flashlight Beam Steering */}
              <div
                data-testid="camp-transfer-svg-scene"
                data-camp-outcome={effectiveCampOutcome.effectiveVisualOutcomeState}
                data-beam-target={campBeamTarget}
                data-beam-steering={isSteeringBeam ? 'true' : 'false'}
                className="relative rounded-2xl overflow-hidden border-2 border-[#96A1C7] bg-linear-to-b from-[#172133] via-[#212A48] to-[#3B2A1E] h-56 sm:h-64 select-none touch-none"
              >
                <svg
                  ref={svgCampRef}
                  data-testid="camp-interactive-svg-canvas"
                  viewBox="0 0 420 220"
                  className="w-full h-full touch-none"
                  role="img"
                  aria-label="树屋露营夜的神秘影子与唯一手电筒场景（可直接在画面上滑动光束照射）"
                  onPointerDown={handleCampScenePointerDown}
                  onPointerMove={handleCampScenePointerMove}
                  onPointerUp={handleCampScenePointerUpOrCancel}
                  onPointerCancel={handleCampScenePointerUpOrCancel}
                  style={{ cursor: isSteeringBeam ? 'grabbing' : 'crosshair' }}
                >
                  <defs>
                    <radialGradient id="qy-camp-moon-glow" cx="85%" cy="18%" r="45%">
                      <stop offset="0%" stopColor="#F8E7BF" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* 水彩露营夜光影底图（未照亮前保持月夜暗调，照亮后清晰显影，零文字防剧透） */}
                  <image
                    href="/visual-v2/storybook-v5/props/story_camp_flashlight_pinecone.webp"
                    x="0"
                    y="0"
                    width="420"
                    height="220"
                    preserveAspectRatio="xMidYMid slice"
                    opacity={
                      campBeamTarget === 'OUTSIDE_BRANCH' ||
                      campIlluminatedTargets.includes('OUTSIDE_BRANCH') ||
                      campInspectedIds.includes('camp_obj_pinecone_branch')
                        ? '0.78'
                        : '0.28'
                    }
                    pointerEvents="none"
                  />
                  <rect x="0" y="0" width="420" height="220" fill="url(#qy-camp-moon-glow)" pointerEvents="none" />
                  <path d="M 358 14 A 16 16 0 1 0 374 36 A 12 12 0 1 1 358 14 Z" fill="#FDE68A" opacity="0.88" />
                  <circle cx="48" cy="28" r="2.2" fill="#FDE68A" />
                  <circle cx="94" cy="18" r="1.4" fill="#FAF7F0" opacity="0.7" />
                  <circle cx="145" cy="22" r="2.5" fill="#FDE68A" />
                  <circle cx="294" cy="20" r="1.8" fill="#FAF7F0" opacity="0.75" />
                  <circle cx="332" cy="40" r="1.5" fill="#FDE68A" opacity="0.8" />
                  <path d="M 0 184 Q 70 158 135 178 Q 210 150 285 176 Q 355 156 420 180 L 420 220 L 0 220 Z" fill="#172133" opacity="0.65" />

                  {/* Outside Window Area */}
                  <rect
                    data-testid="camp-region-OUTSIDE_BRANCH"
                    x="150"
                    y="24"
                    width="120"
                    height="78"
                    rx="10"
                    fill={
                      campBeamTarget === 'OUTSIDE_BRANCH' ||
                      campIlluminatedTargets.includes('OUTSIDE_BRANCH')
                        ? '#FEF3C7'
                        : '#1E293B'
                    }
                    stroke={campBeamTarget === 'OUTSIDE_BRANCH' ? '#F59E0B' : '#64748B'}
                    strokeWidth={campBeamTarget === 'OUTSIDE_BRANCH' ? '3.5' : '3'}
                  />
                  <path
                    d="M162 52 Q210 42 254 64"
                    fill="none"
                    stroke="#78350F"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                  {/* Pinecones only brightly visible when genuinely illuminated or inspected */}
                  <ellipse
                    cx="204"
                    cy="60"
                    rx="8"
                    ry="12"
                    fill={
                      campInspectedIds.includes('camp_obj_pinecone_branch') ||
                      campBeamTarget === 'OUTSIDE_BRANCH' ||
                      campIlluminatedTargets.includes('OUTSIDE_BRANCH')
                        ? '#D97706'
                        : '#0F172A'
                    }
                  />
                  <ellipse
                    cx="226"
                    cy="64"
                    rx="9"
                    ry="13"
                    fill={
                      campInspectedIds.includes('camp_obj_pinecone_branch') ||
                      campBeamTarget === 'OUTSIDE_BRANCH' ||
                      campIlluminatedTargets.includes('OUTSIDE_BRANCH')
                        ? '#F59E0B'
                        : '#0F172A'
                    }
                  />

                  {/* Left Tent Curtain Shadow (Only brightens when illuminated or when evidence is verified) */}
                  <polygon
                    data-testid="camp-region-SHADOW_CURTAIN"
                    points="46,44 132,34 136,118 42,118"
                    fill={
                      campBeamTarget === 'SHADOW_CURTAIN' ||
                      campIlluminatedTargets.includes('SHADOW_CURTAIN') ||
                      (campCurrentActionId === 'camp_act_shine_light_check_branch' &&
                        effectiveCampOutcome.hasRequiredActionEvidence)
                        ? '#FEF3C7'
                        : '#334155'
                    }
                    stroke={campBeamTarget === 'SHADOW_CURTAIN' ? '#F59E0B' : 'none'}
                    strokeWidth={campBeamTarget === 'SHADOW_CURTAIN' ? '2.5' : '0'}
                    opacity="0.88"
                  />
                  <path
                    d="M78 62 L92 48 L104 66 L114 52 L116 96 L74 96 Z"
                    fill={
                      (campCurrentActionId === 'camp_act_shine_light_check_branch' &&
                        effectiveCampOutcome.hasRequiredActionEvidence) ||
                      (campBeamTarget === 'SHADOW_CURTAIN' &&
                        campInspectedIds.includes('camp_obj_pinecone_branch'))
                        ? '#D97706'
                        : '#0F172A'
                    }
                  />

                  {/* Interactive Flashlight Beam Cone (Tracks continuous pointer drag or target region) */}
                  {campBeamTarget !== 'OFF' && (
                    <g>
                      <polygon
                        data-testid="camp-svg-light-beam"
                        data-beam-direction={campBeamTarget}
                        points={
                          beamSvgPoint
                            ? `202,152 ${Math.round(beamSvgPoint.x - 42)},${Math.round(beamSvgPoint.y)} ${Math.round(beamSvgPoint.x + 42)},${Math.round(beamSvgPoint.y)}`
                            : campBeamTarget === 'SHADOW_CURTAIN'
                              ? '202,152 44,40 134,40'
                              : campBeamTarget === 'TENT_INSIDE'
                                ? '202,152 286,98 370,152'
                                : campBeamTarget === 'LANTERN_DIFFUSER'
                                  ? '202,152 150,120 266,120'
                                  : '202,152 148,24 272,24'
                        }
                        fill="#FDE68A"
                        opacity="0.45"
                      />
                      {beamSvgPoint && (
                        <circle
                          data-testid="camp-beam-spotlight-circle"
                          cx={Math.round(beamSvgPoint.x)}
                          cy={Math.round(beamSvgPoint.y)}
                          r="32"
                          fill="#FEF08A"
                          fillOpacity="0.28"
                          stroke="#FDE047"
                          strokeWidth="2"
                          strokeDasharray="4 2"
                        />
                      )}
                    </g>
                  )}

                  {/* Center Flashlight & Diffuser (Draggable / Interactive Handle) */}
                  <g
                    data-testid="camp-draggable-flashlight"
                    transform="translate(182, 146)"
                    style={{ cursor: 'grab' }}
                  >
                    <rect
                      x="-8"
                      y="-4"
                      width="84"
                      height="36"
                      rx="10"
                      fill="transparent"
                    />
                    <rect
                      x="0"
                      y="6"
                      width="42"
                      height="16"
                      rx="6"
                      fill="#F59E0B"
                      stroke="#FEF3C7"
                      strokeWidth="2"
                    />
                    <circle
                      data-testid="camp-region-LANTERN_DIFFUSER"
                      cx="52"
                      cy="14"
                      r={campBeamTarget === 'LANTERN_DIFFUSER' ? '15' : '11'}
                      fill="#FDE68A"
                      stroke={campBeamTarget === 'LANTERN_DIFFUSER' ? '#10B981' : 'none'}
                      strokeWidth="2.5"
                      opacity="0.92"
                    />
                  </g>

                  {/* Right Peer Hedgehog Diandian (真实水彩立绘替换原灰圆黑点) */}
                  <g
                    data-testid="camp-region-TENT_INSIDE"
                    transform="translate(298, 98)"
                  >
                    <circle
                      cx="38"
                      cy="40"
                      r="32"
                      fill={campBeamTarget === 'TENT_INSIDE' ? '#F8F0DF' : '#2C365C'}
                      fillOpacity={campBeamTarget === 'TENT_INSIDE' ? '0.94' : '0.68'}
                      stroke={campBeamTarget === 'TENT_INSIDE' ? '#F5B841' : '#96A1C7'}
                      strokeWidth="2.5"
                    />
                    <image
                      href="/visual-v2/storybook-v4/cast/rongrong_hedgehog.webp"
                      x="8"
                      y="10"
                      width="60"
                      height="60"
                      preserveAspectRatio="xMidYMid meet"
                    />
                  </g>
                </svg>
              </div>

              {/* 露营夜场景物件观察条：不遮挡手电光束与角色表情，探索前保持中性名称 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
                {STORY_GROVE_CAMP_TRANSFER_CHALLENGE.hotspots.map((hotspot) => {
                  const isInspected = campInspectedIds.includes(hotspot.id);
                  const isCurrent = activeCampHotspotId === hotspot.id;
                  // Sprint 4 FIX-05: 尚未探索前显示中性名称 hotspot.label，真实观察后才显示 revealedLabel
                  const displayLabel = isInspected ? hotspot.revealedLabel : hotspot.label;
                  return (
                    <button
                      key={hotspot.id}
                      type="button"
                      data-testid={`camp-hotspot-${hotspot.id}`}
                      onClick={() => handleInspectCampHotspot(hotspot.id)}
                      className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-2.5 py-2 rounded-2xl text-xs font-black cursor-pointer flex items-center justify-center gap-1 border-2 ${
                        isCurrent
                          ? 'bg-[var(--qy-ochre-bg)] text-[#2A2622] border-[#C2813B]'
                          : isInspected
                            ? 'bg-[var(--qy-moss-ink)] text-[#FAF7F0] border-[var(--qy-moss-border)]'
                            : 'bg-[var(--qy-paper-cream-0)] text-[#2A2622] border-[var(--qy-ochre-border)] hover:bg-[var(--qy-ochre-bg)]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{displayLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Showcase B Direct Flashlight Beam Control Bar (Accessible fallback alongside direct SVG drag) */}
              <div
                data-testid="camp-flashlight-control-bar"
                className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5"
              >
                <button
                  type="button"
                  data-testid="aim-flashlight-SHADOW_CURTAIN"
                  onClick={() => handleAimFlashlight('SHADOW_CURTAIN')}
                  className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    campBeamTarget === 'SHADOW_CURTAIN'
                      ? 'bg-[var(--qy-ochre-ink)] text-[#FAF7F0] border-[#8E5B24]'
                      : 'bg-[var(--qy-paper-cream-1)] hover:bg-[var(--qy-ochre-bg)] text-[#2A2622] border-[var(--qy-pebble-border)]'
                  }`}
                >
                  🔦 照向窗外影子
                </button>
                <button
                  type="button"
                  data-testid="aim-flashlight-OUTSIDE_BRANCH"
                  onClick={() => handleAimFlashlight('OUTSIDE_BRANCH')}
                  className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    campBeamTarget === 'OUTSIDE_BRANCH'
                      ? 'bg-[var(--qy-ochre-ink)] text-[#FAF7F0] border-[#8E5B24]'
                      : 'bg-[var(--qy-paper-cream-1)] hover:bg-[var(--qy-ochre-bg)] text-[#2A2622] border-[var(--qy-pebble-border)]'
                  }`}
                >
                  🔦 照向帐篷旁的东西
                </button>
                <button
                  type="button"
                  data-testid="aim-flashlight-LANTERN_DIFFUSER"
                  onClick={() => handleAimFlashlight('LANTERN_DIFFUSER')}
                  className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    campBeamTarget === 'LANTERN_DIFFUSER'
                      ? 'bg-[var(--qy-ochre-ink)] text-[#FAF7F0] border-[#8E5B24]'
                      : 'bg-[var(--qy-paper-cream-1)] hover:bg-[var(--qy-ochre-bg)] text-[#2A2622] border-[var(--qy-pebble-border)]'
                  }`}
                >
                  🔦 照向地上照明工具
                </button>
                <button
                  type="button"
                  data-testid="aim-flashlight-TENT_INSIDE"
                  onClick={() => handleAimFlashlight('TENT_INSIDE')}
                  className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    campBeamTarget === 'TENT_INSIDE'
                      ? 'bg-[var(--qy-ochre-ink)] text-[#FAF7F0] border-[#8E5B24]'
                      : 'bg-[var(--qy-paper-cream-1)] hover:bg-[var(--qy-ochre-bg)] text-[#2A2622] border-[var(--qy-pebble-border)]'
                  }`}
                >
                  🔦 照向身旁同伴
                </button>
              </div>

              {activeCampHotspotId ? (
                (() => {
                  const h = STORY_GROVE_CAMP_TRANSFER_CHALLENGE.hotspots.find(
                    (item) => item.id === activeCampHotspotId
                  );
                  if (!h) return null;
                  return (
                    <div
                      data-testid="camp-hotspot-observation-card"
                      className="p-2.5 rounded-2xl bg-[var(--qy-moonlit-bg)] border border-[var(--qy-moonlit-border)] space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-[var(--qy-moonlit-ink)]">
                          光束照亮：{h.revealedLabel}
                        </span>
                        <span className="text-xs font-bold text-[var(--qy-moonlit-ink)]">
                          {h.speakerName}
                        </span>
                      </div>
                      <p className="text-xs text-[#2A2622] font-medium">{h.observationDetail}</p>
                      <p className="text-xs text-[var(--qy-moonlit-ink)] font-bold">“{h.speakerLine}”</p>
                    </div>
                  );
                })()
              ) : (
                <div className="p-2.5 rounded-2xl bg-[var(--qy-paper-cream-1)] border border-[var(--qy-pebble-border)] text-xs text-[#463E35] text-center font-bold">
                  👆 按住画面里的手电光束直接滑动照亮四周（或点击下方按钮），看看发现了什么！
                </div>
              )}
              </div>
            </StorybookStageShell>

            {/* Action Choices across 3 Independent Problem Lines */}
            <div className="qy-glass-wood p-3 sm:p-4 rounded-3xl border border-[var(--qy-ochre-border)] shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-sm sm:text-base font-black text-[#2A2622]">
                  你想先处理哪件事？（可按任意顺序尝试）
                </h4>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {campRevisedMethod && campRevisionCount > 0 && (
                    <span
                      data-testid="camp-method-revised-badge"
                      className="text-xs font-extrabold bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] px-2.5 py-0.5 rounded-full border border-[var(--qy-moss-border)]"
                    >
                      已观察后果并调整方法 ({campRevisionCount})
                    </span>
                  )}
                  <button
                    type="button"
                    data-testid="camp-request-external-hint-btn"
                    onClick={handleRequestCampExternalHint}
                    className="min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl bg-[var(--qy-ochre-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)] text-xs font-bold cursor-pointer"
                  >
                    💡 看一点提示
                  </button>
                  <button
                    type="button"
                    data-testid="camp-unknown-wait-btn"
                    onClick={handleCampUnknownPause}
                    className="min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border border-[var(--qy-pebble-border)] text-xs font-bold cursor-pointer"
                  >
                    我还不知道 / 先看看
                  </button>
                </div>
              </div>

              {campUsedExternalHint && (
                <div
                  data-testid="camp-external-hint-banner"
                  className="p-2.5 rounded-xl bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] text-xs text-[var(--qy-ochre-ink)] font-bold"
                >
                  💡 提示引导：先转动手电筒照亮窗外黑影和树枝，再对同伴说出你的边界想法，最后把光罩放在软布灯罩上共享照明。
                </div>
              )}

              {campUnknownAcknowledged && (
                <div
                  data-testid="camp-unknown-acknowledged-banner"
                  className="p-2.5 rounded-xl bg-[var(--qy-twilight-bg)] border border-[var(--qy-twilight-border)] text-xs text-[var(--qy-twilight-ink)] font-bold flex items-center justify-between gap-2"
                >
                  <span>暂时不知道也没关系！你可以继续用手电筒照一照，或者先保存当前发现回小岛。</span>
                  <button
                    type="button"
                    onClick={handleCloseStoryGrove}
                    className="min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl bg-[var(--qy-twilight-ink)] text-[#FAF7F0] font-black text-xs shrink-0 cursor-pointer"
                  >
                    先回小岛
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2">
                {STORY_GROVE_CAMP_TRANSFER_CHALLENGE.actions.map((act) => {
                  const isSelected = campCurrentActionId === act.id;
                  const wasTried = campTriedActionIds.includes(act.id);
                  const isGoalDone =
                    act.targetGoalId &&
                    currentCampGoalProgress.completedGoals.includes(act.targetGoalId);
                  return (
                    <button
                      key={act.id}
                      type="button"
                      data-testid={`camp-action-${act.id}`}
                      onClick={() => handleSelectCampAction(act.id)}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] p-2.5 sm:p-3 rounded-2xl border-2 text-left cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[var(--qy-moonlit-bg)] border-[var(--qy-moonlit-border)] text-[var(--qy-moonlit-ink)] ring-2 ring-[var(--qy-moonlit-border)]/45'
                          : isGoalDone
                            ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                            : 'bg-[var(--qy-paper-cream-1)] hover:bg-[var(--qy-ochre-bg)] border-[var(--qy-pebble-border)] text-[#2A2622]'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-bold leading-snug">
                        <span className="inline-block text-xs font-extrabold bg-[var(--qy-moonlit-bg)] text-[var(--qy-moonlit-ink)] border border-[var(--qy-moonlit-border)] px-2 py-0.5 rounded-full mr-1.5">
                          {act.shortTag}
                        </span>
                        {act.label}
                        {isGoalDone && (
                          <span className="ml-1.5 text-xs font-extrabold text-[var(--qy-moss-ink)]">
                            ✓ 已达成
                          </span>
                        )}
                        {wasTried && !isSelected && !isGoalDone && (
                          <span className="ml-1.5 text-xs font-semibold text-[#6C6359]">
                            （试过）
                          </span>
                        )}
                      </div>
                      <ArrowRight className="w-4 h-4 shrink-0 text-[#5B5248]" />
                    </button>
                  );
                })}
              </div>

              {campCurrentActionId &&
                (() => {
                  const currentAct = STORY_GROVE_CAMP_TRANSFER_CHALLENGE.actions.find(
                    (a) => a.id === campCurrentActionId
                  );
                  if (!currentAct) return null;
                  const isThisGoalMet = effectiveCampOutcome.isActionGoalCompleted;
                  const missingForThisAction = effectiveCampOutcome.missingHotspotIds;

                  return (
                    <div
                      data-testid="camp-action-consequence-panel"
                      data-has-required-evidence={
                        effectiveCampOutcome.hasRequiredActionEvidence ? 'true' : 'false'
                      }
                      data-current-conflict={
                        currentCampGoalProgress.isCurrentActionConflict ? 'true' : 'false'
                      }
                      className="p-3 rounded-2xl bg-[var(--qy-ochre-bg)] border-2 border-[var(--qy-ochre-border)] space-y-2.5 animate-in fade-in"
                    >
                      <div className="text-xs sm:text-sm font-black text-[#2A2622]">
                        结果观察：{effectiveCampOutcome.effectiveConsequenceNarrative}
                      </div>

                      <div className="grid sm:grid-cols-2 gap-2">
                        {effectiveCampOutcome.effectiveCharacterReactions.map((r, i) => (
                          <div
                            key={i}
                            className={`p-2.5 rounded-xl border text-xs sm:text-sm ${
                              r.mood === 'SCARED' || r.mood === 'UPSET'
                                ? 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)]'
                                : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] text-[#2A2622]'
                            }`}
                          >
                            <div className="font-black text-[var(--qy-moonlit-ink)] mb-0.5">{r.speaker}：</div>
                            <div className="font-medium">“{r.line}”</div>
                          </div>
                        ))}
                      </div>

                      {currentAct.resolvesProblem && !isThisGoalMet && missingForThisAction.length > 0 && (
                        <div
                          data-testid="camp-missing-observation-prompt"
                          className="p-2.5 rounded-xl bg-[var(--qy-twilight-bg)] border border-[var(--qy-twilight-border)] text-xs text-[var(--qy-twilight-ink)] font-bold"
                        >
                          先用上方手电筒照一照对应的位置，亲自看清事实后就能完成这项小目标啦！
                        </div>
                      )}

                      {currentCampGoalProgress.isCurrentActionConflict && (
                        <div
                          data-testid="camp-current-conflict-status"
                          className="p-2.5 rounded-xl bg-[var(--qy-hibiscus-bg)] border border-[var(--qy-hibiscus-border)] text-xs text-[var(--qy-hibiscus-ink)] font-bold"
                        >
                          当前场景状态：刚刚的做法引发了帐篷里的紧张或争抢，当前挑战尚未处于解决状态（即使之前曾完成过其他目标，也需要重新选择合适的方法化解当前局面）。
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
                        <span className="text-xs font-bold text-[#463E35]">
                          {currentCampGoalProgress.isAllGoalsCompleted &&
                          !currentCampGoalProgress.isCurrentActionConflict
                            ? '🎉 太棒啦！窗外黑影、个人边界与共享照明三件事都解决了，树屋露营暖灯已点亮！'
                            : effectiveCampOutcome.effectiveRevisionHint}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid="camp-revise-method-btn"
                            onClick={handleReviseCampMethod}
                            className="min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[#2A2622] font-bold text-xs border border-[var(--qy-pebble-border)] flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>换个方法再试</span>
                          </button>
                          {currentAct.resolvesProblem && isThisGoalMet && (
                            <button
                              type="button"
                              data-testid="camp-return-island-btn"
                              onClick={handleCloseStoryGrove}
                              className="min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl bg-[var(--qy-moss-ink)] hover:bg-[#1C3826] text-[#FAF7F0] font-black text-xs cursor-pointer shadow-sm"
                            >
                              {currentCampGoalProgress.isAllGoalsCompleted
                                ? '带着全部发现回小岛'
                                : '保存当前发现回小岛'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="pt-1 border-t border-[var(--qy-ochre-border)]/70">
                        <button
                          type="button"
                          data-testid="camp-parent-co-read-toggle"
                          onClick={() => {
                            if (!showCampParentDrawer && !currentCampGoalProgress.isAllGoalsCompleted) {
                              setCampReceivedAdultHelp(true);
                            }
                            setShowCampParentDrawer((v) => !v);
                          }}
                          className="min-h-[56px] min-w-[56px] px-2 text-xs font-bold text-[var(--qy-ochre-ink)] hover:opacity-80 cursor-pointer flex items-center"
                        >
                          {showCampParentDrawer ? '收起家长共读说明 ▲' : '展开家长共读说明 ▼'}
                        </button>
                        {showCampParentDrawer && (
                          <div className="mt-1.5 max-h-[45dvh] overflow-y-auto overscroll-contain p-2.5 rounded-xl bg-[var(--qy-paper-cream-0)] border border-[var(--qy-ochre-border)] text-xs text-[#463E35] font-medium">
                            本露营夜包含三项独立可观察目标：核实黑影、表达个人边界、安排共享照明。孩子可以自由决定先后顺序，也可以只完成一部分后休息。
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
            </div>
          </div>
        )}

        {/* ================= CLASSIC STAGE 1: 三扇门进入 (DOORS INTRO) ================= */}
        {stage === 'doorIntro' &&
          isCurrentLeafApproved &&
          (!interactiveLeafDef || leafMode === 'classicDoors') && (
            <div className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-2">
                {interactiveLeafDef && canEnterTradeoffEvaluation ? (
                  <button
                    type="button"
                    onClick={() => setLeafMode('interactiveScene')}
                    className="qy-tactile-press min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-2xl bg-[#EBF2EA] hover:bg-[#DCEBD9] border border-[#8EB296] text-[#254A33] text-xs font-black cursor-pointer"
                  >
                    切换到动手场景
                  </button>
                ) : <span />}
                <span className="text-xs bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B] px-3 py-1 rounded-full font-bold">
                  {currentLeaf.category} · {currentLeaf.character}
                </span>
              </div>

              <div className="qy-glass-wood p-4 rounded-3xl border border-[#CFA66B]/85 overflow-hidden shadow-sm space-y-3">
                <div className="mb-3">
                  {currentLeaf.id === 'cup-size' ? (
                    <CupScaleInteractiveIllustration
                      perspective="neutral"
                      className="w-full"
                    />
                  ) : currentLeaf.id === 'rain-weather' ? (
                    <RainWeatherIllustration focusSide="both" className="w-full" />
                  ) : isHardSafetyExitLeaf ? (
                    <StorybookStageShell
                      backdropUrl="/visual-v2/scene-stage/scene_courage_house.webp"
                      testId="storybook-stage-shell-hitting-boundary"
                      dioramaDepth="deep"
                      showSpecular={true}
                      topBar={
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex items-center -space-x-2 shrink-0">
                              {(INTERACTIVE_LEAF_CAST_CAMEOS['hitting-boundary'] || []).map((cameo) => (
                                <img
                                  key={cameo.src}
                                  src={cameo.src}
                                  alt={cameo.alt}
                                  onError={handleStoryPortraitError}
                                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-contain bg-[#FAF7F0] border border-[#C98E80] p-0.5 shadow-2xs"
                                />
                              ))}
                            </div>
                            <span className="text-[16px] sm:text-base font-black text-[#6D342B] leading-snug min-w-0 flex-1">
                              {currentLeaf.title}
                            </span>
                          </div>
                          <span className="text-xs font-bold text-[#8E4337] block leading-snug">
                            身体安全保护盾 · 不对伤害身体的行为做利弊权衡
                          </span>
                        </div>
                      }
                      bottomCaption={
                        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-[#F6ECE8] border border-[#C98E80] px-3 py-2 text-xs font-extrabold text-[#6D342B] min-w-0">
                          <span>🛡️ 身体安全保护盾 · 不衡量伤害身体的利弊</span>
                          <span>1 后退护住身体 → 2 大声说停 → 3 立刻找信任的大人</span>
                        </div>
                      }
                      companion={
                        <CompanionStagePresence
                          sceneKey="hitting-boundary"
                          mood="comforting"
                          bubbleText="生气的感觉可以有，但任何人都绝对不可以动手打人。先保护好自己的身体，我们一起去找身边信任的大人！"
                          onReplaySpeech={() => handleSpeak(boundaryEval.spokenGuidance)}
                          replayAriaLabel={`听${activeCompanion.name}朗读安全保护指引`}
                        />
                      }
                    >
                      <div className="relative aspect-[16/9] min-h-[168px] w-full overflow-hidden rounded-2xl border-2 border-[#C98E80] bg-[#F5EFE4]">
                        <img
                          src="/visual-v2/storybook-v5/props/story_safety_shield_hearth.webp"
                          alt="温暖壁炉与身体安全木盾水彩插画"
                          onError={handleStoryPortraitError}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </StorybookStageShell>
                  ) : (
                    <StorybookStageShell
                      backdropUrl="/visual-v2/scene-stage/scene_story_grove.webp"
                      testId={`storybook-stage-shell-classic-${currentLeaf.id}`}
                      dioramaDepth="deep"
                      showSpecular={true}
                      companion={
                        <CompanionStagePresence
                          sceneKey={`classic-${currentLeaf.id}`}
                          mood="listening"
                          compact={true}
                          bubbleText="先听听发生了什么事，再任选一扇思考小门走进去看看吧。"
                          onReplaySpeech={() => handleSpeak(currentLeaf.summary)}
                          replayAriaLabel={`听${activeCompanion.name}朗读故事概述`}
                        />
                      }
                    >
                      <div className="relative aspect-[16/9] min-h-[160px] w-full overflow-hidden rounded-2xl border border-[#CFA66B]/80 bg-[#F5EFE4]">
                        <img
                          src={
                            currentLeaf.id === 'toy-share'
                              ? '/visual-v2/storybook-v5/props/story_red_wooden_train_set.webp'
                              : currentLeaf.id === 'rain-play'
                                ? '/visual-v2/storybook-v5/props/story_cozy_blanket_tent_chime.webp'
                                : '/visual-v2/scene-stage/scene_story_grove.webp'
                          }
                          alt={currentLeaf.title}
                          onError={handleStoryPortraitError}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </StorybookStageShell>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="text-[17px] sm:text-xl font-black text-[#2A2622] leading-snug min-w-0 flex-1">
                    {currentLeaf.title}
                  </h3>
                  <button
                    onClick={() => handleSpeak(currentLeaf.summary)}
                    className="p-2 rounded-2xl bg-[#F8F0DF] hover:bg-[#F0DFBE] border border-[#CFA66B]/70 text-[#5A3F1B] w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="朗读故事概述"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-[#5B5248] leading-relaxed mt-2 font-medium">
                  {currentLeaf.summary}
                </p>

                {!canEnterTradeoffEvaluation ? (
                  <div
                    data-testid="story-redline-safety-shield-card"
                    data-shield-active={redlineShieldOpened ? 'true' : 'false'}
                    data-can-enter-tradeoff="false"
                    data-boundary={leafBoundary}
                    className="mt-3 p-4 rounded-2xl bg-[#F6ECE8] border-2 border-[#C98E80] space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
                          redlineShieldOpened
                            ? 'bg-[#F8F0DF] border-[#C2813B] scale-105'
                            : 'bg-[#FAF7F0] border-[#C98E80]'
                        }`}
                      >
                        <ShieldCheck className="w-7 h-7 text-[#8E4337]" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <span className="inline-block text-xs font-black bg-[#FAF7F0] text-[#6D342B] border border-[#C98E80] px-2.5 py-0.5 rounded-full">
                          身体安全围栏 · 不衡量打人的好处
                        </span>
                        <h4 className="text-sm sm:text-base font-black text-[#2A2622]">
                          生气的感觉可以有，但动手打人永远不可以
                        </h4>
                        <p className="text-xs sm:text-sm text-[#463E35] leading-relaxed font-medium">
                          {boundaryEval.objectiveReason}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="story-redline-shield-trigger"
                      onClick={() => {
                        sounds.playWoodLatch?.();
                        setRedlineShieldOpened(true);
                        handleSpeak(boundaryEval.spokenGuidance);
                        markLeafComplete(currentLeaf.id);
                      }}
                      className="qy-tactile-press w-full min-h-[56px] min-w-[56px] px-4 py-3 rounded-2xl bg-[#8E4337] hover:bg-[#73342A] text-[#FAF7F0] font-black text-sm sm:text-base shadow-sm transition-colors motion-reduce:transition-none flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShieldCheck className="w-5 h-5 shrink-0" />
                      <span>撑开保护盾 · 去找信任的大人</span>
                    </button>

                    {redlineShieldOpened ? (
                      <div
                        role="status"
                        data-testid="story-redline-shield-active-note"
                        className="p-3 rounded-xl bg-[#FAF7F0] border border-[#CFA66B] text-xs sm:text-sm font-bold text-[#5A3F1B] space-y-2"
                      >
                        <div>
                          🛡️ 保护盾已稳稳撑开：{boundaryEval.safeActionRecommendations.join(' → ')}
                        </div>
                        <button
                          type="button"
                          data-testid="story-redline-go-offscreen"
                          onClick={() => {
                            sounds.playBell();
                            setStage('offscreen');
                          }}
                          className="qy-tactile-press w-full min-h-[56px] min-w-[56px] px-4 py-2.5 rounded-xl bg-[#3B6E4C] hover:bg-[#2F593D] text-[#FAF7F0] font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>记下安全退场口诀，离开屏幕找大人</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {canEnterTradeoffEvaluation ? (
                <>
                  <div className="space-y-3">
                    <div className="text-xs font-bold text-[#5B5248] flex items-center gap-1.5">
                      <DoorOpen className="w-4 h-4 text-[#C2813B]" />
                      <span>我们可以从三扇小门走进这件事（任选一扇开始，最终都会走完完整回路）：</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                      {(['fen', 'tong', 'ze'] as DoorType[]).map((doorKey) => {
                        const door = currentLeaf.doors[doorKey];
                        const active = selectedDoor === doorKey;
                        const doorLabels: Record<DoorType, string> = {
                          fen: '分 · 看事实猜测',
                          tong: '通 · 换位置看',
                          ze: '择 · 想办法选',
                        };
                        const badgeColors: Record<DoorType, string> = {
                          fen: 'bg-[#EAF1F5] text-[#234358] border-[#8AAEC3]',
                          tong: 'bg-[#EBF2EA] text-[#254A33] border-[#8EB296]',
                          ze: 'bg-[#F8F0DF] text-[#5A3F1B] border-[#CFA66B]',
                        };
                        return (
                          <button
                            key={doorKey}
                            onClick={() => {
                              sounds.playWoodLatch?.();
                              setSelectedDoor(doorKey);
                              setWalkSubStep(doorKey);
                            }}
                            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] p-3 rounded-2xl border-2 text-left cursor-pointer flex flex-col justify-between ${
                              active
                                ? 'bg-[#FAF7F0] border-[#C2813B] ring-2 ring-[#F0D59B]/70'
                                : 'qy-glass-wood border-[#CBBBA0]/80 hover:border-[#CFA66B]'
                            }`}
                          >
                            <div>
                              <span
                                className={`inline-block text-xs font-extrabold px-2 py-0.5 rounded-md border mb-1.5 ${badgeColors[doorKey]}`}
                              >
                                {doorLabels[doorKey]}
                              </span>
                              <div className="text-xs font-bold text-[#2A2622] line-clamp-2">
                                {door.description}
                              </div>
                            </div>
                            <div className="text-xs text-[#5A3F1B] font-semibold mt-2">
                              {active ? '● 已选这扇门' : '点我试试'}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="p-4 rounded-2xl qy-glass-wood border border-[#CFA66B]/80 space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-[#5A3F1B]">
                          🚪 {activeCompanion.name}提问：
                        </span>
                        <button
                          onClick={() => handleSpeak(currentLeaf.doors[selectedDoor].question)}
                          className="p-2 rounded-full bg-[#FAF7F0] hover:bg-[#F8F0DF] border border-[#CFA66B]/70 text-[#5A3F1B] min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer"
                          aria-label={`朗读${activeCompanion.name}提问`}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-sm font-bold text-[#2A2622]">
                        “{currentLeaf.doors[selectedDoor].question}”
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (!canEnterTradeoffEvaluation) return;
                      sounds.playBell();
                      setWalkSubStep(selectedDoor);
                      setStage('walkLoop');
                    }}
                    className="w-full min-h-[56px] min-w-[56px] py-3.5 bg-[var(--qy-ochre-ink)] hover:bg-[#493215] text-[#FAF7F0] font-bold rounded-2xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
                  >
                    <span>推开这扇门，走一走完整思考回路</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              ) : null}
            </div>
          )}

        {/* ================= STAGE 2: 走完 分 -> 同 -> 择 完整小回路 (WALK LOOP) ================= */}
        {stage === 'walkLoop' && isCurrentLeafApproved && canEnterTradeoffEvaluation && (
          <div className="space-y-5">
            <div className="text-xs font-bold text-[#6C6359]">
              完整的思考回路：先看事实 → 再看两边 → 最后做选择
            </div>

            {currentLeaf.id === 'cup-size' && (
              <div className="rounded-2xl overflow-hidden border border-[#CFA66B]/80 qy-glass-wood p-2">
                <CupScaleInteractiveIllustration
                  perspective={
                    walkSubStep === 'fen' ? 'squirrel' : walkSubStep === 'tong' ? 'neutral' : 'elephant'
                  }
                  showCompanion={false}
                  className="w-full"
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 bg-[#ECE7DC] border border-[#CBBBA0]/70 p-1.5 rounded-2xl">
              {(
                [
                  { key: 'fen', label: '1. 分清事实与猜测' },
                  { key: 'tong', label: '2. 换个位置看两边' },
                  { key: 'ze', label: '3. 权衡办法做选择' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => {
                    sounds.playClick();
                    setWalkSubStep(tab.key);
                  }}
                  className={`min-h-[56px] min-w-[56px] py-2 px-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    walkSubStep === tab.key
                      ? 'bg-[#FAF7F0] text-[#5A3F1B] border border-[#CFA66B] shadow-sm'
                      : 'text-[#5B5248] hover:text-[#2A2622]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 伙伴与角色情绪联动条（随 3 步翻页切换，动态对齐当前自选伙伴 + 伴读节奏高光） */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl qy-glass-wood border transition-all motion-reduce:transition-none min-w-0 ${
                isSpeakingStory
                  ? 'border-[#C2813B] ring-2 ring-[#F0D59B]/70 shadow-sm'
                  : 'border-[var(--qy-ochre-border)]'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                <img
                  src={
                    walkSubStep === 'fen'
                      ? '/visual-v2/storybook-v3/cast/timo_rabbit.webp'
                      : walkSubStep === 'tong'
                        ? '/visual-v2/storybook-v3/cast/bobo_bear.webp'
                        : companionAvatarUrl(activeCompanionId)
                  }
                  alt={
                    walkSubStep === 'fen'
                      ? '小兔提莫观察'
                      : walkSubStep === 'tong'
                        ? '小熊波波倾听'
                        : `${activeCompanion.name}陪伴`
                  }
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied === 'true') return;
                    img.dataset.fallbackApplied = 'true';
                    img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                  }}
                  className="w-11 h-11 rounded-2xl object-contain bg-[var(--qy-paper-cream-0)] border border-[var(--qy-ochre-border)] p-0.5 shrink-0"
                />
                <img
                  src={
                    walkSubStep === 'fen'
                      ? '/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/tiaotiao_story_squirrel/states/think.webp'
                      : walkSubStep === 'tong'
                        ? '/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/pupu_story_elephant/states/talk.webp'
                        : '/visual-v2/story-cup-pilot/exports/webp/02_STORY_CHARACTERS/tiaotiao_story_squirrel/states/celebrate.webp'
                  }
                  alt={walkSubStep === 'fen' ? '跳跳在想一想' : walkSubStep === 'tong' ? '噗噗在说话' : '跳跳开心试一试'}
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied === 'true') return;
                    img.dataset.fallbackApplied = 'true';
                    img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                  }}
                  className="w-11 h-11 rounded-2xl object-contain bg-[var(--qy-paper-cream-0)] border border-[var(--qy-moss-border)] p-0.5 shrink-0"
                />
                <span className="qy-reading-body font-bold text-[var(--qy-ink)] min-w-0 flex-1">
                  {walkSubStep === 'fen'
                    ? '先认一认：把看到的、猜到的和感受分开'
                    : walkSubStep === 'tong'
                      ? '再换一换：站到另一边看看对方看到了什么'
                      : `最后试一试：${activeCompanion.name}陪你选一个温柔安全的好办法`}
                </span>
              </div>
            </div>

            {walkSubStep === 'fen' && (
              <div className="qy-page-turn-enter qy-glass-wood p-5 rounded-2xl border border-[#8AAEC3]/80 space-y-4 animate-in fade-in duration-200 motion-reduce:animate-none">
                <div className="text-xs font-extrabold text-[#234358] bg-[#EAF1F5] border border-[#8AAEC3]/70 px-3 py-1 rounded-full inline-block">
                  第一步 · 事实、猜测与感觉
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[#EAF1F5]/80 border border-[#8AAEC3]/60">
                    <div className="text-xs font-bold text-[#234358] mb-1">👀 看到的事实：</div>
                    <p className="text-xs sm:text-sm text-[#463E35] leading-relaxed">
                      {currentLeaf.walkSteps.fenContent.fact}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#ECEFF6]/85 border border-[#96A1C7]/60">
                    <div className="text-xs font-bold text-[#2C365C] mb-1">💭 脑子里的猜测：</div>
                    <p className="text-xs sm:text-sm text-[#463E35] leading-relaxed">
                      {currentLeaf.walkSteps.fenContent.guess}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#F6ECE8]/85 border border-[#C98E80]/60">
                    <div className="text-xs font-bold text-[#6D342B] mb-1">💓 心里的感觉：</div>
                    <p className="text-xs sm:text-sm text-[#463E35] leading-relaxed">
                      {currentLeaf.walkSteps.fenContent.feeling}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setWalkSubStep('tong');
                    }}
                    className="qy-tactile-press min-h-[56px] min-w-[56px] px-5 py-2.5 bg-[#3A6D8C] hover:bg-[#2F5973] text-[#FAF7F0] text-xs sm:text-sm font-black rounded-2xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>看清楚啦，去换个位置看看两边</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {walkSubStep === 'tong' && (
              <div className="qy-page-turn-enter qy-glass-wood p-5 rounded-2xl border border-[#8EB296]/80 space-y-4 animate-in fade-in duration-200 motion-reduce:animate-none">
                <div className="text-xs font-extrabold text-[#254A33] bg-[#EBF2EA] border border-[#8EB296]/70 px-3 py-1 rounded-full inline-block">
                  第二步 · 两边各自怎么想？
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-[#EBF2EA]/80 border border-[#8EB296]/60 space-y-1">
                    <div className="text-xs font-bold text-[#254A33]">🌱 一边的视角：</div>
                    <p className="text-xs sm:text-sm text-[#2A2622] leading-relaxed font-medium">
                      {currentLeaf.walkSteps.tongContent.sideA}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#EAF1F5]/80 border border-[#8AAEC3]/60 space-y-1">
                    <div className="text-xs font-bold text-[#234358]">🌿 另一边的视角：</div>
                    <p className="text-xs sm:text-sm text-[#2A2622] leading-relaxed font-medium">
                      {currentLeaf.walkSteps.tongContent.sideB}
                    </p>
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F8F0DF]/80 border border-[#CFA66B]/60 text-xs text-[#463E35]">
                  <span className="font-bold text-[#5A3F1B]">💡 {activeCompanion.name}小发现：</span>{' '}
                  {currentLeaf.walkSteps.tongContent.whoseView}
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setWalkSubStep('ze');
                    }}
                    className="qy-tactile-press min-h-[56px] min-w-[56px] px-5 py-2.5 bg-[#3B6E4C] hover:bg-[#2F593D] text-[#FAF7F0] text-xs sm:text-sm font-black rounded-2xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>明白两边啦，去看看可以怎么做</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {walkSubStep === 'ze' && (
              <div className="qy-page-turn-enter qy-glass-wood p-5 rounded-2xl border border-[#CFA66B]/80 space-y-4 animate-in fade-in duration-200 motion-reduce:animate-none">
                <div className="text-xs font-extrabold text-[#5A3F1B] bg-[#F8F0DF] border border-[#CFA66B]/70 px-3 py-1 rounded-full inline-block">
                  第三步 · 带着两边的发现做选择
                </div>
                <p className="text-xs sm:text-sm text-[#463E35] leading-relaxed">
                  {currentLeaf.doors.ze.question}
                </p>

                {hasBoundaryConflict && currentLeaf.walkSteps.zeContent.fenceReminder && (
                  <div className="p-3.5 rounded-2xl bg-[#F6ECE8] border border-[#C98E80] flex items-start gap-2.5 text-xs text-[#6D342B]">
                    <ShieldCheck className="w-5 h-5 text-[#B85F52] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block mb-0.5">安全与边界守护提醒：</span>
                      {currentLeaf.walkSteps.zeContent.fenceReminder}
                    </div>
                  </div>
                )}

                <button
                  onClick={() => {
                    if (!canEnterTradeoffEvaluation) return;
                    sounds.playBell();
                    setStage('choose');
                  }}
                  className="qy-tactile-press w-full min-h-[56px] min-w-[56px] py-3 bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FAF7F0] font-black rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer"
                >
                  <span>进入我的做法实验室</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {renderStorybookPageFooter({
              pageIndex: WALK_LOOP_STEPS.indexOf(walkSubStep),
              pageCount: WALK_LOOP_STEPS.length,
              onPrev: () => {
                sounds.playClick();
                const idx = WALK_LOOP_STEPS.indexOf(walkSubStep);
                setWalkSubStep(WALK_LOOP_STEPS[Math.max(0, idx - 1)]);
              },
              onNext: () => {
                sounds.playClick();
                const idx = WALK_LOOP_STEPS.indexOf(walkSubStep);
                setWalkSubStep(WALK_LOOP_STEPS[Math.min(WALK_LOOP_STEPS.length - 1, idx + 1)]);
              },
              prevAriaLabel: '上一页 · 故事林',
              nextAriaLabel: '下一页 · 故事林',
              pageDotLabels: ['认一认', '换一换', '试一试']
            })}
          </div>
        )}

        {/* ================= STAGE 3: 选择行动与我的原话 (CHOOSE & QUOTE) ================= */}
        {stage === 'choose' && isCurrentLeafApproved && canEnterTradeoffEvaluation && (
          <div className="space-y-5">
            <div className="text-xs font-bold text-[#5A3F1B]">
              不追求唯一标准答案，试试你的做法
            </div>

            <h4 className="text-base sm:text-lg font-bold text-[#2A2622]">
              如果这件事发生在你面前，你会选哪种做法？
            </h4>

            <div className="space-y-2.5">
              {currentLeaf.choices.map((choice) => {
                const isSelected = selectedChoiceId === choice.id;
                return (
                  <button
                    key={choice.id}
                    onClick={() => {
                      sounds.playClick();
                      setSelectedChoiceId(choice.id);
                      if (!customQuote) {
                        setCustomQuote(choice.description);
                      }
                    }}
                    className={`qy-3d-wood-tile w-full min-h-[56px] min-w-[56px] p-4 rounded-2xl border-2 text-left cursor-pointer ${
                      isSelected
                        ? 'bg-[#F8F0DF] border-[#C2813B]'
                        : 'qy-glass-wood border-[#CBBBA0] hover:border-[#CFA66B]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#2A2622]">{choice.label}</span>
                    </div>
                    {isSelected ? (
                      <div className="mt-2 pt-2 border-t border-[#CFA66B]/50 text-xs text-[#463E35] space-y-1">
                        <div>
                          <span className="font-bold text-[#254A33]">
                            {canEnterTradeoffEvaluation ? '好处：' : '安全保护重点：'}
                          </span>
                          {choice.benefit}
                        </div>
                        <div>
                          <span className="font-bold text-[#5A3F1B]">
                            {canEnterTradeoffEvaluation ? '需要注意：' : '撤离提醒：'}
                          </span>
                          {choice.cost}
                        </div>
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <CompanionStagePresence
              sceneKey={`story-choose-${currentLeaf.id}`}
              mood="listening"
              compact={true}
              bubbleText="这里没有唯一标准答案，选一个你觉得舒服的做法，也可以写下你自己的话。"
            />

            <div className="qy-paper-stationary p-4 rounded-2xl border border-[#CFA66B]/80 space-y-2">
              <label className="text-xs font-bold text-[#463E35] flex items-center gap-1.5 flex-wrap">
                <MessageCircle className="w-4 h-4 text-[#C2813B] shrink-0" />
                <span>
                  用你自己的话说一句（{activeCompanion.name}会帮你在小岛上记住这句闪光的话）：
                </span>
              </label>
              <input
                type="text"
                value={customQuote}
                onChange={(e) => setCustomQuote(e.target.value)}
                placeholder="例如：跟小蚂蚁比它很大，跟大象比它很小！"
                className="w-full min-h-[56px] px-3.5 py-2.5 rounded-xl border border-[#CBBBA0] text-xs sm:text-sm focus:outline-none focus:border-[#C2813B] bg-[#FAF7F0] text-[#2A2622]"
              />
            </div>

            <button
              disabled={!selectedChoiceId}
              onClick={() => {
                if (!selectedChoiceId) return;
                sounds.playBell();
                markLeafComplete(currentLeaf.id, customQuote.trim() || undefined);
                setStage('offscreen');
              }}
              className="qy-tactile-press w-full min-h-[56px] min-w-[56px] py-3.5 bg-[#3B6E4C] hover:bg-[#2F593D] disabled:bg-[#CBBBA0] text-[#FAF7F0] font-black rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <span>选好啦，去现实生活里试一试</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ================= STAGE 4: 屏幕外微行动与另一片叶子比较 (OFFSCREEN & COMPARE) ================= */}
        {stage === 'offscreen' && isCurrentLeafApproved && (
          <div className="space-y-5">
            <CompanionStagePresence
              sceneKey={`story-offscreen-${currentLeaf.id}`}
              mood={isHardSafetyExitLeaf ? 'comforting' : 'cheering'}
              compact={true}
              bubbleText={
                isHardSafetyExitLeaf
                  ? '记住保护身体的安全口诀，离开屏幕去找身边信任的大人，我永远站在保护你这一边。'
                  : '带着刚才在故事里的小发现，去生活里轻松试一试吧！'
              }
              onReplaySpeech={() => handleSpeak(currentLeaf.offscreenTask.action)}
              replayAriaLabel={`听${activeCompanion.name}朗读现实小任务`}
            />
            <div className="p-5 rounded-3xl qy-glass-wood border border-[#8EB296]/85 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#254A33] bg-[#EBF2EA] border border-[#8EB296]/70 px-3 py-1 rounded-full flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" /> 屏幕外微行动 · 把方法带回真实世界
                </span>
                <button
                  onClick={() => handleSpeak(currentLeaf.offscreenTask.action)}
                  className="p-2 rounded-full bg-[#FAF7F0] hover:bg-[#EBF2EA] border border-[#8EB296]/60 text-[#254A33] min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer"
                  aria-label="朗读现实小任务"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs sm:text-sm text-[#2A2622] leading-relaxed font-bold">
                {currentLeaf.offscreenTask.action}
              </p>
              <div className="p-3 bg-[#FAF7F0]/90 rounded-xl border border-[#8EB296]/60 text-xs text-[#254A33] font-medium">
                💬 给大人的小提示：{currentLeaf.offscreenTask.tipForAdult}
              </div>
            </div>

            {canEnterTradeoffEvaluation && (
              <>
                <div className="p-5 rounded-3xl qy-glass-wood border border-[#CFA66B]/85 space-y-3">
                  <div className="text-xs font-extrabold text-[#5A3F1B] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#C2813B]" />
                    <span>跨情境连连看：这片叶子和另一件事有什么像的地方？</span>
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-[#2A2622]">
                    {currentLeaf.compareWithOtherLeaf.question}
                  </p>

                  <button
                    onClick={() => {
                      sounds.playBell();
                      setCompareAnswered(true);
                    }}
                    className={`qy-tactile-press w-full min-h-[56px] min-w-[56px] p-3.5 rounded-2xl border text-xs sm:text-sm text-left transition-all cursor-pointer ${
                      compareAnswered
                        ? 'bg-[#EBF2EA] border-[#8EB296] text-[#254A33] font-bold'
                        : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:bg-[#F8F0DF]/70'
                    }`}
                  >
                    💡 {compareAnswered ? '已发现核心相同点：' : '点一下揭秘共同的思考小秘密：'}
                    <div className="mt-1 font-semibold text-[#2A2622]">
                      {currentLeaf.compareWithOtherLeaf.keyAnalogy}
                    </div>
                  </button>
                </div>

                {compareAnswered && (
                  <div className="p-3 bg-[#EBF2EA] rounded-2xl border border-[#8EB296] text-center text-xs text-[#254A33] font-bold animate-in fade-in">
                    🌱 太棒啦！你已经不靠死记硬背，而是自己发现了两件事底下的同一套办法！
                  </div>
                )}
              </>
            )}

            <div className="flex gap-3 pt-2">
              <button
                onClick={handleReturnToCatalog}
                className="qy-tactile-press flex-1 min-h-[56px] min-w-[56px] py-3 bg-[#FAF7F0] hover:bg-[#F8F0DF] border border-[#CBBBA0] text-[#463E35] font-bold rounded-2xl text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center"
              >
                看其他故事叶
              </button>
              <button
                onClick={handleCloseStoryGrove}
                className="qy-tactile-press flex-1 min-h-[56px] min-w-[56px] py-3.5 bg-[#3B6E4C] hover:bg-[#2F593D] text-[#FAF7F0] font-black rounded-2xl text-xs sm:text-sm shadow-md transition-all cursor-pointer flex items-center justify-center"
              >
                完成本次探索，回小岛
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
