import React, { useState, useRef, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { useOptionalApp } from '../../context/AppContext';
import { ANIMAL_COMPANIONS, AnimalCompanionId } from '../../domain/personalization';
import { COMPANION_AURA_CLASS_MAP } from '../../domain/companions/CompanionIdentity';
import { CompanionAvatarSvg } from '../ChildIsland/CompanionIcons';
import { useReducedMotionFlag } from '../common/StorybookStageShell';
import { sounds } from '../../utils/sound';

export type AdventureGameId = 'detective' | 'toy_boat' | 'friend_asks' | 'transfer';

export interface SmartCoachInput {
  gameId: AdventureGameId;
  companionId: AnimalCompanionId;
  // Detective fields
  hasInitialHypothesis?: boolean;
  inspectedClueCount?: number;
  hasKeyEvidence?: boolean;
  sortedCount?: number;
  hasRevisedHypothesis?: boolean;
  hasChosenAction?: boolean;
  isSpotlightOn?: boolean;
  isCaseComplete?: boolean;
  // Toy Boat fields
  boatExecutionPhase?: 'PLANNING' | 'RUNNING' | 'OBSERVED_RESULT';
  hasPredictedOutcome?: boolean;
  upstreamSluiceOpen?: boolean;
  downstreamSluiceOpen?: boolean;
  // Friend Asks fields
  friendRoundNumber?: number;
  friendIsTerminal?: boolean;
  friendPausedVoluntarily?: boolean;
  friendIsSafetyActive?: boolean;
  // Transfer fields
  transferChosenCount?: number;
  transferOutcomeShown?: boolean;
  transferTaskStatus?: string;
}

export interface SmartCoachAdvice {
  stepTag: string;
  message: string;
  pulseTarget?: string;
  mood: 'curious' | 'gentle' | 'cheering' | 'protective';
}

const COMPANION_VOICE_STYLE: Record<AnimalCompanionId, { lead: string; cheer: string; calm: string }> = {
  guoguo_squirrel: {
    lead: '竖起小耳朵',
    cheer: '太棒啦',
    calm: '我们慢慢看',
  },
  beibei_otter: {
    lead: '顺着水流',
    cheer: '真细致呀',
    calm: '不着急哦',
  },
  tiantian_raccoon: {
    lead: '动动小爪子',
    cheer: '好办法呀',
    calm: '一小步一小步来',
  },
  qiqi_deer: {
    lead: '轻轻听一听',
    cheer: '好用心呀',
    calm: '按你舒服的节奏来',
  },
};

export function deriveAdventureSmartCoachAdvice(input: SmartCoachInput): SmartCoachAdvice {
  const companion = ANIMAL_COMPANIONS[input.companionId] ?? ANIMAL_COMPANIONS.guoguo_squirrel;
  const style = COMPANION_VOICE_STYLE[input.companionId] ?? COMPANION_VOICE_STYLE.guoguo_squirrel;
  const name = companion.name;

  if (input.gameId === 'detective') {
    if (input.isCaseComplete) {
      return {
        stepTag: '探案圆满',
        message: `${style.cheer}！${name}看到你先找真实痕迹再拿主意，还能把事实和猜想理得清清楚楚！`,
        pulseTarget: 'case-complete',
        mood: 'cheering',
      };
    }
    if (
      !input.hasInitialHypothesis &&
      (input.inspectedClueCount ?? 0) === 0 &&
      !input.hasKeyEvidence &&
      (input.sortedCount ?? 0) === 0 &&
      !input.hasRevisedHypothesis &&
      !input.hasChosenAction
    ) {
      return {
        stepTag: '第一步 · 说初想',
        message: `${name}陪你${style.lead}：先选一个现在的猜想，也可以坦诚选「我还不知道」。`,
        pulseTarget: 'initial-hypothesis',
        mood: 'curious',
      };
    }
    const inspected = input.inspectedClueCount ?? 0;
    if (inspected === 0) {
      return {
        stepTag: '第二步 · 探现场',
        message: `点一点立体画框里的物件吧，${input.isSpotlightOn ? '聚光灯正照着现场呢' : '打开放大镜聚光灯会更清楚'}！`,
        pulseTarget: 'scene-hotspot',
        mood: 'curious',
      };
    }
    if (!input.hasKeyEvidence) {
      return {
        stepTag: '第二步 · 找关键',
        message: `已经看到 ${inspected} 处啦，试试再拨开角落或草丛多点一次，看看有没有藏起来的关键痕迹！`,
        pulseTarget: 'key-hotspot',
        mood: 'curious',
      };
    }
    if ((input.sortedCount ?? 0) < 2) {
      return {
        stepTag: '第三步 · 摆竹篮',
        message: `${style.cheer}！找到关键物证啦，把「实木线索」和「软绵云朵猜想」放进对应的竹篮里吧。`,
        pulseTarget: 'clue-basket',
        mood: 'gentle',
      };
    }
    if (!input.hasRevisedHypothesis) {
      return {
        stepTag: '第四步 · 再想想',
        message: `${style.calm}，现在证据摆好了，再挑一个最贴近现场痕迹的新想法吧！`,
        pulseTarget: 'revise-hypothesis',
        mood: 'gentle',
      };
    }
    if (!input.hasChosenAction) {
      return {
        stepTag: '第五步 · 小行动',
        message: `${name}和你一起选一个温柔不冤枉伙伴的下一步行动吧！`,
        pulseTarget: 'next-action',
        mood: 'cheering',
      };
    }
    return {
      stepTag: '继续看看',
      message: `${style.cheer}！想换一个猜想或再查别的房间，${name}一直陪着你。`,
      pulseTarget: 'next-action',
      mood: 'cheering',
    };
  }

  if (input.gameId === 'toy_boat') {
    const phase = input.boatExecutionPhase ?? 'PLANNING';
    const bothSluices = Boolean(input.upstreamSluiceOpen && input.downstreamSluiceOpen);
    if (phase === 'OBSERVED_RESULT') {
      return {
        stepTag: '看到结果啦',
        message: `${style.cheer}！小船顺利跑完两轮啦，${name}看到你照顾了小兔和小熊两个朋友的心情！`,
        pulseTarget: 'boat-observed',
        mood: 'cheering',
      };
    }
    if (phase === 'RUNNING') {
      return {
        stepTag: '开船航行中',
        message: `小船正顺着溪水向前滑呢，${style.lead}看看岸边伙伴现在舒不舒服。`,
        pulseTarget: 'boat-waterway',
        mood: 'gentle',
      };
    }
    if (input.hasPredictedOutcome === false) {
      return {
        stepTag: '先想一想',
        message: `开船前先猜猜看：照这个办法，待会儿两位小船长会觉得怎么样？`,
        pulseTarget: 'boat-predict',
        mood: 'curious',
      };
    }
    if (input.upstreamSluiceOpen !== undefined && input.downstreamSluiceOpen !== undefined && !bothSluices) {
      return {
        stepTag: '双闸协同',
        message: `${style.calm}，试试把上游和下游两根木闸拨杆都拉起来，让小船平稳通航！`,
        pulseTarget: 'sluice-lever',
        mood: 'curious',
      };
    }
    if (!input.hasPredictedOutcome) {
      return {
        stepTag: '先想一想',
        message: `开船前先猜猜看：照这个办法，待会儿两位小船长会觉得怎么样？`,
        pulseTarget: 'boat-predict',
        mood: 'curious',
      };
    }
    return {
      stepTag: '准备启航',
      message: `${style.cheer}！路线、时间和小闸都安排好了，点「开船试试看」出发吧！`,
      pulseTarget: 'boat-launch',
      mood: 'cheering',
    };
  }

  if (input.gameId === 'friend_asks') {
    if (input.friendPausedVoluntarily) {
      return {
        stepTag: '安心歇一歇',
        message: `不想继续聊就先停在这里，${name}完全支持你保护好自己的小边界。`,
        pulseTarget: 'friend-paused',
        mood: 'protective',
      };
    }
    if (input.friendIsSafetyActive) {
      return {
        stepTag: '找安全大人',
        message: `遇到不舒服或起哄的情况，喊信赖的大人来帮忙是最勇敢、最稳妥的选择！`,
        pulseTarget: 'friend-safety-shield',
        mood: 'protective',
      };
    }
    if (input.friendIsTerminal) {
      return {
        stepTag: '演练完成',
        message: `${style.cheer}！你已经把舒服又清楚的表达说出来啦，想再换一种说法也可以点重来。`,
        pulseTarget: 'friend-complete',
        mood: 'cheering',
      };
    }
    const round = input.friendRoundNumber ?? 1;
    if (round <= 1) {
      return {
        stepTag: '第一句回应',
        message: `${style.calm}，看看对方现在的表情和动作，挑一张你心里最舒服的话语牌吧。`,
        pulseTarget: 'friend-choice',
        mood: 'gentle',
      };
    }
    return {
      stepTag: '继续守住边界',
      message: `${name}看到你刚才回应得很稳！如果不想多说，也可以换话题或请大人来帮忙。`,
      pulseTarget: 'friend-choice',
      mood: 'protective',
    };
  }

  // 'transfer'
  const chosenCount = input.transferChosenCount ?? 0;
  if (input.transferOutcomeShown) {
    if (
      input.transferTaskStatus === 'COMPLETED_INDEPENDENT' ||
      input.transferTaskStatus === 'COMPLETED_WITH_PROMPT'
    ) {
      return {
        stepTag: '发现真棒',
        message: `${style.cheer}！${name}看见你把现场看到的痕迹和想试的办法理得清清楚楚！`,
        pulseTarget: 'transfer-outcome',
        mood: 'cheering',
      };
    }
    return {
      stepTag: '再看看卡片',
      message: `${style.calm}，对照刚翻开的发现，再挑出有现场根据或能照顾大家的卡片试试看。`,
      pulseTarget: 'transfer-option',
      mood: 'gentle',
    };
  }
  if (chosenCount === 0) {
    return {
      stepTag: '第一步 · 标卡片',
      message: `${name}陪你一起读故事：先点一点你亲眼看到的痕迹，或者你想试的温和办法。`,
      pulseTarget: 'transfer-option',
      mood: 'curious',
    };
  }
  return {
    stepTag: '第二步 · 看发现',
    message: `你已经标好了 ${chosenCount} 张小卡片，还想补选就继续点，准备好就点「确认看结果」！`,
    pulseTarget: 'transfer-submit',
    mood: 'cheering',
  };
}

export interface AdventureSmartCoachProps {
  gameId: AdventureGameId;
  companionId?: AnimalCompanionId;
  hasInitialHypothesis?: boolean;
  inspectedClueCount?: number;
  hasKeyEvidence?: boolean;
  sortedCount?: number;
  hasRevisedHypothesis?: boolean;
  hasChosenAction?: boolean;
  isSpotlightOn?: boolean;
  isCaseComplete?: boolean;
  boatExecutionPhase?: 'PLANNING' | 'RUNNING' | 'OBSERVED_RESULT';
  hasPredictedOutcome?: boolean;
  upstreamSluiceOpen?: boolean;
  downstreamSluiceOpen?: boolean;
  friendRoundNumber?: number;
  friendIsTerminal?: boolean;
  friendPausedVoluntarily?: boolean;
  friendIsSafetyActive?: boolean;
  transferChosenCount?: number;
  transferOutcomeShown?: boolean;
  transferTaskStatus?: string;
  onCoachChime?: () => void;
  className?: string;
}

const MOOD_BADGE_CLASS: Record<SmartCoachAdvice['mood'], string> = {
  curious: 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]',
  gentle: 'bg-[var(--qy-twilight-bg)] border-[var(--qy-twilight-border)] text-[var(--qy-twilight-ink)]',
  cheering: 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]',
  protective: 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)]',
};

