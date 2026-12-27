import React, { useEffect, useState, useRef } from 'react';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Volume2,
  CheckCircle2,
  X,
  Eye,
  Footprints,
  Heart,
  ShieldAlert,
  PauseCircle,
  RotateCcw,
  Compass,
} from 'lucide-react';
import { recordLandmarkCompanionEcho } from '../../../domain/companions/companionEchoHelper';
import { sounds } from '../../../utils/sound';
import {
  speechNarrator,
  COMPANION_TO_VOICE_PROFILE,
  VOICE_PROFILES,
  CompanionVoiceId,
  EmotionProsodyTone,
  KaraokeSyncState,
} from '../../../utils/speech';
import { useApp } from '../../../context/AppContext';
import { ANIMAL_COMPANIONS } from '../../../domain/personalization';
import { COMPANION_AURA_CLASS_MAP } from '../../../domain/companions/CompanionIdentity';
import { TRANSITION_FIXED_VOICE_LINES } from '../../../domain/transition/transitionExperienceEngine';
import { LivingStorybookStageOverlay } from '../../../visual-v2/LivingStorybookStageOverlay';
import { LANDMARK_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import { CompanionAvatarSvg } from '../CompanionIcons';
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

const BREAKER_STEPS = ['pick', 'fen', 'tong', 'ze', 'complete'] as const;

const BREAKER_RIVER_HOP_CELEBRATE_LINE =
  '一步一步踩着发光踏脚石，我们稳稳跳过小溪到对岸啦！';

const BREAKER_COMPANION_ORDER: CompanionVoiceId[] = [
  'guoguo_squirrel',
  'beibei_otter',
  'tiantian_raccoon',
  'qiqi_deer',
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export type BreakerTransitionSubBranchId =
  | 'sub_dual_attachment'
  | 'sub_loyalty_conflict'
  | 'sub_specific_concern'
  | 'sub_ordinary_transition';

export interface BreakerActionItem {
  id: string;
  badge: string;
  text: string;
  type: 'calm' | 'connect' | 'action' | 'boundary' | 'safety';
  isSafetyAction?: boolean;
}

export interface BreakerStageContent {
  subId?: BreakerTransitionSubBranchId;
  shortLabel: string;
  subtitle: string;
  stoneHeadline: string;
  entrySpeech: string;
  fenItems: {
    fact: string;
    feeling: string;
    guess: string;
    guessCategoryLabel: '脑中疑问或想法' | '未证实猜测' | '未证实的脑中猜测' | '任务切片想法';
  };
  tongPerspective: {
    lensName: string;
    frontStuckPoint: string;
    shiftContent: string;
    silverLining: string;
    tongSpeech: string;
  };
  availableActions: BreakerActionItem[];
}

interface DifficultyPreset {
  id: string;
  title: string;
  tag: string;
  desc: string;
  defaultContent: BreakerStageContent;
  subBranches?: Record<BreakerTransitionSubBranchId, BreakerStageContent>;
}

/**
 * 大困难拆解台固定语音台词表（用于 4 角色预合成神经语音与测试校验）
 */
export const BREAKER_FIXED_VOICE_LINES = {
  ENTRY_GREETING:
    '欢迎来到大困难拆解台！遇到手头事多或心里打结的时候，我们可以先看清事实和感受，换个镜头看一看，再挑一两块舒服的小踏脚石。',
  TRANSITION_DUAL_ENTRY:
    '出门小住或去另一边时，同时想念家人和期待新去处是很自然的事。不需要二选一，也不必勉强拥抱或写信。',
  TRANSITION_LOYALTY_ENTRY:
    '你在这边玩得开心是真实发生的事实，担心另一边大人难过只是心里的猜测。大人的情绪由大人负责，你也不需要违心说两边一模一样习惯。',
  TRANSITION_SPECIFIC_ENTRY:
    '如果对出门小住有具体担忧，我们先查清是日程不明、环境不习惯，还是暂时说不清楚。要是遇到有人凶你或伤害你，立刻启动安全护盾找信任的大人！',
  TRANSITION_ORDINARY_ENTRY:
    '今天出门去小住心情挺轻松，没有任何害怕！我们不需要做心理安抚，只要把收拾日常物品拆成两三个轻快的小动作就能出发。',
  COMPLETE_SPEECH:
    '你把原本乱糟糟的大石头拆成了清楚的小踏脚石！按自己舒服的步子迈出这一小步就很棒啦。',
  PAUSE_SPEECH:
    '你选择了先停下来休息一会儿。不用勉强马上做决定，什么时候想继续都可以。',
} as const;

const TRANSITION_SUB_BRANCHES: Record<BreakerTransitionSubBranchId, BreakerStageContent> = {
  sub_dual_attachment: {
    subId: 'sub_dual_attachment',
    shortLabel: '双向不舍',
    subtitle: '两边都记挂 · 不二选一',
    stoneHeadline: '两边都有记挂的事，不想二选一',
    entrySpeech: BREAKER_FIXED_VOICE_LINES.TRANSITION_DUAL_ENTRY,
    fenItems: {
      fact: '已知事实：我要出门去小住几天，两边都有我熟悉或记挂的家人和事物。',
      feeling:
        '多种感受共存：既舍不得现在的照护者，也期待即将到访的地方；或者现在只想安安静静待一会儿，不想马上笑。',
      guess:
        '脑中疑问：“我是不是必须只选一边喜欢？出门时是不是非要拥抱、写信或假装很开心？”',
      guessCategoryLabel: '脑中疑问或想法',
    },
    tongPerspective: {
      lensName: '双星共存镜（允许两种心意同时存在）',
      frontStuckPoint: '以为只能在两个地方里二选一，或者以为不拥抱、不写信就不懂事。',
      shiftContent:
        '想念这边和期待那边可以同时装在心里，从来不需要二选一！告别方式也由我自己定，不想拥抱或不想写信完全没问题。',
      silverLining:
        '按自己舒服的慢步子过渡，既留住了对这边的记挂，也保留了去那边的期待。',
      tongSpeech: BREAKER_FIXED_VOICE_LINES.TRANSITION_DUAL_ENTRY,
    },
    availableActions: [
      {
        id: 'act-th-dual-1',
        badge: '双星同亮',
        text: '把两颗想念星同时揣进口袋，不需要二选一',
        type: 'connect',
      },
      {
        id: 'act-th-dual-2',
        badge: '身体边界',
        text: '今天不想拥抱也不写信，轻轻点头安静过桥',
        type: 'boundary',
      },
      {
        id: 'act-th-dual-3',
        badge: '慢步过渡',
        text: '踩着慢步石，先在原地安静坐五分钟再出发',
        type: 'calm',
      },
      {
        id: 'act-th-dual-4',
        badge: '轻巧告别',
        text: '和身边大人轻轻碰碰小拳头说“过几天见”',
        type: 'action',
      },
    ],
  },
  sub_loyalty_conflict: {
    subId: 'sub_loyalty_conflict',
    shortLabel: '忠诚冲突',
    subtitle: '分清真事与大人猜测',
    stoneHeadline: '在这边玩得开心，却担心另一边大人难过',
    entrySpeech: BREAKER_FIXED_VOICE_LINES.TRANSITION_LOYALTY_ENTRY,
    fenItems: {
      fact: '已知事实：我今天在这边搭积木、玩游戏笑了，度过了开心的一下午。',
      feeling:
        '真实感受：心里像夹心饼干一样有点拧巴；或者发现自己对两个地方的习惯程度、喜欢程度不一样。',
      guess:
        '[未证实猜测] “另一边的大人现在一定在家里偷偷伤心，觉得我不爱他了。”（这是猜测，不是已证实的事实）',
      guessCategoryLabel: '未证实猜测',
    },
    tongPerspective: {
      lensName: '事实分界镜 & 责任小围栏',
      frontStuckPoint:
        '把对大人心情的猜测当成了确定事实，或者被夹在两边大人中间当传话筒。',
      shiftContent:
        '我今天玩得开心是真实事实，另一边大人会不会难过只是心里的猜测！大人的情绪和大人之间的事归大人负责，不由小孩承担。',
      silverLining:
        '没有人规定必须说“两边一模一样好”——喜欢一边多一点，或者对另一边不太喜欢、还不习惯，都是诚实自然的感受。',
      tongSpeech: BREAKER_FIXED_VOICE_LINES.TRANSITION_LOYALTY_ENTRY,
    },
    availableActions: [
      {
        id: 'act-th-loy-1',
        badge: '分清责任',
        text: '把大人的心情放回大人圈，允许自己安心玩耍',
        type: 'boundary',
      },
      {
        id: 'act-th-loy-2',
        badge: '拒绝传话',
        text: '立起责任小围栏：“大人的事请你们在手机上说，我不当传话筒”',
        type: 'boundary',
      },
      {
        id: 'act-th-loy-3',
        badge: '诚实感受',
        text: '保留真实感受：不强迫自己说“两边一模一样好”',
        type: 'calm',
      },
      {
        id: 'act-th-loy-4',
        badge: '区分事实',
        text: '把“大人一定在伤心”放进未证实猜测云，不替大人操心',
        type: 'action',
      },
    ],
  },
  sub_specific_concern: {
    subId: 'sub_specific_concern',
    shortLabel: '具体担忧',
    subtitle: '先查原因 · 安全优先',
    stoneHeadline: '出门小住前有具体担忧，或者暂时说不清楚',
    entrySpeech: BREAKER_FIXED_VOICE_LINES.TRANSITION_SPECIFIC_ENTRY,
    fenItems: {
      fact: '已知事实：出门小住前心里有具体挂念的事（可能是日程不明、新环境不习惯、暂时说不清，或担心某个具体的人/行为）。',
      feeling:
        '真实感受：胸口有点闷，脑子里有一串小问号；也允许现在找不到词说、不想回答。',
      guess:
        '脑中疑问：“不知道去住几天、谁来接我，或者那边枕头/规矩不习惯怎么办？”',
      guessCategoryLabel: '脑中疑问或想法',
    },
    tongPerspective: {
      lensName: '原因路标镜 & 安全保护护盾',
      frontStuckPoint:
        '如果不先查清具体原因就盲目塞玩偶或深呼吸，真正卡住的问题还是没解决。',
      shiftContent:
        '先查清具体原因：日程不明就看日历路标，环境不熟就带习惯卡，说不清就先安静休息；若遇到有人凶我、打人或伤害行为，绝不用普通出行安抚仪式应付！',
      silverLining:
        '任何时候身体安全排第一：涉及具体伤害时立即停用普通书包与拥抱仪式，直接找信任的大人或老师保护我！',
      tongSpeech: BREAKER_FIXED_VOICE_LINES.TRANSITION_SPECIFIC_ENTRY,
    },
    availableActions: [
      {
        id: 'act-th-spec-1',
        badge: '核实日程',
        text: '点亮日程路标：向大人问清去住几天、谁来接我',
        type: 'action',
      },
      {
        id: 'act-th-spec-2',
        badge: '环境过渡',
        text: '带上一张小习惯卡或熟悉小夜灯，适应不同环境',
        type: 'action',
      },
      {
        id: 'act-th-spec-3',
        badge: '暂不回答',
        text: '现在说不清楚原因，先在安静长椅上坐会儿不回答',
        type: 'calm',
      },
      {
        id: 'act-th-spec-4',
        badge: '安全护盾',
        text: '若涉及具体伤害行为：停用普通出行仪式，立即向信任的大人或老师求助',
        type: 'safety',
        isSafetyAction: true,
      },
    ],
  },
  sub_ordinary_transition: {
    subId: 'sub_ordinary_transition',
    shortLabel: '轻松日常',
    subtitle: '平常出发 · 分步理物',
    stoneHeadline: '心情轻松出门小住，只需分步理好日常物品',
    entrySpeech: BREAKER_FIXED_VOICE_LINES.TRANSITION_ORDINARY_ENTRY,
    fenItems: {
      fact: '已知事实：今天要出门小住两天，桌上有画画本、小足球和水壶要收进书包。',
      feeling:
        '平稳日常感受：全身松松的，心情平平常常挺轻松，没有任何害怕，只是看一桌子东西不知先拿哪件。',
      guess:
        '任务切片想法：“一下子看整桌东西有点多，分成两三件小事就轻轻松松啦！”',
      guessCategoryLabel: '任务切片想法',
    },
    tongPerspective: {
      lensName: '轻松日常分步镜（无需焦虑安抚）',
      frontStuckPoint: '桌上的画本、水壶和玩具摆在一起，不知道先装哪一样。',
      shiftContent:
        '很多时候出门小住就像平时去公园一样，是一件普通又顺畅的日常小事，根本不需要启动焦虑安抚！',
      silverLining:
        '把整桌东西拆成「装画本 → 装水壶 → 穿鞋出发」三个小动作，一分钟就能开心出门。',
      tongSpeech: BREAKER_FIXED_VOICE_LINES.TRANSITION_ORDINARY_ENTRY,
    },
    availableActions: [
      {
        id: 'act-th-ord-1',
        badge: '日常第1步',
        text: '把日常爱玩的画画本或小足球放进书包',
        type: 'action',
      },
      {
        id: 'act-th-ord-2',
        badge: '日常第2步',
        text: '把自己的小水壶放进书包侧袋',
        type: 'action',
      },
      {
        id: 'act-th-ord-3',
        badge: '日常第3步',
        text: '背起小书包，轻快走过小桥出发',
        type: 'action',
      },
      {
        id: 'act-th-ord-4',
        badge: '自然日常',
        text: '今天什么额外安抚仪式都不做，像平时出门一样自然过去',
        type: 'calm',
      },
    ],
  },
};

export const PRESET_DIFFICULTIES: DifficultyPreset[] = [
  {
    id: 'diff-blocks-broken',
    title: '辛辛苦苦搭的积木城堡塌了',
    tag: '挫折拆解 · 分清故意与意外',
    desc: '搭了一下午的高塔被小伙伴不小心撞塌了，气得想大喊大叫摔东西。',
    defaultContent: {
      shortLabel: '积木塌了',
      subtitle: '分清事实与怒火 · 重新开局',
      stoneHeadline: '辛辛苦苦搭的积木城堡塌了',
      entrySpeech:
        '积木城堡倒了确实很让人心疼！我们先看清地板上的事实、手握紧的感受，还有脑子里是不是在猜对方故意害你。',
      fenItems: {
        fact: '已知事实：积木散在地板上了，塔倒了（看得见的客观事实）。',
        feeling: '身体感受：脸热热的，双手握紧成小拳头，好气好气。',
        guess:
          '[未证实猜测] “他肯定是存心跟我过不去、想看我哭”（脑子里的怀疑猜测）。',
        guessCategoryLabel: '未证实的脑中猜测',
      },
      tongPerspective: {
        lensName: '小伙伴的眼睛 & 创造力新镜头',
        frontStuckPoint: '觉得整座城堡全完了，而且认定对方是故意捣乱的大坏蛋。',
        shiftContent:
          '他刚才在追滚远的小球，没看清脚下，现在也吓得呆在原地不知所措。',
        silverLining:
          '不用一口气重搭整座大城，先挑 3 块底座积木，还能改造成更酷的宇宙飞船！',
        tongSpeech:
          '换个镜头看：对方刚才在追小球没看路，不是故意针对你。我们不用一口气搭完大城堡，先找三块底座积木就能重新开始！',
      },
      availableActions: [
        {
          id: 'act-5',
          badge: '身体降温',
          text: '按下暂停键：双手抱在胸前退后两步，等火苗变小',
          type: 'calm',
        },
        {
          id: 'act-6',
          badge: '清楚表达',
          text: '用坚定的话表达边界：“我不喜欢你撞倒我的积木，下次请看路”',
          type: 'boundary',
        },
        {
          id: 'act-7',
          badge: '微小起步',
          text: '先只挑出 3 块蓝色长积木拼好飞船底座',
          type: 'action',
        },
        {
          id: 'act-8',
          badge: '合作重建',
          text: '请小伙伴帮忙递积木，一起搭一艘新飞船',
          type: 'connect',
        },
      ],
    },
  },
  {
    id: 'diff-friend-ask',
    title: '同学好奇问：“今天怎么不是爸爸/妈妈来接你呀？”',
    tag: '社交边界 · 隐私自己做主',
    desc: '放学时别的小朋友随口问了一句家里接送或作息，心里突然纠结不知道该说多少。',
    defaultContent: {
      shortLabel: '同伴追问',
      subtitle: '守住隐私边界 · 想说多少自己定',
      stoneHeadline: '同学好奇问：“今天怎么不是爸爸/妈妈来接你呀？”',
      entrySpeech:
        '同学随口问家里事的时候，你拥有隐私决定权：想简单答一句、想礼貌换话题，或者不想回答都可以！',
      fenItems: {
        fact: '已知事实：放学时同学随口问了一句关于家里接送的话。',
        feeling: '身体感受：胸口轻轻缩了一下，不知道该不该把家里的事全说出来。',
        guess:
          '[未证实猜测] “我是不是必须把大人的事全讲清楚，不然别人会觉得我奇怪？”',
        guessCategoryLabel: '未证实的脑中猜测',
      },
      tongPerspective: {
        lensName: '天上的眼睛 & 隐私盾牌镜',
        frontStuckPoint: '以为别人问什么就必须回答什么，心里很有压力。',
        shiftContent:
          '同学多半只是随口好奇，就像问“今天吃什么点心”一样；而且家里的私事本来就归我自己决定说不说。',
        silverLining:
          '用一句简短的话回应或直接去玩滑梯，既礼貌又守住了自己的舒服边界！',
        tongSpeech:
          '家里的事由你自己做主说多少！你可以简短回答一句，也可以礼貌说先去玩滑梯。',
      },
      availableActions: [
        {
          id: 'act-9',
          badge: '轻描淡写',
          text: '简短回应一句：“今天是外婆/妈妈来接我，我们约好去逛逛”',
          type: 'action',
        },
        {
          id: 'act-10',
          badge: '礼貌边界',
          text: '温和守住边界：“这是我们家的事，我想先去玩滑梯啦”',
          type: 'boundary',
        },
        {
          id: 'act-11',
          badge: '转移注意',
          text: '牵起接我的大人的手，聊聊今晚吃什么好吃的',
          type: 'connect',
        },
        {
          id: 'act-12',
          badge: '寻求支持',
          text: '如果有人一直追问起哄，直接转身告诉信任的老师',
          type: 'safety',
          isSafetyAction: true,
        },
      ],
    },
  },
  {
    id: 'diff-two-homes',
    title: '要去长辈家或另一边小住几天，手头或心里有不同头绪',
    tag: '多维拆解 · 出行小住过渡',
    desc: '可能两边都想念、可能担心大人心情、可能有具体问题想弄明白，也可能是平平常常想分步理好日常物品。',
    defaultContent: TRANSITION_SUB_BRANCHES.sub_dual_attachment,
    subBranches: TRANSITION_SUB_BRANCHES,
  },
];

export const DifficultyBreakerModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { unlockMedal, personalization, updatePersonalization } = useApp();

  const [selectedPresetId, setSelectedPresetId] = useState<string>('diff-blocks-broken');
  const [transitionSubId, setTransitionSubId] =
    useState<BreakerTransitionSubBranchId>('sub_dual_attachment');
  const [currentStep, setCurrentStep] = useState<'pick' | 'fen' | 'tong' | 'ze' | 'complete'>(
    'pick'
  );

  // Step 1: 分 (revealed parts)
  const [fenRevealed, setFenRevealed] = useState<{
    fact: boolean;
    feeling: boolean;
    guess: boolean;
  }>({
    fact: false,
    feeling: false,
    guess: false,
  });

  // Step 2: 通 (lens flipped)
  const [isCoinFlipped, setIsCoinFlipped] = useState<boolean>(false);

  // Step 3: 择 (3 stepping stones slots + voluntary pause)
  const [steppingStones, setSteppingStones] = useState<Array<BreakerActionItem | null>>([
    null,
    null,
    null,
  ]);
  const [pausedVoluntarily, setPausedVoluntarily] = useState<boolean>(false);
  const [isHarmSafetyActive, setIsHarmSafetyActive] = useState<boolean>(false);
  const isHarmShieldAction = (action: BreakerActionItem) => action.id === 'act-th-spec-4';

  const [isSpeaking, setIsSpeaking] = useState<boolean>(speechNarrator.getSpeaking());
  const [karaoke, setKaraoke] = useState<KaraokeSyncState>(speechNarrator.getKaraokeState());
  const [lastSpokenText, setLastSpokenText] = useState<string>(
    BREAKER_FIXED_VOICE_LINES.ENTRY_GREETING
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const [riverHopStage, setRiverHopStage] = useState<0 | 1 | 2 | 3 | 4>(0);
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
    pageKey: currentStep
  });

  const activeCompanion =
    ANIMAL_COMPANIONS[personalization.companionId] || ANIMAL_COMPANIONS.guoguo_squirrel;
  const activeVoiceProfileId =
    COMPANION_TO_VOICE_PROFILE[activeCompanion.id as CompanionVoiceId] || 'playful-buddy';
  const activeVoiceCfg = VOICE_PROFILES[activeVoiceProfileId];

  const activePreset =
    PRESET_DIFFICULTIES.find((p) => p.id === selectedPresetId) || PRESET_DIFFICULTIES[0];

  const activeContent: BreakerStageContent =
    activePreset.id === 'diff-two-homes' && activePreset.subBranches
      ? activePreset.subBranches[transitionSubId]
      : activePreset.defaultContent;

  useEffect(() => {
    const unsubscribe = speechNarrator.subscribe(() => {
      setIsSpeaking(speechNarrator.getSpeaking());
      setKaraoke(speechNarrator.getKaraokeState());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setRiverHopStage(0);
      setIsHarmSafetyActive(false);
      setDioramaPointer({ stageId: null, x: 0, y: 0, sx: 50, sy: 35 });
      return;
    }
    speechNarrator.syncWithCompanion(activeCompanion.id);
    setLastSpokenText(BREAKER_FIXED_VOICE_LINES.ENTRY_GREETING);
    speechNarrator.speak(BREAKER_FIXED_VOICE_LINES.ENTRY_GREETING, undefined, undefined, {
      speakerId: activeCompanion.id,
      sceneId: 'difficulty_breaker',
      emotionTone: 'gentle-inquiry',
    });
  }, [isOpen]);

  const resetStagePointer = () => {
    setDioramaPointer((prev) =>
      prev.stageId === null && prev.x === 0 && prev.y === 0
        ? prev
        : { stageId: null, x: 0, y: 0, sx: 50, sy: 35 }
    );
  };

  useEffect(() => {
    if (reducedMotion) {
      resetStagePointer();
    }
  }, [reducedMotion]);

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

  const speakWithCompanion = (
    text: string,
    tone: EmotionProsodyTone = 'warm-dual-empathy'
  ) => {
    setLastSpokenText(text);
    speechNarrator.speak(text, undefined, undefined, {
      speakerId: activeCompanion.id,
      sceneId: 'difficulty_breaker',
      emotionTone: tone,
    });
  };

  const handleSwitchCompanionInline = (nextCompanionId: CompanionVoiceId) => {
    updatePersonalization({ companionId: nextCompanionId });
    speechNarrator.switchCompanion(nextCompanionId);
  };

  const resetBreakerScenarioProgressToFen = () => {
    setFenRevealed({ fact: false, feeling: false, guess: false });
    setIsCoinFlipped(false);
    setSteppingStones([null, null, null]);
    setPausedVoluntarily(false);
    setIsHarmSafetyActive(false);
    setRiverHopStage(0);
    setCurrentStep('fen');
  };

  const handlePickPreset = (presetId: string, subBranchOverride?: BreakerTransitionSubBranchId) => {
    sounds.playClick();
    setSelectedPresetId(presetId);
    const targetSub = subBranchOverride || transitionSubId;
    if (subBranchOverride) {
      setTransitionSubId(subBranchOverride);
    }
    resetBreakerScenarioProgressToFen();

    const presetObj = PRESET_DIFFICULTIES.find((p) => p.id === presetId) || PRESET_DIFFICULTIES[0];
    const stageObj =
      presetObj.id === 'diff-two-homes' && presetObj.subBranches
        ? presetObj.subBranches[targetSub]
        : presetObj.defaultContent;
    speakWithCompanion(stageObj.entrySpeech, 'warm-dual-empathy');
  };

  const handleSwitchTransitionSubBranch = (subId: BreakerTransitionSubBranchId) => {
    sounds.playClick();
    setTransitionSubId(subId);
    resetBreakerScenarioProgressToFen();
    const subContent = TRANSITION_SUB_BRANCHES[subId];
    speakWithCompanion(
      subContent.entrySpeech,
      subId === 'sub_ordinary_transition'
        ? 'light-everyday'
        : subId === 'sub_specific_concern'
          ? 'protective-safety'
          : 'warm-dual-empathy'
    );
  };

  const handleToggleFenPiece = (piece: 'fact' | 'feeling' | 'guess') => {
    sounds.playWoodLatch?.();
    sounds.playBell?.();
    setFenRevealed((prev) => {
      const nextVal = !prev[piece];
      if (nextVal) {
        speakWithCompanion(
          activeContent.fenItems[piece],
          piece === 'fact' ? 'calm-fact-clarity' : 'warm-dual-empathy'
        );
      }
      return { ...prev, [piece]: nextVal };
    });
  };

  const crackedCrystalCount = [fenRevealed.fact, fenRevealed.feeling, fenRevealed.guess].filter(
    Boolean
  ).length;

  const handleHopRiverStep = (targetStage?: 0 | 1 | 2 | 3 | 4) => {
    sounds.playWoodLatch?.();
    const nextStage: 0 | 1 | 2 | 3 | 4 =
      typeof targetStage === 'number'
        ? targetStage
        : riverHopStage >= 4
          ? 0
          : ((riverHopStage + 1) as 0 | 1 | 2 | 3 | 4);
    setRiverHopStage(nextStage);
    if (nextStage > 0) recordLandmarkCompanionEcho({
      placeId: 'breaker',
      childChoiceSummary: nextStage === 4 ? '在拆解台跳到了绘本小溪对岸' : `在拆解台踩上了第${nextStage}块踏脚石`,
      companionReactionText: nextStage === 4 ? '刚才我们跳到了小溪对岸。现实里的小步子也可以慢慢来。' : '刚才我们踩上了一块踏脚石，下一步可以慢慢来。',
      eventStage: nextStage === 4 ? 'COMPLETED_OBSERVED' : 'ARRANGED_OR_STARTED',
    });
    if (nextStage === 4) {
      sounds.playLanternGlow?.();
      speakWithCompanion(BREAKER_RIVER_HOP_CELEBRATE_LINE, 'light-everyday');
    }
  };

  const renderRiverHopStage = () => {
    const hopPercents = [9, 30, 50, 70, 91] as const;
    return (
      <div
        data-testid="breaker-river-hop-stage"
        data-3d-stage="true"
        data-diorama-depth="deep"
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        data-hop-position={String(riverHopStage)}
        data-reached-bank={riverHopStage === 4 ? 'true' : 'false'}
        onPointerDown={(e) => handleStagePointer('river-hop', 4, e)}
        onPointerMove={(e) => handleStagePointer('river-hop', 4, e)}
        onPointerUp={resetStagePointer}
        onPointerCancel={resetStagePointer}
        onPointerLeave={resetStagePointer}
        className="qy-glass-wood qy-3d-diorama-stage touch-pan-y overflow-hidden p-3.5 rounded-2xl border-2 border-[#8EB296] text-left shadow-2xs"
      >
        <div className="qy-3d-diorama-plane relative space-y-3" style={getPlaneStyle('river-hop')}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            <div className="qy-3d-specular" style={getSpecularStyle('river-hop')} />
          </div>

          <div className="qy-3d-foreground relative z-10 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h4 className="text-xs sm:text-sm font-black text-[#254A33] flex items-center gap-1.5">
                <Footprints className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                <span>小溪发光踏脚石 · 一步步跳过河</span>
              </h4>
              <p className="text-xs text-[#5B5248] font-medium mt-0.5">
                点按钮陪{activeCompanion.name}从左岸踩过三块发光踏脚石，稳稳跳上对岸草坡
              </p>
            </div>

            <button
              type="button"
              data-testid="breaker-river-hop-btn"
              onClick={() => handleHopRiverStep()}
              className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-2 rounded-2xl bg-[#3B6E4C] hover:bg-[#2F593D] text-[#FAF7F0] border border-[#254A33] text-xs sm:text-sm font-black cursor-pointer transition-colors motion-reduce:transition-none shrink-0"
            >
              {riverHopStage < 4
                ? `🐾 跳下一步踏脚石（${riverHopStage}/4）`
                : '🎉 已跳到对岸 · 再跳一次踏脚石'}
            </button>
          </div>

          {/* 小溪左岸 → 溪流木闸门与三块发光踏脚石 → 右岸庆贺草坡 */}
          <div className="qy-3d-midground relative z-10 flex flex-col sm:flex-row items-stretch gap-2.5">
            <div className="qy-3d-book-stack w-24 sm:w-28 rounded-2xl bg-[#FAF7F0] border border-[#8AAEC3]/75 p-1.5 flex flex-col items-center justify-center shrink-0 shadow-2xs">
              <img
                src="/visual-v2/storybook-v4/props/river_sluice_gate.webp"
                alt="溪流木闸门"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fallbackApplied === 'true') return;
                  img.dataset.fallbackApplied = 'true';
                  img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                }}
                className="qy-3d-standee w-16 h-16 object-contain"
              />
              <span className="text-xs font-black text-[#234358] mt-0.5">溪畔木闸门</span>
            </div>
            <div className="relative flex-1 h-24 rounded-2xl overflow-hidden bg-linear-to-r from-[#EBF2EA] via-[#DCEBF2] to-[#F8F0DF] border border-[#8AAEC3]/80 px-2">
            <svg
              viewBox="0 0 360 96"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full select-none pointer-events-none"
            >
              {/* 左岸草坡 */}
              <path d="M 0 38 Q 42 34 56 96 L 0 96 Z" fill="#CDE3D0" stroke="#3B6E4C" strokeWidth="1.8" />
              {/* 溪流波纹 */}
              <path d="M 64 72 Q 120 64 180 72 T 296 72" fill="none" stroke="#FAF7F0" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
              {/* 三块发光踏脚石 */}
              {[1, 2, 3].map((stoneNum) => {
                const cx = stoneNum === 1 ? 108 : stoneNum === 2 ? 180 : 252;
                const isLit = riverHopStage >= stoneNum;
                return (
                  <g key={stoneNum}>
                    {isLit ? (
                      <ellipse cx={cx} cy="68" rx="40" ry="16" fill="#F0D59B" opacity="0.55" />
                    ) : null}
                    <ellipse
                      cx={cx}
                      cy="68"
                      rx="34"
                      ry="15"
                      fill={isLit ? '#F8F0DF' : '#EFECE5'}
                      stroke={isLit ? '#C2813B' : '#8AAEC3'}
                      strokeWidth="2.4"
                    />
                    <text
                      x={cx}
                      y="74"
                      textAnchor="middle"
                      fontSize="16"
                      fontWeight="900"
                      fill={isLit ? '#5A3F1B' : '#463E35'}
                    >
                      石 {stoneNum}
                    </text>
                  </g>
                );
              })}
              {/* 右岸庆贺草坡 */}
              <path d="M 360 34 Q 318 32 304 96 L 360 96 Z" fill="#F3DFB4" stroke="#C2813B" strokeWidth="1.8" />
            </svg>

            {/* 当前陪伴角色真实头像跳跃定位 */}
            <img
              data-testid="breaker-river-hop-avatar"
              src={`/visual-v2/storybook-v3/companions/avatar_${activeCompanion.id}.webp`}
              alt={`${activeCompanion.name}跳过发光踏脚石`}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.fallbackApplied === 'true') return;
                img.dataset.fallbackApplied = 'true';
                img.src = '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';
              }}
              style={{ left: `${hopPercents[riverHopStage]}%` }}
              className="qy-3d-standee absolute top-2 -translate-x-1/2 w-12 h-12 rounded-full object-contain bg-[#FAF7F0] border-2 border-[#C2813B] p-0.5 shadow-sm transition-all duration-300 motion-reduce:transition-none z-10"
            />

            <div className="absolute bottom-1.5 inset-x-3 flex items-center justify-between text-xs font-black pointer-events-none">
              <span className="text-[#254A33]">🌿 左岸出发</span>
              <span className="text-[#5A3F1B]">
                {riverHopStage === 4 ? '🌟 对岸欢呼岸' : '🌻 对岸草坡'}
              </span>
            </div>
            </div>
          </div>

          {/* 可直接点选任一踏脚石或对岸的 56px+ 物理按压触控按钮栏 */}
          <div className="qy-3d-foreground relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([1, 2, 3] as const).map((stoneNum) => {
              const isVisited = riverHopStage >= stoneNum;
              const slotStone = steppingStones[stoneNum - 1];
              return (
                <button
                  key={stoneNum}
                  type="button"
                  data-testid={`breaker-hop-stone-${stoneNum}`}
                  aria-pressed={riverHopStage === stoneNum}
                  onClick={() => handleHopRiverStep(stoneNum)}
                  className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 px-3 py-2 rounded-xl border text-xs font-black cursor-pointer transition-all motion-reduce:transition-none ${
                    isVisited
                      ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B] ring-1 ring-[#CFA66B]/60'
                      : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:border-[#8EB296]'
                  }`}
                >
                  ✨ 踏脚石 {stoneNum}
                  {slotStone ? ` · ${slotStone.badge}` : ''}
                </button>
              );
            })}
            <button
              type="button"
              data-testid="breaker-hop-bank-btn"
              aria-pressed={riverHopStage === 4}
              onClick={() => handleHopRiverStep(4)}
              className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2.5 py-2 rounded-xl border text-xs font-black cursor-pointer transition-colors motion-reduce:transition-none ${
                riverHopStage === 4
                  ? 'bg-[#EBF2EA] border-[#3B6E4C] text-[#254A33]'
                  : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:border-[#3B6E4C]'
              }`}
            >
              🎉 跳上对岸庆贺
            </button>
          </div>

          {riverHopStage === 4 ? (
            <div
              data-testid="breaker-river-hop-celebration"
              role="status"
              className="p-3 rounded-xl bg-[#EBF2EA] border border-[#8EB296] text-xs sm:text-sm font-black text-[#254A33]"
            >
              🎉 {activeCompanion.name}陪你踩着发光踏脚石稳稳过河啦！按自己舒服的小步子前进真棒！
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  const handlePlaceAction = (action: BreakerActionItem, slotIndex?: number) => {
    if (isHarmSafetyActive && !isHarmShieldAction(action)) {
      return;
    }
    sounds.playScaleClink();
    setPausedVoluntarily(false);
    if (isHarmShieldAction(action)) {
      setIsHarmSafetyActive(true);
      setSteppingStones([action, null, null]);
      speakWithCompanion(action.text, 'protective-safety');
      return;
    }
    setSteppingStones((prev) => {
      const next = [...prev];
      if (typeof slotIndex === 'number') {
        next[slotIndex] = action;
      } else {
        const firstEmpty = next.findIndex((item) => item === null);
        if (firstEmpty !== -1) {
          next[firstEmpty] = action;
        } else {
          next[2] = action;
        }
      }
      return next;
    });
    speakWithCompanion(
      action.text,
      action.isSafetyAction ? 'protective-safety' : 'light-everyday'
    );
  };

  const handleRemoveStone = (index: number) => {
    if (isHarmSafetyActive) {
      return;
    }
    sounds.playClick();
    setSteppingStones((prev) => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
  };

  const placedStonesCount = steppingStones.filter(Boolean).length;
  // 允许孩子选 1~3 个踏脚石即可完成，不强迫必须凑满多步
  const isStep3Ready = placedStonesCount >= 1;

  const activeSubtitleText =
    isSpeaking && karaoke.fullText ? karaoke.fullText : lastSpokenText;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="大困难拆解台"
      data-testid="difficulty-breaker-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto"
    >
      <div
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        className="qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal border-2 border-[#8EB296] rounded-[32px] max-w-3xl w-full shadow-2xl relative my-auto text-[#2A2622] max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* ================= 顶部固定标题与关闭按钮（Row 1 + Row 2 防孤字/防挤压） ================= */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3 border-b border-[#8EB296]/30 bg-[#FAF7F0]/90">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="qy-3d-standee w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#EBF2EA] border border-[#8EB296] flex items-center justify-center shadow-inner shrink-0 p-1 sm:p-1.5">
              <svg viewBox="0 0 56 56" className="w-full h-full" aria-hidden="true">
                {/* 魔法木槌与三颗发光踏脚晶石 */}
                <rect
                  x="24"
                  y="22"
                  width="7"
                  height="26"
                  rx="3.5"
                  transform="rotate(-35 27 35)"
                  fill="#7A5423"
                />
                <rect
                  x="10"
                  y="10"
                  width="26"
                  height="14"
                  rx="4"
                  transform="rotate(-35 23 17)"
                  fill="#E2B96F"
                  stroke="#5A3F1B"
                  strokeWidth="2.2"
                />
                <circle cx="14" cy="44" r="5" fill="#8EB296" stroke="#254A33" strokeWidth="1.8" />
                <circle cx="28" cy="46" r="5" fill="#C98E80" stroke="#6D342B" strokeWidth="1.8" />
                <circle cx="42" cy="42" r="5" fill="#8AAEC3" stroke="#234358" strokeWidth="1.8" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <span
                data-testid="v2-breaker-header-pinyin"
                className="text-xs font-bold text-[#3B6E4C] tracking-wide block leading-none mb-0.5 truncate"
              >
                {LANDMARK_PINYIN_LEXICON.breaker.pinyin}
              </span>
              <h3 className="text-[17px] sm:text-xl font-black text-[#2A2622] leading-snug">
                大困难拆解台
              </h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => speakWithCompanion(BREAKER_FIXED_VOICE_LINES.ENTRY_GREETING)}
                className="qy-3d-clay-pill motion-reduce:transition-none p-2 rounded-xl text-[#254A33] bg-[#FAF7F0] hover:bg-[#EBF2EA] border border-[#8EB296]/70 min-w-[56px] min-h-[56px] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="听一听大困难拆解台介绍"
              >
                <Volume2 className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="qy-3d-clay-pill motion-reduce:transition-none w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center text-[#5B5248] hover:text-[#2A2622] rounded-full bg-[#FAF7F0] hover:bg-[#EBF2EA] border border-[#8EB296]/70 transition-colors cursor-pointer shrink-0"
                aria-label="关闭拆解台"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="text-xs bg-[#EBF2EA] text-[#254A33] px-2.5 py-0.5 rounded-full font-extrabold border border-[#8EB296] shrink-0">
              看清 · 换招 · 小步走
            </span>
            <p className="text-xs text-[#5B5248] font-medium leading-snug">
              遇到头绪多或心里打结的事，先看清事实与感受，换个镜头看，再挑几块发光踏脚石慢慢过溪。
            </p>
          </div>
        </div>

        {/* 主体可滚动内容区 */}
        <div
          ref={scrollRef}
          className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 pt-3 pb-6 space-y-3"
        >

        {/* 大困难拆解台专属 3D 溪畔水车工坊与三块发光踏脚石动态绘本舞台 */}
        <div
          data-testid="v2-modal-scene-stage-breaker"
          data-3d-stage="true"
          data-diorama-depth="deep"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={(e) => handleStagePointer('hero', 4.5, e)}
          onPointerMove={(e) => handleStagePointer('hero', 4.5, e)}
          onPointerUp={resetStagePointer}
          onPointerCancel={resetStagePointer}
          onPointerLeave={resetStagePointer}
          className="qy-3d-diorama-stage touch-pan-y relative w-full aspect-[16/9] max-h-36 sm:max-h-48 rounded-[26px] overflow-hidden border-1.5 border-[#8EB296]/85 shadow-md"
        >
          <div className="qy-3d-diorama-plane relative w-full h-full" style={getPlaneStyle('hero')}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
              <div
                style={{
                  backgroundImage: "url('/visual-v2/scene-stage/scene_difficulty_breaker.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center center',
                }}
                className="qy-3d-backdrop absolute inset-0 qy-scene-breathe"
              />
              <div className="qy-3d-specular" style={getSpecularStyle('hero')} />
            </div>
            <LivingStorybookStageOverlay theme="difficulty_breaker" compact={true} mode="ambient-only" />
            <div className="qy-3d-foreground absolute bottom-2 inset-x-3 z-25 flex items-center justify-between text-xs font-black text-[#2A2622]">
              <span className="qy-3d-clay-pill px-3 py-0.5 rounded-full qy-glass-wood border border-[#8EB296]/80 text-[#254A33] shadow-2xs">
                🔨 橡木巧手工坊：大青苔石拆成三块发光踏脚石
              </span>
              <span className="qy-3d-clay-pill hidden sm:inline px-3 py-0.5 rounded-full qy-glass-wood border border-[#CFA66B]/80 text-[#5A3F1B] shadow-2xs">
                第一块踏脚石 → 第二块踏脚石 → 轻松跨过小溪
              </span>
            </div>
          </div>
        </div>

        {/* ================= 四伙伴全域声音与字幕同步栏（单栏紧凑横向排版） ================= */}
        <div
          data-testid="breaker-companion-bar"
          data-companion-id={activeCompanion.id}
          data-voice-profile={activeVoiceProfileId}
          className={`qy-glass-wood qy-3d-book-stack p-2.5 rounded-2xl border-1.5 space-y-2 ${COMPANION_AURA_CLASS_MAP[activeCompanion.id] || activeCompanion.themeColorBorder}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="qy-3d-standee w-10 h-10 rounded-full bg-[#FAF7F0] flex items-center justify-center border-2 border-[#CFA66B] shrink-0 p-0.5"
              >
                <CompanionAvatarSvg companionId={activeCompanion.id} className="w-8 h-8" />
              </div>
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <span
                  data-testid="breaker-companion-name"
                  className="text-xs sm:text-sm font-black text-[#2A2622]"
                >
                  {activeCompanion.name}陪你拆解
                </span>
                <span
                  data-testid="breaker-voice-badge"
                  className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B]"
                >
                  {activeVoiceCfg.companionName} · 温柔伴读
                  <span className="sr-only"> {activeVoiceCfg.neuralVoiceId}</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5 shrink-0" aria-label="切换拆解台伙伴角色">
              {BREAKER_COMPANION_ORDER.map((compId) => {
                const comp = ANIMAL_COMPANIONS[compId];
                const isSelected = compId === activeCompanion.id;
                return (
                  <button
                    key={compId}
                    type="button"
                    data-testid={`breaker-companion-switch-${compId}`}
                    onClick={() => handleSwitchCompanionInline(compId)}
                    className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-2 sm:px-3 py-1 rounded-xl text-xs font-black border cursor-pointer flex items-center justify-center ${
                      isSelected
                        ? 'bg-[#3B6E4C] text-[#FAF7F0] border-[#254A33] shadow-2xs'
                        : 'bg-[#FAF7F0] text-[#463E35] border-[#CBBBA0] hover:bg-[#EBF2EA]'
                    }`}
                  >
                    {comp.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            data-testid="breaker-companion-subtitle"
            className="px-3 py-2 rounded-xl bg-[#FAF7F0]/90 border border-[#CBBBA0]/75 text-xs font-bold text-[#2A2622] leading-snug flex items-center justify-between gap-2"
          >
            <span className="flex-1">{activeSubtitleText}</span>
            <button
              type="button"
              data-testid="breaker-replay-speech"
              onClick={() => speakWithCompanion(lastSpokenText)}
              className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)] text-xs font-black shrink-0 flex items-center justify-center gap-1 cursor-pointer"
              aria-label="重听拆解台语音"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>重听</span>
            </button>
          </div>
        </div>

        {/* ================= 步骤进度导航栏（高对比度即时切换） ================= */}
        {currentStep !== 'pick' && (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[var(--qy-ochre-bg)] rounded-2xl border-2 border-[var(--qy-ochre-border)]">
              <button
                type="button"
                data-testid="breaker-step-tab-fen"
                onClick={() => {
                  sounds.playWoodClack?.();
                  setCurrentStep('fen');
                }}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-xl font-black text-xs sm:text-sm text-center cursor-pointer border-2 ${
                  currentStep === 'fen'
                    ? 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)] shadow-xs'
                    : 'bg-[var(--qy-paper-cream-0)] text-[#463E35] border-transparent hover:border-[var(--qy-ochre-border)]'
                }`}
                aria-label="第一步：看清哪件事"
              >
                1. 看清哪件事
              </button>
              <button
                type="button"
                data-testid="breaker-step-tab-tong"
                onClick={() => {
                  sounds.playWoodClack?.();
                  setCurrentStep('tong');
                }}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-xl font-black text-xs sm:text-sm text-center cursor-pointer border-2 ${
                  currentStep === 'tong'
                    ? 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)] shadow-xs'
                    : 'bg-[var(--qy-paper-cream-0)] text-[#463E35] border-transparent hover:border-[var(--qy-ochre-border)]'
                }`}
                aria-label="第二步：换个小办法"
              >
                2. 换个小办法
              </button>
              <button
                type="button"
                data-testid="breaker-step-tab-ze"
                onClick={() => {
                  sounds.playWoodClack?.();
                  setCurrentStep('ze');
                }}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-2 py-2 rounded-xl font-black text-xs sm:text-sm text-center cursor-pointer border-2 ${
                  currentStep === 'ze'
                    ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[#C2813B] shadow-xs'
                    : 'bg-[var(--qy-paper-cream-0)] text-[#463E35] border-transparent hover:border-[var(--qy-ochre-border)]'
                }`}
                aria-label="第三步：迈出一小步"
              >
                3. 迈出一小步
              </button>
            </div>

            {/* 当选择出行小住主题时，展示 4 个多维子情境切换栏（不预设必然害怕） */}
            {selectedPresetId === 'diff-two-homes' && (
              <div
                data-testid="breaker-transition-sub-selector"
                className="bg-[var(--qy-paper-cream-0)] p-2 rounded-2xl border-2 border-[var(--qy-moss-border)] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-black text-[var(--qy-moss-ink)] flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-[var(--qy-moss-ink)] shrink-0" />
                    <span>出门小住时，你现在更像哪一种情况？（点选切换，不预设害怕）：</span>
                  </span>
                  <span className="text-xs font-bold text-[var(--qy-moss-ink)] bg-[var(--qy-moss-bg)] px-2 py-0.5 rounded-full border border-[var(--qy-moss-border)]">
                    支持复杂心意与日常轻松过渡
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    Object.keys(TRANSITION_SUB_BRANCHES) as BreakerTransitionSubBranchId[]
                  ).map((subKey) => {
                    const branch = TRANSITION_SUB_BRANCHES[subKey];
                    const isSubActive = transitionSubId === subKey;
                    return (
                      <button
                        key={subKey}
                        type="button"
                        data-testid={`breaker-sub-${subKey}`}
                        aria-pressed={isSubActive}
                        onClick={() => handleSwitchTransitionSubBranch(subKey)}
                        className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-2.5 py-2 rounded-xl border-2 text-left cursor-pointer flex flex-col justify-between ${
                          isSubActive
                            ? 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)] shadow-2xs'
                            : 'bg-[var(--qy-paper-cream-1)] text-[#463E35] border-[var(--qy-pebble-border)] hover:border-[var(--qy-moss-border)]'
                        }`}
                      >
                        <span className="text-xs font-black">{branch.shortLabel}</span>
                        <span
                          className={`text-xs leading-tight ${
                            isSubActive ? 'text-[var(--qy-moss-ink)] font-bold' : 'text-[#5B5248]'
                          }`}
                        >
                          {branch.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 0: 挑选大石头困难 (PICK) ================= */}
        {currentStep === 'pick' && (
          <div data-testid="breaker-step-pick" className="space-y-2.5">
            <div className="bg-[var(--qy-paper-cream-0)] qy-3d-book-stack p-3 rounded-2xl border-2 border-[var(--qy-ochre-border)] flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-black text-[#2A2622]">
                  选一块你想拆解的生活情况：
                </h4>
                <p className="text-xs text-[#5B5248] mt-0.5">
                  不管是积木倒了、同伴追问，还是出门小住的新安排，都可以拆成清楚的小步骤。
                </p>
              </div>
              <button
                type="button"
                onClick={() => speakWithCompanion(BREAKER_FIXED_VOICE_LINES.ENTRY_GREETING)}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] p-2 rounded-2xl bg-[#F8F0DF] text-[#5A3F1B] hover:bg-[#F0DFBE] flex items-center justify-center cursor-pointer shrink-0 border border-[#CFA66B]"
                aria-label="听一听挑选困难提示"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <div className="grid gap-2.5">
              {PRESET_DIFFICULTIES.map((p) => (
                <div
                  key={p.id}
                  data-testid={`breaker-preset-card-${p.id}`}
                  className="qy-glass-wood qy-3d-book-stack p-3.5 rounded-2xl border-2 border-[#CFA66B]/85 hover:border-[#C2813B] transition-all shadow-2xs space-y-2.5"
                >
                  <button
                    type="button"
                    data-testid={`breaker-pick-${p.id}`}
                    onClick={() => handlePickPreset(p.id)}
                    className="qy-3d-wood-tile rounded-2xl p-2 min-w-[56px] w-full min-h-[56px] text-left flex items-start gap-3 group cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#F8F0DF] border border-[#CFA66B] flex items-center justify-center shrink-0 p-2">
                      {p.id === 'diff-two-homes' && (
                        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
                          <path d="M4 28 Q20 14 36 28" stroke="#3B6E4C" strokeWidth="4" fill="none" strokeLinecap="round" />
                          <polygon points="4,18 11,11 18,18" fill="#DFB468" />
                          <rect x="6" y="18" width="10" height="8" rx="1.5" fill="#F8F0DF" stroke="#C2813B" strokeWidth="1.5" />
                          <polygon points="22,18 29,11 36,18" fill="#7EA6BF" />
                          <rect x="24" y="18" width="10" height="8" rx="1.5" fill="#EAF1F5" stroke="#3A6D8C" strokeWidth="1.5" />
                        </svg>
                      )}
                      {p.id === 'diff-blocks-broken' && (
                        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
                          <rect x="6" y="22" width="12" height="10" rx="2" fill="#E9A497" stroke="#8E4337" strokeWidth="1.5" />
                          <rect x="21" y="24" width="13" height="8" rx="2" fill="#8AAEC3" stroke="#234358" strokeWidth="1.5" />
                          <polygon points="14,10 24,18 10,20" fill="#F0D59B" stroke="#7A5423" strokeWidth="1.5" />
                        </svg>
                      )}
                      {p.id === 'diff-friend-ask' && (
                        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
                          <path d="M20 6 L33 12 V21 C33 28 27 33 20 35 C13 33 7 28 7 21 V12 Z" fill="#DCEBD9" stroke="#3B6E4C" strokeWidth="2" />
                          <circle cx="20" cy="20" r="5" fill="#3B6E4C" />
                        </svg>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-sm sm:text-base font-black text-[#2A2622]">
                          {p.title}
                        </span>
                        <span className="text-xs bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B] px-2.5 py-0.5 rounded-full font-black flex items-center gap-1">
                          <span>开始拆解</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <span className="inline-block text-xs font-bold text-[#254A33] bg-[#EBF2EA] border border-[#8EB296] px-2 py-0.5 rounded-md mt-1">
                        {p.tag}
                      </span>
                      <p className="text-xs text-[#5B5248] mt-1 leading-relaxed">{p.desc}</p>
                    </div>
                  </button>

                  {/* 换家主题卡片内直接展示 4 个子情境快捷入口 */}
                  {p.id === 'diff-two-homes' && (
                    <div className="pt-2 border-t border-[#CFA66B]/40 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(
                        Object.keys(TRANSITION_SUB_BRANCHES) as BreakerTransitionSubBranchId[]
                      ).map((subKey) => {
                        const sub = TRANSITION_SUB_BRANCHES[subKey];
                        return (
                          <button
                            key={subKey}
                            type="button"
                            data-testid={`breaker-pick-sub-${subKey}`}
                            onClick={() => handlePickPreset('diff-two-homes', subKey)}
                            className="min-w-[56px] qy-3d-clay-pill min-h-[56px] px-2.5 py-1.5 rounded-2xl bg-[#EBF2EA] hover:bg-[#DCEBD9] border border-[#8EB296] text-left cursor-pointer"
                          >
                            <div className="text-xs font-black text-[#254A33]">{sub.shortLabel}</div>
                            <div className="text-xs text-[#3B6E4C]">{sub.subtitle}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= STEP 1: 分 (3D 可直接触控拆分晶石舞台 + 三块卡片) ================= */}
        {currentStep === 'fen' && (
          <div data-testid="breaker-step-fen" className="space-y-2.5">
            {/* 3D 交互式拆分大石头 Diorama 舞台 */}
            <div
              data-testid="breaker-svg-stage-fen"
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={(e) => handleStagePointer('fen', 4, e)}
              onPointerMove={(e) => handleStagePointer('fen', 4, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className="qy-glass-wood qy-3d-diorama-stage touch-pan-y overflow-hidden rounded-2xl border-2 border-[#8AAEC3] p-3 shadow-2xs"
            >
              <div className="qy-3d-diorama-plane relative space-y-2" style={getPlaneStyle('fen')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('fen')} />
                </div>

                <div className="qy-3d-foreground relative z-10 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-[#234358] bg-[#EAF1F5] px-2.5 py-0.5 rounded-full border border-[#8AAEC3]">
                      第 1 步 · 看清事实、感受与脑中想法
                    </span>
                    <h4
                      data-testid="breaker-active-headline"
                      className="text-sm sm:text-base font-black text-[#2A2622]"
                    >
                      “{activeContent.stoneHeadline}”
                    </h4>
                  </div>
                  <span className="text-xs font-black text-[#234358] bg-[#FAF7F0] px-2.5 py-0.5 rounded-full border border-[#8AAEC3]">
                    已敲开{' '}
                    {[fenRevealed.fact, fenRevealed.feeling, fenRevealed.guess].filter(Boolean)
                      .length}{' '}
                    / 3 块
                  </span>
                </div>

                <div className="qy-3d-midground relative z-10 rounded-2xl bg-[#FAF7F0] border border-[#CBBBA0] p-3 space-y-2.5">
                  <div className="w-full aspect-[2/1] max-h-40 rounded-xl overflow-hidden bg-[#F5EFE4] border border-[#CFA66B]/50 flex items-center justify-center">
                    <img
                      src="/visual-v2/storybook-v5/props/breaker_amber_crystal_stones.webp"
                      alt="橡木工作台上的三块琥珀色晶石与小木槌"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallbackApplied === 'true') return;
                        img.dataset.fallbackApplied = 'true';
                        img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                      }}
                      className="qy-3d-standee w-full h-full object-contain pointer-events-none select-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { key: 'fact' as const, title: '1. 已知事实', doneText: '✓ 看清真事', activeCls: 'bg-[#EBF2EA] border-[#3B6E4C] text-[#254A33]' },
                      { key: 'feeling' as const, title: '2. 真实感受', doneText: '✓ 接纳感受', activeCls: 'bg-[#F6ECE8] border-[#B85F52] text-[#6D342B]' },
                      { key: 'guess' as const, title: '3. 想法猜测', doneText: '✓ 分清边界', activeCls: 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B]' },
                    ].map((stone) => {
                      const isOpenPiece = fenRevealed[stone.key];
                      return (
                        <button
                          key={stone.key}
                          type="button"
                          aria-pressed={isOpenPiece}
                          onClick={() => handleToggleFenPiece(stone.key)}
                          className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl border-2 text-xs font-black transition-all flex items-center justify-between gap-2 cursor-pointer ${
                            isOpenPiece
                              ? stone.activeCls
                              : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:bg-[#F5EFE4]'
                          }`}
                        >
                          <span>{stone.title}</span>
                          <span>{isOpenPiece ? stone.doneText : '● 轻敲打开'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 木槌敲击晶石裂纹进度条与快捷轻敲按钮 */}
                <div
                  data-testid="breaker-crystal-crack-progress"
                  data-cracked-count={String(crackedCrystalCount)}
                  className="qy-3d-foreground relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1"
                >
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold text-[#463E35]">
                      <span>🔨 木槌轻敲原石透光裂纹进度</span>
                      <span>{crackedCrystalCount} / 3 块已透出微光</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['fact', 'feeling', 'guess'] as const).map((pieceKey) => (
                        <div
                          key={pieceKey}
                          className={`h-3 rounded-full border transition-all motion-reduce:transition-none ${
                            fenRevealed[pieceKey]
                              ? 'bg-[#3B6E4C] border-[#254A33] shadow-[0_0_8px_rgba(59,110,76,0.35)]'
                              : 'bg-[#EFECE5] border-[#CBBBA0]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {crackedCrystalCount < 3 ? (
                    <button
                      type="button"
                      data-testid="breaker-tap-next-crystal-btn"
                      onClick={() => {
                        const nextPiece = !fenRevealed.fact
                          ? 'fact'
                          : !fenRevealed.feeling
                            ? 'feeling'
                            : 'guess';
                        handleToggleFenPiece(nextPiece);
                      }}
                      className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-2 rounded-2xl bg-[#F8F0DF] hover:bg-[#F0DFBE] border border-[#C2813B] text-[#5A3F1B] text-xs font-black cursor-pointer shrink-0 transition-colors motion-reduce:transition-none"
                    >
                      🔨 轻敲下一块晶石
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* 三块可敲开详情卡片（.qy-3d-wood-tile 实体晶石卡） */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* 1. 事实 */}
              <button
                type="button"
                data-testid="breaker-fen-fact"
                aria-pressed={fenRevealed.fact}
                onClick={() => handleToggleFenPiece('fact')}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] p-3 rounded-2xl border-2 text-left cursor-pointer flex flex-col justify-between ${
                  fenRevealed.fact
                    ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] shadow-xs'
                    : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] hover:bg-[var(--qy-moss-bg)] text-[#2A2622]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] flex items-center justify-center shrink-0">
                        <Eye className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-black text-[var(--qy-moss-ink)]">
                        1. 分出事实
                      </span>
                    </div>
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-lg shrink-0 border ${
                        fenRevealed.fact
                          ? 'bg-[var(--qy-moss-ink)] text-[#FAF7F0] border-[var(--qy-moss-border)]'
                          : 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
                      }`}
                    >
                      {fenRevealed.fact ? '✓ 已看清' : '点我敲开'}
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      fenRevealed.fact ? 'text-[var(--qy-moss-ink)] font-bold' : 'text-[#5B5248] font-medium'
                    }`}
                  >
                    {fenRevealed.fact
                      ? activeContent.fenItems.fact
                      : '点一下敲开这块石头，看看哪些是真正发生、看得见的客观事实。'}
                  </p>
                </div>
              </button>

              {/* 2. 感受 */}
              <button
                type="button"
                data-testid="breaker-fen-feeling"
                aria-pressed={fenRevealed.feeling}
                onClick={() => handleToggleFenPiece('feeling')}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] p-3 rounded-2xl border-2 text-left cursor-pointer flex flex-col justify-between ${
                  fenRevealed.feeling
                    ? 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)] shadow-xs'
                    : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-hibiscus-border)] hover:bg-[var(--qy-hibiscus-bg)] text-[#2A2622]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[var(--qy-hibiscus-bg)] border border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)] flex items-center justify-center shrink-0">
                        <Heart className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-black text-[var(--qy-hibiscus-ink)]">
                        2. 分出感受
                      </span>
                    </div>
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-lg shrink-0 border ${
                        fenRevealed.feeling
                          ? 'bg-[var(--qy-hibiscus-ink)] text-[#FAF7F0] border-[var(--qy-hibiscus-border)]'
                          : 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
                      }`}
                    >
                      {fenRevealed.feeling ? '✓ 已接纳' : '点我敲开'}
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      fenRevealed.feeling ? 'text-[var(--qy-hibiscus-ink)] font-bold' : 'text-[#5B5248] font-medium'
                    }`}
                  >
                    {fenRevealed.feeling
                      ? activeContent.fenItems.feeling
                      : '点一下看看身体和心里现在有什么感觉（可以同时有两种感觉，也可以很轻松）。'}
                  </p>
                </div>
              </button>

              {/* 3. 想法或未证实猜测 */}
              <button
                type="button"
                data-testid="breaker-fen-guess"
                aria-pressed={fenRevealed.guess}
                onClick={() => handleToggleFenPiece('guess')}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] p-3 rounded-2xl border-2 text-left cursor-pointer flex flex-col justify-between ${
                  fenRevealed.guess
                    ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B] shadow-xs'
                    : 'qy-glass-wood border-[#CFA66B] hover:border-[#C2813B] text-[#2A2622]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[#F8F0DF] border border-[#C2813B] text-[#5A3F1B] flex items-center justify-center shrink-0">
                        <Compass className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-black text-[#5A3F1B] truncate">
                        3. {activeContent.fenItems.guessCategoryLabel}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-lg shrink-0 border ${
                        fenRevealed.guess
                          ? 'bg-[#F0DFBE] text-[#5A3F1B] border-[#C2813B]'
                          : 'bg-[#FAF7F0] text-[#5A3F1B] border-[#CFA66B]'
                      }`}
                    >
                      {fenRevealed.guess ? '✓ 已分清' : '点我敲开'}
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      fenRevealed.guess ? 'text-[#5A3F1B] font-bold' : 'text-[#5B5248] font-medium'
                    }`}
                  >
                    {fenRevealed.guess
                      ? activeContent.fenItems.guess
                      : '点一下识别脑海里的疑问或对大人心情的猜测，不把猜测当成确定事实。'}
                  </p>
                </div>
              </button>
            </div>

            <div className="flex justify-between items-center pt-0.5 gap-2">
              <button
                type="button"
                data-testid="breaker-back-to-pick"
                onClick={() => setCurrentStep('pick')}
                className="min-w-[56px] qy-3d-clay-pill min-h-[56px] px-4 py-2 text-xs sm:text-sm font-black text-[#463E35] bg-[#FAF7F0] hover:bg-[#EFECE5] border border-[#CBBBA0] flex items-center gap-1.5 rounded-2xl cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> 换个生活情况
              </button>
              <button
                type="button"
                data-testid="breaker-next-to-tong"
                onClick={() => {
                  sounds.playBell();
                  setCurrentStep('tong');
                  speakWithCompanion(activeContent.tongPerspective.tongSpeech, 'warm-dual-empathy');
                }}
                className="min-w-[56px] qy-3d-wood-tile min-h-[56px] px-5 py-2 bg-[#3B6E4C] hover:bg-[#2F593D] text-[#FAF7F0] rounded-2xl text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <span>看清楚了，去换个角度看看</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================= STEP 2: 通 (3D 双面透镜翻转舞台) ================= */}
        {currentStep === 'tong' && (
          <div data-testid="breaker-step-tong" className="space-y-4">
            <div
              data-testid="breaker-svg-stage-tong"
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={(e) => handleStagePointer('tong', 4, e)}
              onPointerMove={(e) => handleStagePointer('tong', 4, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className="qy-glass-wood qy-3d-diorama-stage touch-pan-y overflow-hidden p-3.5 rounded-2xl border-2 border-[#8EB296]"
            >
              <div className="qy-3d-diorama-plane relative space-y-2.5" style={getPlaneStyle('tong')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('tong')} />
                </div>

                <div className="qy-3d-foreground relative z-10 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-black text-[#254A33] bg-[#EBF2EA] border border-[#8EB296]/70 px-2.5 py-0.5 rounded-full">
                    第 2 步 · 转动双面透镜，换个角度看看
                  </span>
                  <span className="text-xs font-bold text-[#254A33]">
                    当前镜头：{activeContent.tongPerspective.lensName}
                  </span>
                </div>

                {/* 3D 双面透镜黄铜镜框交互区 */}
                <div className="qy-3d-midground relative z-10 flex flex-col sm:flex-row items-center gap-3 bg-[#FAF7F0] p-3.5 rounded-2xl border border-[#CFA66B]/80 perspective-[900px]">
                  <button
                    type="button"
                    data-testid="breaker-flip-lens-btn"
                    onClick={() => {
                      sounds.playCoinFlip();
                      const nextFlipped = !isCoinFlipped;
                      setIsCoinFlipped(nextFlipped);
                      speakWithCompanion(
                        nextFlipped
                          ? activeContent.tongPerspective.silverLining
                          : activeContent.tongPerspective.shiftContent,
                        'warm-dual-empathy'
                      );
                    }}
                    style={
                      reducedMotion
                        ? undefined
                        : {
                            transformStyle: 'preserve-3d',
                            transform: isCoinFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                          }
                    }
                    className="qy-3d-wood-tile min-w-[56px] min-h-[56px] w-28 h-28 rounded-2xl bg-linear-to-b from-[#F8F0DF] to-[#EBF2EA] border-2 border-[#CFA66B] ring-2 ring-[#FAF7F0] shadow-xs flex flex-col items-center justify-center p-2 text-center cursor-pointer shrink-0 transition-transform duration-500 motion-reduce:transition-none"
                  >
                    <div
                      style={
                        reducedMotion
                          ? undefined
                          : {
                              transform: isCoinFlipped
                                ? 'rotateY(180deg) translateZ(4px)'
                                : 'translateZ(4px)',
                            }
                      }
                      className="flex flex-col items-center justify-center"
                    >
                      <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
                        <circle
                          cx="32"
                          cy="32"
                          r="27"
                          fill="none"
                          stroke="#8C6239"
                          strokeWidth="2"
                          strokeDasharray="3 2"
                        />
                        <circle
                          cx="32"
                          cy="32"
                          r="23"
                          fill={isCoinFlipped ? '#F8F0DF' : '#EBF2EA'}
                          stroke="#3B6E4C"
                          strokeWidth="3"
                        />
                        {isCoinFlipped ? (
                          <>
                            <circle cx="24" cy="28" r="5" fill="#C2813B" />
                            <circle cx="40" cy="28" r="5" fill="#3A6D8C" />
                            <path
                              d="M20 42 Q32 50 44 42"
                              stroke="#254A33"
                              strokeWidth="3"
                              fill="none"
                              strokeLinecap="round"
                            />
                          </>
                        ) : (
                          <>
                            <circle cx="32" cy="32" r="12" fill="#8EB296" opacity="0.4" />
                            <path
                              d="M20 32 H44 M32 20 V44"
                              stroke="#254A33"
                              strokeWidth="3"
                              strokeLinecap="round"
                            />
                          </>
                        )}
                      </svg>
                      <span className="text-xs font-black text-[#254A33] mt-1">
                        {isCoinFlipped ? '已翻转 · 新发现' : '点我翻转透镜'}
                      </span>
                    </div>
                  </button>

                  <div className="flex-1 space-y-2 text-xs sm:text-sm">
                  <div className="p-2.5 rounded-xl bg-[#EFECE5]/80 border border-[#CBBBA0]">
                    <div className="font-black text-[#463E35] text-xs">
                      原本容易卡住的想法：
                    </div>
                    <p className="text-[#5B5248] mt-0.5 leading-snug">
                      {activeContent.tongPerspective.frontStuckPoint}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#EBF2EA] border border-[#8EB296]">
                    <div className="font-black text-[#254A33] flex items-center gap-1.5 text-xs">
                      <Eye className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                      <span>换到【{activeContent.tongPerspective.lensName}】看：</span>
                    </div>
                    <p className="text-[#254A33] font-bold mt-1 leading-relaxed">
                      {activeContent.tongPerspective.shiftContent}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#F8F0DF] border border-[#CFA66B]">
                    <div className="font-black text-[#5A3F1B] flex items-center gap-1.5 text-xs">
                      <Sparkles className="w-4 h-4 text-[#C2813B] shrink-0" />
                      <span>解开纠结的小发现：</span>
                    </div>
                    <p className="text-[#5A3F1B] font-bold mt-1 leading-relaxed">
                      {activeContent.tongPerspective.silverLining}
                    </p>
                  </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-1 gap-2">
              <button
                type="button"
                onClick={() => setCurrentStep('fen')}
                className="min-w-[56px] qy-3d-clay-pill min-h-[56px] px-4 py-2 text-xs sm:text-sm font-black text-[#463E35] bg-[#FAF7F0] hover:bg-[#EFECE5] border border-[#CBBBA0] flex items-center gap-1.5 rounded-2xl cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> 上一步：看清哪件事
              </button>
              <button
                type="button"
                data-testid="breaker-next-to-ze"
                onClick={() => {
                  sounds.playBell();
                  setCurrentStep('ze');
                }}
                className="min-w-[56px] qy-3d-wood-tile min-h-[56px] px-5 py-2.5 bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FAF7F0] rounded-2xl text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <span>去挑舒服的小踏脚石</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================= STEP 3: 择 (踏脚石小路 + 允许选 1~3 步或主动暂停) ================= */}
        {currentStep === 'ze' && (
          <div data-testid="breaker-step-ze" className="space-y-3.5">
            <div className="qy-glass-wood qy-3d-book-stack p-3.5 rounded-2xl border-2 border-[#CFA66B] flex items-center justify-between gap-2 flex-wrap">
              <div>
                <span className="text-xs sm:text-sm font-black text-[#5A3F1B]">
                  第 3 步 · 挑 1~3 块你觉得舒服的小踏脚石（也可以先休息）
                </span>
                <p className="text-xs text-[#5B5248] mt-0.5">
                  点选下方你愿意尝试的小动作放进溪流踏脚石，哪怕只选 1 步也可以出发！
                </p>
              </div>
              <button
                type="button"
                data-testid="breaker-pause-btn"
                onClick={() => {
                  sounds.playClick();
                  setPausedVoluntarily(true);
                  speakWithCompanion(BREAKER_FIXED_VOICE_LINES.PAUSE_SPEECH, 'gentle-inquiry');
                }}
                className="min-w-[56px] qy-3d-clay-pill min-h-[56px] px-3.5 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#EFECE5] text-[#463E35] border border-[#CBBBA0] text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <PauseCircle className="w-4 h-4" />
                <span>先停下休息/暂不选</span>
              </button>
            </div>

            {pausedVoluntarily && (
              <div
                data-testid="breaker-paused-banner"
                className="p-3 rounded-2xl bg-[#EBF2EA] border-2 border-[#8EB296] text-xs font-bold text-[#254A33] flex items-center justify-between gap-2"
              >
                <span>
                  你选择了先停下来休息一会儿。不用勉强马上做决定，随时可以继续或直接离开拆解台。
                </span>
              </div>
            )}

            {isHarmSafetyActive && (
              <div
                data-testid="breaker-harm-safety-banner"
                className="p-3.5 rounded-2xl bg-[#F6ECE8] border-2 border-[#B85F52] text-xs text-[#6D342B] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-2 font-bold">
                  <ShieldAlert className="w-4 h-4 text-[#B85F52] shrink-0 mt-0.5" />
                  <span>
                    🛡️ 已启动具体伤害安全护盾：普通出行与安抚步骤已停用，请立刻找信任的大人或老师帮忙。
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="breaker-exit-harm-safety-btn"
                  onClick={() => {
                    sounds.playClick();
                    setIsHarmSafetyActive(false);
                    setSteppingStones([null, null, null]);
                  }}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl bg-[#FAF7F0] hover:bg-[#F8F0DF] border border-[#C98E80] text-[#6D342B] text-xs font-black shrink-0 cursor-pointer"
                >
                  确认没有危险，返回重选普通步骤
                </button>
              </div>
            )}

            {/* 三块 3D 溪流踏脚石插槽 */}
            <div
              data-testid="breaker-svg-stage-ze"
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={(e) => handleStagePointer('ze-slots', 3.5, e)}
              onPointerMove={(e) => handleStagePointer('ze-slots', 3.5, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className="qy-3d-diorama-stage touch-pan-y overflow-hidden p-3 rounded-2xl bg-[#EAF1F5]/75 border border-[#8AAEC3]/70"
            >
              <div className="qy-3d-diorama-plane relative grid grid-cols-3 gap-2" style={getPlaneStyle('ze-slots')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('ze-slots')} />
                </div>
                {[0, 1, 2].map((slotIdx) => {
                  const stone = steppingStones[slotIdx];
                  return (
                    <div
                      key={slotIdx}
                      data-testid={`breaker-stone-slot-${slotIdx}`}
                      className={`qy-3d-midground relative z-10 min-h-[92px] p-2.5 rounded-[22px] border-2 flex flex-col justify-between text-center ${
                        stone
                          ? stone.isSafetyAction
                            ? 'qy-3d-book-stack bg-[#F6ECE8] border-[#B85F52] text-[#6D342B]'
                            : 'qy-3d-book-stack bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B]'
                          : 'bg-[#FAF7F0]/85 border-dashed border-[#CFA66B] text-[#6C6359] shadow-[inset_0_3px_8px_rgba(138,108,78,0.14)]'
                      }`}
                    >
                      {stone ? (
                        <>
                          <div className="flex items-center justify-between text-xs gap-1">
                            <span className="font-black px-1.5 py-0.5 rounded-md bg-[#FAF7F0]/90">
                              第 {slotIdx + 1} 步 · {stone.badge}
                            </span>
                            {!isHarmSafetyActive && (
                              <button
                                type="button"
                                onClick={() => handleRemoveStone(slotIdx)}
                                className="min-h-[56px] min-w-[56px] flex items-center justify-center text-[#5B5248] hover:text-[#6D342B] font-black px-2 rounded-xl cursor-pointer"
                                aria-label={`移除第${slotIdx + 1}步`}
                              >
                                ✕
                              </button>
                            )}
                          </div>
                          <p className="text-xs font-black leading-snug line-clamp-2 my-1">
                            {stone.text}
                          </p>
                        </>
                      ) : (
                        <div className="my-auto flex flex-col items-center justify-center">
                          <Footprints className="w-5 h-5 mb-1 opacity-60" />
                          <span className="text-xs font-black text-[#463E35]">
                            踏脚石 {slotIdx + 1}
                          </span>
                          <span className="text-xs text-[#6C6359]">点下方卡片放入</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 备选小动作池 */}
            <div className="grid sm:grid-cols-2 gap-2">
              {activeContent.availableActions.map((act) => {
                const isUsed = steppingStones.some((s) => s?.id === act.id);
                const isBlockedBySafety = isHarmSafetyActive && !isHarmShieldAction(act);
                return (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`breaker-action-${act.id}`}
                    aria-pressed={isUsed}
                    onClick={() => handlePlaceAction(act)}
                    disabled={isUsed || isBlockedBySafety}
                    className={`min-w-[56px] qy-3d-wood-tile min-h-[56px] p-3 rounded-2xl border-2 text-left flex items-center justify-between gap-2 ${
                      isUsed
                        ? 'bg-[#EBF2EA] border-[#3B6E4C] text-[#254A33] cursor-pointer'
                        : isBlockedBySafety
                          ? 'bg-[#F3EFE8] border-[#D8CFC0] text-[#7D7469] opacity-50 cursor-not-allowed'
                          : act.isSafetyAction
                            ? 'bg-[#F6ECE8] hover:bg-[#EDD8D0] border-[#C98E80] text-[#6D342B] cursor-pointer'
                            : 'qy-glass-wood hover:bg-[#F8F0DF] border-[#CBBBA0] hover:border-[#C2813B] text-[#2A2622] cursor-pointer'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {act.isSafetyAction ? (<ShieldAlert className="w-4 h-4 text-[#B85F52] shrink-0" />) : null}
                        <span className="text-xs font-black px-2 py-0.5 rounded-md bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B]">
                          {act.badge}
                        </span>
                      </div>
                      <p className="text-xs font-black leading-snug">{act.text}</p>
                    </div>
                    <span
                      className={`text-xs font-black px-2.5 py-1 rounded-xl shrink-0 border ${
                        isUsed
                          ? 'bg-[#DCEBD9] text-[#254A33] border-[#3B6E4C]'
                          : isBlockedBySafety
                            ? 'bg-[#EAE4D9] text-[#7D7469] border-[#D8CFC0]'
                            : 'bg-[#F8F0DF] text-[#5A3F1B] border-[#CFA66B]'
                      }`}
                    >
                      {isUsed ? '✓ 已放入' : isBlockedBySafety ? '安全优先已停用' : '+ 放入'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-between items-center pt-1 gap-2">
              <button
                type="button"
                onClick={() => setCurrentStep('tong')}
                className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-4 py-2 text-xs sm:text-sm font-black text-[#463E35] bg-[#FAF7F0] hover:bg-[#EFECE5] border border-[#CBBBA0] flex items-center gap-1.5 rounded-2xl cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> 上一步：换个角度看看
              </button>

              <button
                type="button"
                data-testid="breaker-complete-btn"
                disabled={!isStep3Ready}
                onClick={() => {
                  if (isHarmSafetyActive) {
                    sounds.playClick();
                    setCurrentStep('complete');
                    speakWithCompanion(
                      TRANSITION_FIXED_VOICE_LINES.SLICE_C_OUTCOME_SAFETY_TELL_ADULT,
                      'protective-safety'
                    );
                    return;
                  }
                  sounds.playBell();
                  unlockMedal('breaker-master');
                  unlockMedal('action-pioneer');
                  setCurrentStep('complete');
                  speakWithCompanion(BREAKER_FIXED_VOICE_LINES.COMPLETE_SPEECH, 'light-everyday');
                }}
                className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-5 py-2.5 disabled:opacity-50 text-[#FAF7F0] rounded-2xl text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-sm cursor-pointer ${
                  isHarmSafetyActive
                    ? 'bg-[#9B3B30] hover:bg-[#7F2E25]'
                    : 'bg-[#3B6E4C] hover:bg-[#2F593D]'
                }`}
              >
                {isHarmSafetyActive ? <ShieldAlert className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>
                  {isHarmSafetyActive
                    ? '确认安全护盾 · 立刻找信任的大人'
                    : `选好踏脚石啦（已选 ${placedStonesCount} 步）`}
                </span>
              </button>
            </div>

            {renderRiverHopStage()}
          </div>
        )}

        {/* ================= STEP 4: 拆解完成总结（具体伤害安全退出 vs 普通步骤总结） ================= */}
        {currentStep === 'complete' && (
          <div
            data-testid="breaker-step-complete"
            data-safety-route={isHarmSafetyActive ? 'true' : 'false'}
            className="text-center py-3 space-y-4"
          >
            {isHarmSafetyActive ? (
              <>
                <div className="qy-3d-standee w-16 h-16 bg-[#F6ECE8] border-2 border-[#B85F52] rounded-2xl flex items-center justify-center mx-auto shadow-sm p-2">
                  <ShieldAlert className="w-9 h-9 text-[#9B3B30]" />
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-lg sm:text-xl font-black text-[#6D342B]">
                    安全护盾已启动 · 立刻去找信任的大人
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5B5248] mt-1 max-w-md mx-auto font-bold leading-relaxed">
                    当有人凶你、打人或让你感到不安全时，立刻停用普通的出行安抚与踏脚石游戏，优先待在安全明亮的地方，向身边的大人、老师或其他可信大人求助。
                  </p>
                </div>

                <div className="p-3.5 bg-[#F6ECE8] rounded-2xl border-2 border-[#C98E80] text-xs font-bold text-[#6D342B] max-w-md mx-auto">
                  {activeCompanion.name}：“{TRANSITION_FIXED_VOICE_LINES.SLICE_C_OUTCOME_SAFETY_TELL_ADULT}”
                </div>

                <div className="flex gap-2.5 justify-center pt-1 max-w-md mx-auto">
                  <button
                    type="button"
                    data-testid="breaker-reset-btn"
                    onClick={() => {
                      sounds.playClick();
                      setIsHarmSafetyActive(false);
                      setSteppingStones([null, null, null]);
                      setCurrentStep('pick');
                    }}
                    className="min-w-[56px] qy-3d-clay-pill flex-1 min-h-[56px] py-2.5 bg-[#FAF7F0] hover:bg-[#EFECE5] text-[#463E35] border border-[#CBBBA0] font-black rounded-2xl text-xs sm:text-sm cursor-pointer flex items-center justify-center gap-1"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>拆解另一个情况</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-w-[56px] qy-3d-wood-tile flex-1 min-h-[56px] py-2.5 bg-[#9B3B30] hover:bg-[#7F2E25] text-[#FAF7F0] font-black rounded-2xl text-xs sm:text-sm shadow-sm cursor-pointer flex items-center justify-center"
                  >
                    返回小岛找大人
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="qy-3d-standee w-16 h-16 bg-[#F8F0DF] border-2 border-[#CFA66B] rounded-2xl flex items-center justify-center mx-auto shadow-sm p-2">
                  <CompanionAvatarSvg companionId={activeCompanion.id} className="w-12 h-12" />
                </div>

                <div>
                  <h3 className="text-lg sm:text-xl font-black text-[#2A2622]">
                    踏脚石铺好啦！你可以按自己的节奏迈步
                  </h3>
                  <p className="text-xs text-[#5B5248] mt-1 max-w-md mx-auto">
                    刚才在「{activeContent.stoneHeadline}」里，你选出的小踏脚石是：
                  </p>
                </div>

                <div className="qy-glass-wood qy-3d-book-stack p-3.5 rounded-2xl border-2 border-[#8EB296] text-left space-y-2 max-w-md mx-auto shadow-2xs">
                  {steppingStones.filter(Boolean).map((st, idx) => (
                    <div key={st!.id} className="flex items-center gap-2.5 text-xs text-[#2A2622]">
                      <span className="w-6 h-6 rounded-full bg-[#3B6E4C] text-[#FAF7F0] flex items-center justify-center font-black text-xs shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-black px-2 py-0.5 rounded-md bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B] shrink-0">
                        {st!.badge}
                      </span>
                      <span className="font-bold">{st!.text}</span>
                    </div>
                  ))}
                </div>

                <div className="max-w-xl mx-auto">{renderRiverHopStage()}</div>

                <div className="p-3 bg-[#F8F0DF] rounded-2xl border border-[#CFA66B] text-xs font-bold text-[#5A3F1B] max-w-md mx-auto">
                  {activeCompanion.name}：“{BREAKER_FIXED_VOICE_LINES.COMPLETE_SPEECH}”
                </div>

                <div className="flex gap-2.5 justify-center pt-1 max-w-md mx-auto">
                  <button
                    type="button"
                    data-testid="breaker-reset-btn"
                    onClick={() => {
                      sounds.playClick();
                      setIsHarmSafetyActive(false);
                      setSteppingStones([null, null, null]);
                      setCurrentStep('pick');
                    }}
                    className="min-w-[56px] qy-3d-clay-pill flex-1 min-h-[56px] py-2.5 bg-[#FAF7F0] hover:bg-[#EFECE5] text-[#463E35] border border-[#CBBBA0] font-black rounded-2xl text-xs sm:text-sm cursor-pointer flex items-center justify-center gap-1"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>拆解另一个情况</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-w-[56px] qy-3d-wood-tile flex-1 min-h-[56px] py-2.5 bg-[#3B6E4C] hover:bg-[#2F593D] text-[#FAF7F0] font-black rounded-2xl text-xs sm:text-sm shadow-sm cursor-pointer flex items-center justify-center"
                  >
                    完成拆解，回小岛
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        <div className="pt-1">
          {renderStorybookPageFooter({
            pageIndex: BREAKER_STEPS.indexOf(currentStep),
            pageCount: BREAKER_STEPS.length,
            onPrev: () => {
              sounds.playClick();
              const idx = BREAKER_STEPS.indexOf(currentStep);
              setCurrentStep(BREAKER_STEPS[Math.max(0, idx - 1)]);
            },
            onNext: () => {
              sounds.playClick();
              const idx = BREAKER_STEPS.indexOf(currentStep);
              setCurrentStep(BREAKER_STEPS[Math.min(BREAKER_STEPS.length - 1, idx + 1)]);
            },
            prevAriaLabel: '上一页 · 大困难拆解台',
            nextAriaLabel: '下一页 · 大困难拆解台',
            pageDotLabels: ['第 1 步', '第 2 步', '第 3 步', '第 4 步', '第 5 步']
          })}
        </div>
        </div>
      </div>
    </div>
  );
};