export const AdventureSmartCoach: React.FC<AdventureSmartCoachProps> = ({
  gameId,
  companionId,
  hasInitialHypothesis,
  inspectedClueCount,
  hasKeyEvidence,
  sortedCount,
  hasRevisedHypothesis,
  hasChosenAction,
  isSpotlightOn,
  isCaseComplete,
  boatExecutionPhase,
  hasPredictedOutcome,
  upstreamSluiceOpen,
  downstreamSluiceOpen,
  friendRoundNumber,
  friendIsTerminal,
  friendPausedVoluntarily,
  friendIsSafetyActive,
  transferChosenCount,
  transferOutcomeShown,
  transferTaskStatus,
  onCoachChime,
  className = '',
}) => {
  const app = useOptionalApp();
  const reducedMotion = useReducedMotionFlag();
  const resolvedCompanionId: AnimalCompanionId =
    companionId ?? app?.personalization?.companionId ?? 'guoguo_squirrel';
  const companion =
    ANIMAL_COMPANIONS[resolvedCompanionId] ?? ANIMAL_COMPANIONS.guoguo_squirrel;
  const [cuePulsing, setCuePulsing] = useState(false);
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const advice = deriveAdventureSmartCoachAdvice({
    gameId,
    companionId: resolvedCompanionId,
    hasInitialHypothesis,
    inspectedClueCount,
    hasKeyEvidence,
    sortedCount,
    hasRevisedHypothesis,
    hasChosenAction,
    isSpotlightOn,
    isCaseComplete,
    boatExecutionPhase,
    hasPredictedOutcome,
    upstreamSluiceOpen,
    downstreamSluiceOpen,
    friendRoundNumber,
    friendIsTerminal,
    friendPausedVoluntarily,
    friendIsSafetyActive,
    transferChosenCount,
    transferOutcomeShown,
    transferTaskStatus,
  });

  const handleTriggerCue = () => {
    sounds.playDiscoveryChime?.();
    sounds.playClick();
    onCoachChime?.();
    if (!reducedMotion && typeof window !== 'undefined') {
      setCuePulsing(true);
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = window.setTimeout(() => {
        setCuePulsing(false);
      }, 650);
    }
  };

  return (
    <aside
      data-testid="adventure-smart-coach"
      data-game-id={gameId}
      data-companion-id={resolvedCompanionId}
      data-pulse-target={advice.pulseTarget ?? ''}
      data-mood={advice.mood}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className={`qy-paper-card qy-3d-book-stack ${COMPANION_AURA_CLASS_MAP[resolvedCompanionId]} flex flex-nowrap items-center gap-2.5 sm:gap-3 rounded-2xl border-2 border-[#C6A982]/80 px-3 py-2 min-h-[56px] min-w-0 ${
        cuePulsing && !reducedMotion ? 'qy-3d-coach-pulse' : ''
      } ${className}`.trim()}
    >
      <span className="qy-3d-standee inline-flex shrink-0">
        <CompanionAvatarSvg companionId={resolvedCompanionId} className="w-10 h-10 sm:w-12 sm:h-12 shrink-0" />
      </span>

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="qy-storybook-nameplate text-xs font-extrabold px-2.5 py-0.5">
            {companion.name}陪你想
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-black ${MOOD_BADGE_CLASS[advice.mood]}`}
          >
            {advice.stepTag}
          </span>
        </div>
        <p className="text-xs sm:text-sm leading-snug font-medium text-[var(--qy-ink)] break-words">
          {advice.message}
        </p>
      </div>

      <button
        type="button"
        onClick={handleTriggerCue}
        aria-label={`听${companion.name}的提示音效`}
        className="qy-3d-clay-pill min-w-[56px] min-h-[56px] shrink-0 rounded-xl border border-[#C6A982]/75 bg-[#FAF7F0] hover:bg-[#F3ECE0] text-[var(--qy-ochre-ink)] flex items-center justify-center cursor-pointer focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none"
      >
        <Volume2 className="w-5 h-5" aria-hidden="true" />
      </button>
    </aside>
  );
};
