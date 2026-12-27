import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MessageSquare,
  Home,
  Shield,
  Send,
  X,
  Volume2,
  CheckCircle2,
  Lock,
  Sparkles,
  Inbox
} from 'lucide-react';
import { recordLandmarkCompanionEcho } from '../../../domain/companions/companionEchoHelper';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import { LANDMARK_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import type { AnimalCompanionId } from '../../../domain/personalization';
import { useOptionalApp } from '../../../context/AppContext';
import { LocationBadgeIllustration, CourageShieldIllustration } from '../StoryGrove/StoryIllustrations';
import { FriendAsksHomeGame } from '../../InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame';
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

const COURAGE_TABS = ['toolbox', 'rooms', 'blocks', 'secretBox'] as const;

type VoicePostureId = 'gentle' | 'firm' | 'adult_help';

const COURAGE_ENVELOPE_FOLD_LINE =
  '棉纸信封轻轻折好啦，你的小秘密安安静静睡在里面。';

const COURAGE_COMPANION_PROFILES: Record<
  string,
  { name: string; portraitSrc: string }
> = {
  guoguo_squirrel: {
    name: '小松鼠果果',
    portraitSrc: '/visual-v2/storybook-v3/companions/avatar_guoguo_squirrel.webp',
  },
  beibei_otter: {
    name: '小海獭贝贝',
    portraitSrc: '/visual-v2/storybook-v3/companions/avatar_beibei_otter.webp',
  },
  tiantian_raccoon: {
    name: '小浣熊天天',
    portraitSrc: '/visual-v2/storybook-v3/companions/avatar_tiantian_raccoon.webp',
  },
  qiqi_deer: {
    name: '小鹿奇奇',
    portraitSrc: '/visual-v2/storybook-v3/companions/avatar_qiqi_deer.webp',
  },
};

const COURAGE_VOICE_POSTURES: ReadonlyArray<{
  id: VoicePostureId;
  testId: string;
  label: string;
  badge: string;
  dialAngleDeg: number;
  spokenLine: string;
  buildCompanionReaction: (companionName: string) => string;
}> = [
  {
    id: 'gentle',
    testId: 'courage-posture-gentle',
    label: '轻柔温和说',
    badge: '春风轻声档',
    dialAngleDeg: -42,
    spokenLine: '轻轻温和地说出心意，不用着急，我陪着你。',
    buildCompanionReaction: (companionName) =>
      `${companionName}微笑着轻轻点头：“慢慢说就好，轻柔温和的声音也很有力量。”`,
  },
  {
    id: 'firm',
    testId: 'courage-posture-firm',
    label: '坚定立边界',
    badge: '小树稳稳档',
    dialAngleDeg: 0,
    spokenLine: '站稳小脚丫，温和又坚定地说出自己的边界！',
    buildCompanionReaction: (companionName) =>
      `${companionName}挺起小胸脯陪你站稳：“不想说或者不喜欢，都可以稳稳立起边界！”`,
  },
  {
    id: 'adult_help',
    testId: 'courage-posture-adult-help',
    label: '先不说去找大人',
    badge: '安全护盾档',
    dialAngleDeg: 42,
    spokenLine: '觉得不舒服就先不说，我们马上去找信任的大人帮忙！',
    buildCompanionReaction: (companionName) =>
      `${companionName}牵起你的手转身：“遇到起哄或不舒服不用硬撑，马上去找信任的大人！”`,
  },
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const MOOD_STICKERS = [
  { emoji: '🌧️', label: '下小雨啦' },
  { emoji: '🥺', label: '好想念' },
  { emoji: '😠', label: '生闷气' },
  { emoji: '🧸', label: '想要抱抱' },
  { emoji: '🌤️', label: '慢慢放晴' },
  { emoji: '🤫', label: '悄悄话' },
  { emoji: '🌿', label: '想歇一歇' },
  { emoji: '🎈', label: '今天很开心' },
];

export const CourageHouseModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<'toolbox' | 'rooms' | 'blocks' | 'secretBox'>('toolbox');
  const [isFriendAsksGameOpen, setIsFriendAsksGameOpen] = useState<boolean>(false);

  // Three sentences toolbox
  const [activeSentence, setActiveSentence] = useState<string>('light');

  // Information house (rooms)
  const [currentRoom, setCurrentRoom] = useState<'living' | 'bedroom' | 'family'>('living');
  const [bodyTension, setBodyTension] = useState<'tight' | 'relaxed'>('relaxed');
  const [bodyTensionTouched, setBodyTensionTouched] = useState<boolean>(false);

  // Blocks sentence builder
  const [feelingPart, setFeelingPart] = useState<string>('难过');
  const [needPart, setNeedPart] = useState<string>('一个抱抱');

  // Secret letter drawer (not sent to adults, private)
  const [secretLetter, setSecretLetter] = useState<string>('');
  const [letterSaved, setLetterSaved] = useState<boolean>(false);
  const letterSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [voicePosture, setVoicePosture] = useState<VoicePostureId>('gentle');
  const [isEnvelopeFolded, setIsEnvelopeFolded] = useState<boolean>(false);
  const reducedMotion = useReducedMotionFlag();
  const [dioramaPointer, setDioramaPointer] = useState<{
    stageId: string | null;
    x: number;
    y: number;
    sx: number;
    sy: number;
  }>({ stageId: null, x: 0, y: 0, sx: 50, sy: 35 });

  const app = useOptionalApp();
  const companionId: AnimalCompanionId = app?.personalization?.companionId || 'guoguo_squirrel';
  const activeCompanionMeta =
    COURAGE_COMPANION_PROFILES[companionId] || COURAGE_COMPANION_PROFILES.guoguo_squirrel;
  const activePostureMeta =
    COURAGE_VOICE_POSTURES.find((p) => p.id === voicePosture) || COURAGE_VOICE_POSTURES[0];

  const handleClose = () => {
    if (letterSaveTimerRef.current !== null) {
      clearTimeout(letterSaveTimerRef.current);
      letterSaveTimerRef.current = null;
    }
    setLetterSaved(false);
    setIsEnvelopeFolded(false);
    speechNarrator.stop();
    onClose();
  };

  useModalReliability({
    isOpen,
    onClose: handleClose,
    scrollRef,
    suppressEscapeWhenNestedOpen: isFriendAsksGameOpen,
    pageKey: tab
  });

  useEffect(() => {
    return () => {
      if (letterSaveTimerRef.current !== null) {
        clearTimeout(letterSaveTimerRef.current);
        letterSaveTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (letterSaveTimerRef.current !== null) {
        clearTimeout(letterSaveTimerRef.current);
        letterSaveTimerRef.current = null;
      }
      setLetterSaved(false);
      setIsEnvelopeFolded(false);
      setDioramaPointer({ stageId: null, x: 0, y: 0, sx: 50, sy: 35 });
    }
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

  const handleSpeak = (text: string) => {
    speechNarrator.speak(text, undefined, undefined, { speakerId: companionId });
  };

  const handleSaveSecretLetter = () => {
    if (!secretLetter.trim()) return;
    sounds.playBell();
    // 立即清空当前已投递的文字，避免延迟定时器误删孩子后续新输入的内容（BUG-COURAGE-01）
    setSecretLetter('');
    setLetterSaved(true);
    speechNarrator.speak('心事已经轻轻锁进小抽屉啦，你的感受被好好安放着。', undefined, undefined, {
      speakerId: companionId,
    });
    if (letterSaveTimerRef.current !== null) {
      clearTimeout(letterSaveTimerRef.current);
    }
    letterSaveTimerRef.current = setTimeout(() => {
      setLetterSaved(false);
      letterSaveTimerRef.current = null;
    }, 3000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="勇气小屋"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-sm p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        className="qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal border-2 border-[#C98E80]/85 rounded-[32px] max-w-2xl w-full shadow-2xl relative my-auto animate-in zoom-in-95 duration-200 text-[#2A2622] max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header (shrink-0, Row 1 + Row 2 anti-orphan layout) */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[#C98E80]/30 bg-[#FAF7F0]/90">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="qy-3d-standee w-10 h-10 sm:w-14 sm:h-14 rounded-2xl bg-[#F6ECE8] text-[#6D342B] flex items-center justify-center p-1 sm:p-1.5 shadow-inner shrink-0 border border-[#C98E80]">
              <LocationBadgeIllustration type="courage" className="w-full h-full" />
            </div>
            <div className="flex-1 min-w-0">
              <span
                data-testid="v2-courage-header-pinyin"
                className="text-xs font-bold text-[#8E4337] tracking-wide block leading-none mb-0.5 truncate"
              >
                {LANDMARK_PINYIN_LEXICON.courage.pinyin}
              </span>
              <h3 className="text-[17px] sm:text-2xl font-black text-[#2A2622] leading-snug">
                勇气小屋
              </h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleSpeak(
                    '这里是勇气小屋。在这里练习大声说出不，学会把心里的困惑和委屈讲给信任的大人听。'
                  )
                }
                className="qy-3d-clay-pill motion-reduce:transition-none p-2 rounded-xl text-[#6D342B] bg-[#FAF7F0] hover:bg-[#F6ECE8] border border-[#C98E80]/60 focus-visible:ring-4 focus-visible:ring-[#C98E80] min-w-[56px] min-h-[56px] flex items-center justify-center transition-all cursor-pointer shrink-0"
                aria-label="听一听勇气小屋介绍"
              >
                <Volume2 className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="qy-3d-clay-pill motion-reduce:transition-none w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center text-[#5B5248] hover:text-[#2A2622] rounded-full bg-[#FAF7F0] hover:bg-[#F6ECE8] border border-[#C98E80]/60 transition-colors cursor-pointer shrink-0"
                aria-label="离开勇气小屋"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-base text-[#5B5248] font-medium mt-1.5 leading-snug">
            被问到时有话可说，不说也没关系，永远有权利保护自己
          </p>
        </div>

        {/* Scrollable Body (ref={scrollRef} inside flex-1 min-h-0 overflow-y-auto pb-6) */}
        <div
          ref={scrollRef}
          className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 pt-3 sm:pt-4 pb-6"
        >

        {/* Storybook Hero Diorama */}
        <div
          data-testid="v2-modal-scene-stage-courage"
          data-3d-stage="true"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={(e) => handleStagePointer('hero', 4.5, e)}
          onPointerMove={(e) => handleStagePointer('hero', 4.5, e)}
          onPointerUp={resetStagePointer}
          onPointerCancel={resetStagePointer}
          onPointerLeave={resetStagePointer}
          className="qy-3d-diorama-stage touch-pan-y mb-4 rounded-[26px] overflow-hidden shadow-sm bg-[#F6ECE8] border border-[#C98E80]/70"
        >
          <div className="qy-3d-diorama-plane relative" style={getPlaneStyle('hero')}>
            <div className="overflow-hidden rounded-[inherit]">
              <CourageShieldIllustration className="qy-3d-backdrop w-full h-28 sm:h-40 object-cover" />
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
              <div className="qy-3d-specular" style={getSpecularStyle('hero')} />
            </div>
          </div>
        </div>

        {/* 真实可玩互动演练横幅 */}
        <button
          onClick={() => {
            sounds.playWoodLatch?.();
            setIsFriendAsksGameOpen(true);
          }}
          className="qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none w-full min-h-[64px] mb-4 p-3.5 bg-linear-to-r from-[#BA685A] to-[#A65346] hover:brightness-105 text-[#FAF7F0] border border-[#8E4337]/60 rounded-2xl font-black text-sm sm:text-base flex items-center justify-between shadow-sm transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <span className="qy-3d-standee text-2xl" aria-hidden="true">💬</span>
            <span className="text-left">
              <span>开始真实互动演练：《朋友来做客》</span>
              <span className="block text-xs font-normal text-[#F6ECE8] mt-0.5">选择怎么说、跟谁说，面对起哄立刻保护自己</span>
            </span>
          </div>
          <span className="text-xs bg-[#FAF7F0]/20 border border-[#FAF7F0]/30 px-3 py-1.5 rounded-full font-bold shrink-0">
            立刻演练 →
          </span>
        </button>

        {isFriendAsksGameOpen ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsFriendAsksGameOpen(false)}
                className="qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] px-4 py-2.5 bg-[#EFECE5] hover:bg-[#E4DFD4] border border-[#CBBBA0] text-[#2A2622] rounded-xl text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                ← 返回勇气小屋
              </button>
            </div>
            <FriendAsksHomeGame onExit={() => setIsFriendAsksGameOpen(false)} />
          </div>
        ) : (
          <>
            <CompanionStagePresence
              sceneKey="courage_house"
              mood={tab === 'secretBox' ? 'comforting' : 'listening'}
              compact
              className="mb-4"
              bubbleText={
                tab === 'rooms'
                  ? '屋顶家人房、二楼卧室和一楼客厅，挑一扇小窗户看看谁能听见什么话！'
                  : tab === 'blocks'
                    ? '先把自己的感受挑出来，再挑想要什么帮忙，我会稳稳听完。'
                    : tab === 'secretBox'
                      ? '不想讲出来的心事写进小信匣也没关系，只有你自己能打开它。'
                      : '有话可以慢慢说，不想说也能温和说不，我站在你这边。'
              }
              onReplaySpeech={() =>
                handleSpeak(
                  '这里是勇气小屋。在这里练习大声说出不，学会把心里的困惑和委屈讲给信任的大人听。'
                )
              }
            />

            {/* Navigation Tabs - >=56px touch friendly */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 bg-[#F6ECE8]/85 border border-[#C98E80]/60 rounded-2xl mb-6">
          <button
            onClick={() => {
              sounds.playWoodClack?.();
              setTab('toolbox');
            }}
            className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] py-2.5 px-2 rounded-xl text-sm sm:text-base font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'toolbox'
                ? 'bg-[#FAF7F0] text-[#6D342B] shadow-sm border border-[#C98E80]'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="打开三句话工具箱"
          >
            <Shield className="w-4 h-4 text-[#8E4337] shrink-0" />
            <span>三句话工具箱</span>
          </button>
          <button
            onClick={() => {
              sounds.playWoodClack?.();
              setTab('rooms');
            }}
            className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] py-2.5 px-2 rounded-xl text-sm sm:text-base font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'rooms'
                ? 'bg-[#FAF7F0] text-[#6D342B] shadow-sm border border-[#C98E80]'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="打开信息小房子"
          >
            <Home className="w-4 h-4 text-[#8E4337] shrink-0" />
            <span>信息小房子</span>
          </button>
          <button
            onClick={() => {
              sounds.playWoodClack?.();
              setTab('blocks');
            }}
            className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] py-2.5 px-2 rounded-xl text-sm sm:text-base font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'blocks'
                ? 'bg-[#FAF7F0] text-[#6D342B] shadow-sm border border-[#C98E80]'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="打开积木句拼接"
          >
            <Sparkles className="w-4 h-4 text-[#8E4337] shrink-0" />
            <span>积木魔法句</span>
          </button>
          <button
            onClick={() => {
              sounds.playWoodClack?.();
              setTab('secretBox');
            }}
            className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] py-2.5 px-2 rounded-xl text-sm sm:text-base font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'secretBox'
                ? 'bg-[#FAF7F0] text-[#6D342B] shadow-sm border border-[#C98E80]'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="打开不寄出的信心事抽屉"
          >
            <Inbox className="w-4 h-4 text-[#8E4337] shrink-0" />
            <span>心事小抽屉</span>
          </button>
        </div>

        {/* ================= TAB 1: 三句话工具箱 ================= */}
        {tab === 'toolbox' && (
          <div className="space-y-4">
            {/* 表达小拨盘：物理斜角木栓拨盘与伙伴支持神态实时联动 */}
            <div
              data-testid="courage-voice-posture-dial"
              data-posture={voicePosture}
              className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border-2 border-[#C98E80]/85 space-y-3 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h4 className="text-sm sm:text-base font-black text-[#6D342B] flex items-center gap-1.5">
                    <Mic className="w-4 h-4 text-[#B85F52] shrink-0" />
                    <span>表达小拨盘 · 挑一个让你舒服的说话姿态</span>
                  </h4>
                  <p className="text-xs text-[#5B5248] font-medium mt-0.5">
                    拨动木栓选档位：轻柔温和说、坚定立边界，或者先不说去找大人
                  </p>
                </div>
                <span className="qy-3d-clay-pill text-xs font-black px-2.5 py-1 rounded-full bg-[#F6ECE8] text-[#6D342B] border border-[#C98E80]">
                  当前档位：{activePostureMeta.badge}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {COURAGE_VOICE_POSTURES.map((posture) => {
                  const isActive = voicePosture === posture.id;
                  return (
                    <button
                      key={posture.id}
                      type="button"
                      data-testid={posture.testId}
                      aria-pressed={isActive}
                      onClick={() => {
                        sounds.playWoodLatch?.();
                        setVoicePosture(posture.id);
                        recordLandmarkCompanionEcho({
                          placeId: 'courage',
                          childChoiceSummary: `在勇气小屋选择了${posture.label}`,
                          companionReactionText: posture.spokenLine,
                          eventStage: 'ARRANGED_OR_STARTED',
                        });
                        handleSpeak(posture.spokenLine);
                      }}
                      className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3.5 py-2.5 rounded-2xl border-2 text-left transition-all motion-reduce:transition-none cursor-pointer flex flex-col justify-between ${
                        isActive
                          ? 'bg-[#F6ECE8] border-[#B85F52] text-[#6D342B] shadow-2xs'
                          : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:border-[#C98E80]'
                      }`}
                    >
                      <span className="text-xs sm:text-sm font-black block">{posture.label}</span>
                      <span className="text-xs font-bold text-[#6C6359] mt-0.5 block">
                        {posture.badge}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 实体木栓拨盘斜角底座 + 伙伴鼓励神态预览 */}
              <div
                data-testid="courage-companion-posture-preview"
                className="p-3 rounded-2xl bg-[#FAF7F0] border-2 border-[#C98E80]/75 shadow-[inset_0_2px_6px_rgba(109,52,43,0.08),0_4px_0_rgba(184,95,82,0.14)] flex flex-col sm:flex-row items-center gap-3"
              >
                <div className="p-2 rounded-2xl bg-[#F8F0DF] border border-[#CFA66B] shadow-[var(--qy-3d-wood-bevel)] shrink-0">
                  <svg
                    viewBox="0 0 96 60"
                    aria-hidden="true"
                    className="w-20 h-13 shrink-0 overflow-visible"
                  >
                    <path
                      d="M 14 48 A 34 34 0 0 1 82 48"
                      fill="none"
                      stroke="#CFA66B"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    <circle cx="20" cy="34" r="3.5" fill="#3B6E4C" />
                    <circle cx="48" cy="14" r="3.5" fill="#C2813B" />
                    <circle cx="76" cy="34" r="3.5" fill="#B85F52" />
                    <g
                      style={
                        reducedMotion
                          ? {
                              transformOrigin: '48px 48px',
                              transform: `rotate(${activePostureMeta.dialAngleDeg}deg)`,
                            }
                          : {
                              transformOrigin: '48px 48px',
                              transform: `rotate(${activePostureMeta.dialAngleDeg}deg)`,
                              transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                            }
                      }
                      className="motion-reduce:transition-none"
                    >
                      <line
                        x1="48"
                        y1="48"
                        x2="48"
                        y2="20"
                        stroke="#6D342B"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                    </g>
                    <circle cx="48" cy="48" r="6" fill="#8C6239" stroke="#FAF7F0" strokeWidth="1.5" />
                  </svg>
                </div>

                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <img
                    src={activeCompanionMeta.portraitSrc}
                    alt={`${activeCompanionMeta.name}鼓励姿态`}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied === 'true') return;
                      img.dataset.fallbackApplied = 'true';
                      img.src = '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';
                    }}
                    className="qy-3d-standee w-12 h-12 rounded-2xl object-contain bg-[#F8F0DF] border border-[#CFA66B] p-1 shrink-0"
                  />
                  <p className="text-xs sm:text-sm font-bold text-[#2A2622] leading-relaxed">
                    {activePostureMeta.buildCompanionReaction(activeCompanionMeta.name)}
                  </p>
                </div>
              </div>
            </div>

            <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[#C98E80]/75">
              <h4 className="text-base sm:text-lg font-black text-[#2A2622] mb-1">
                当有人好奇问：“你爸爸/妈妈今天怎么没来？”
              </h4>
              <p className="text-sm sm:text-base text-[#5B5248] font-medium">
                你不需要感到难堪，挑最让你舒服的一张话语锦囊：
              </p>
            </div>

            <div className="grid gap-3">
              {[
                {
                  id: 'light',
                  tag: '轻描淡写 · 自然转身',
                  text: '“我爸爸今天有事，今天是我妈妈来接我。你看我画的小恐龙！”',
                  desc: '回答了事实，又自然转向自己想玩的事情。',
                  icon: '🦖'
                },
                {
                  id: 'fact',
                  tag: '简短事实 · 平静说出',
                  text: '“今天奶奶有空，接送安排我们家里大人定好啦。”',
                  desc: '简单自然地说出接送安排，不用过多解释。',
                  icon: '🏡'
                },
                {
                  id: 'boundary',
                  tag: '礼貌边界 · 温柔拒绝',
                  text: '“这是我们家的事，我现在想先去搭积木。”',
                  desc: '不想说的时候，完全有权利温柔地拒绝。',
                  icon: '🧱'
                },
                {
                  id: 'teacher',
                  tag: '求助老师 · 找可信大人',
                  text: '“如果有人故意起哄嘲笑，我直接转身告诉老师。”',
                  desc: '找可信赖的老师或者大人，是对的！',
                  icon: '🤝'
                }
              ].map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    sounds.playWoodClack?.();
                    setActiveSentence(item.id);
                  }}
                  className={`qy-3d-book-stack p-4 rounded-2xl border-1.5 cursor-pointer transition-all min-h-[64px] ${
                    activeSentence === item.id
                      ? 'bg-[#F6ECE8] border-[#C98E80] shadow-sm ring-2 ring-[#C98E80]/40'
                      : 'qy-glass-wood border-[#CBBBA0] hover:border-[#C98E80]'
                  }`}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveSentence(item.id);
                    }
                  }}
                  aria-label={`选择${item.tag}：${item.text}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="qy-3d-standee text-xl">{item.icon}</span>
                      <span className="text-sm sm:text-base font-black text-[#6D342B]">{item.tag}</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e?.stopPropagation?.();
                        handleSpeak(item.text);
                      }}
                      className="qy-3d-clay-pill motion-reduce:transition-none p-2 rounded-xl text-[#6D342B] hover:bg-[#FAF7F0] focus-visible:ring-4 focus-visible:ring-[#C98E80] min-w-[56px] min-h-[56px] flex items-center justify-center transition-all cursor-pointer"
                      aria-label={`朗读句子：${item.text}`}
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-base sm:text-lg font-bold text-[#2A2622] mt-2 leading-snug">
                    {item.text}
                  </p>
                  <p className="text-xs sm:text-sm text-[#5B5248] mt-1 font-medium">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 2: 信息小房子 (3D Cutaway Shadow-Box) ================= */}
        {tab === 'rooms' && (
          <div className="space-y-4">
            <div
              data-3d-stage="true"
              data-diorama-depth="deep"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={(e) => handleStagePointer('house', 4.5, e)}
              onPointerMove={(e) => handleStagePointer('house', 4.5, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className="qy-glass-wood qy-3d-diorama-stage touch-pan-y overflow-hidden p-4 rounded-2xl border border-[#C98E80]/75"
            >
              <div className="qy-3d-diorama-plane relative flex flex-col sm:flex-row items-center gap-4" style={getPlaneStyle('house')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('house')} />
                </div>

                {/* 立体剖面盒阴影景深框 + 3 层点击交互 SVG */}
                <div className="qy-3d-midground relative z-10 w-56 h-72 rounded-2xl bg-[#FAF7F0] border-2 border-[#C98E80]/85 p-1.5 flex items-center justify-center shrink-0 shadow-[inset_0_5px_16px_rgba(109,52,43,0.18),0_6px_0_rgba(184,95,82,0.16)]">
                  <div className="relative w-full h-full rounded-xl overflow-hidden flex items-center justify-center">
                    <img
                      src="/visual-v2/storybook-v5/props/courage_three_floor_house.webp"
                      alt="三层信息小木屋绘本剖面插画"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallbackApplied === 'true') return;
                        img.dataset.fallbackApplied = 'true';
                        img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                      }}
                      className="qy-3d-backdrop w-full h-full object-contain pointer-events-none select-none"
                    />
                    <svg
                      viewBox="0 0 180 225"
                      data-testid="courage-interactive-house-svg"
                      role="group"
                      aria-label="三层信息小木屋互动楼层图"
                      className="absolute inset-0 w-full h-full"
                    >
                    <g
                      role="button"
                      tabIndex={0}
                      aria-pressed={currentRoom === 'family'}
                      aria-label="点击三层楼阁：家人房"
                      data-testid="courage-house-floor-family"
                      onClick={() => {
                        sounds.playWoodLatch?.();
                        sounds.playBell();
                        setCurrentRoom('family');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          sounds.playWoodLatch?.();
                          sounds.playBell();
                          setCurrentRoom('family');
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x="16"
                        y="10"
                        width="148"
                        height="64"
                        rx="10"
                        fill={currentRoom === 'family' ? 'rgba(246, 236, 232, 0.36)' : 'rgba(250, 247, 240, 0.04)'}
                        stroke={currentRoom === 'family' ? '#B85F52' : 'transparent'}
                        strokeWidth="2.8"
                      />
                    </g>
                    <g
                      role="button"
                      tabIndex={0}
                      aria-pressed={currentRoom === 'bedroom'}
                      aria-label="点击二层房间：卧室与好朋友"
                      data-testid="courage-house-floor-bedroom"
                      onClick={() => {
                        sounds.playWoodLatch?.();
                        sounds.playBell();
                        setCurrentRoom('bedroom');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          sounds.playWoodLatch?.();
                          sounds.playBell();
                          setCurrentRoom('bedroom');
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x="16"
                        y="80"
                        width="148"
                        height="64"
                        rx="10"
                        fill={currentRoom === 'bedroom' ? 'rgba(234, 241, 245, 0.36)' : 'rgba(250, 247, 240, 0.04)'}
                        stroke={currentRoom === 'bedroom' ? '#3A6D8C' : 'transparent'}
                        strokeWidth="2.8"
                      />
                    </g>
                    <g
                      role="button"
                      tabIndex={0}
                      aria-pressed={currentRoom === 'living'}
                      aria-label="点击一层大厅：客厅与大家"
                      data-testid="courage-house-floor-living"
                      onClick={() => {
                        sounds.playWoodLatch?.();
                        sounds.playBell();
                        setCurrentRoom('living');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          sounds.playWoodLatch?.();
                          sounds.playBell();
                          setCurrentRoom('living');
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x="16"
                        y="150"
                        width="148"
                        height="66"
                        rx="10"
                        fill={currentRoom === 'living' ? 'rgba(248, 240, 223, 0.36)' : 'rgba(250, 247, 240, 0.04)'}
                        stroke={currentRoom === 'living' ? '#C2813B' : 'transparent'}
                        strokeWidth="2.8"
                      />
                    </g>
                    </svg>
                  </div>
                </div>
                <div className="qy-3d-foreground relative z-10 flex-1 text-center sm:text-left space-y-2">
                  <h4 className="text-base sm:text-lg font-black text-[#2A2622]">三层信息小木屋：说多少、对谁说</h4>
                  <p className="text-sm text-[#5B5248] font-medium">直接点击屋顶家人房、二楼卧室或一楼客厅，点亮暖灯看清边界</p>
                  <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start">
                    <span className={`qy-3d-clay-pill px-2.5 py-1 rounded-full text-xs font-black border ${currentRoom === 'family' ? 'bg-[#F6ECE8] border-[#B85F52] text-[#6D342B]' : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#5B5248]'}`}>
                      🏡 三楼 · 家人房
                    </span>
                    <span className={`qy-3d-clay-pill px-2.5 py-1 rounded-full text-xs font-black border ${currentRoom === 'bedroom' ? 'bg-[#EAF1F5] border-[#3A6D8C] text-[#234358]' : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#5B5248]'}`}>
                      🛏️ 二楼 · 卧室好朋友
                    </span>
                    <span className={`qy-3d-clay-pill px-2.5 py-1 rounded-full text-xs font-black border ${currentRoom === 'living' ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B]' : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#5B5248]'}`}>
                      🛋️ 一楼 · 客厅大家
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                onClick={() => {
                  sounds.playWoodLatch?.();
                  setCurrentRoom('living');
                }}
                className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[72px] p-3 rounded-2xl border-1.5 text-center transition-all cursor-pointer ${
                  currentRoom === 'living'
                    ? 'bg-[#F8F0DF] border-[#CFA66B] text-[#5A3F1B] font-black shadow-xs'
                    : 'qy-glass-wood border-[#CBBBA0] text-[#463E35]'
                }`}
                aria-label="查看客厅信息：谁都能知道的事"
              >
                <span className="text-xl block mb-0.5">🛋️</span>
                <span className="text-sm sm:text-base block font-black">客厅</span>
                <span className="text-xs text-[#6C6359] block font-medium">谁都能知道</span>
              </button>

              <button
                onClick={() => {
                  sounds.playWoodLatch?.();
                  setCurrentRoom('bedroom');
                }}
                className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[72px] p-3 rounded-2xl border-1.5 text-center transition-all cursor-pointer ${
                  currentRoom === 'bedroom'
                    ? 'bg-[#EAF1F5] border-[#8AAEC3] text-[#234358] font-black shadow-xs'
                    : 'qy-glass-wood border-[#CBBBA0] text-[#463E35]'
                }`}
                aria-label="查看卧室信息：好朋友知道的事"
              >
                <span className="text-xl block mb-0.5">🛏️</span>
                <span className="text-sm sm:text-base block font-black">卧室</span>
                <span className="text-xs text-[#6C6359] block font-medium">好朋友知道</span>
              </button>

              <button
                onClick={() => {
                  sounds.playWoodLatch?.();
                  setCurrentRoom('family');
                }}
                className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[72px] p-3 rounded-2xl border-1.5 text-center transition-all cursor-pointer ${
                  currentRoom === 'family'
                    ? 'bg-[#F6ECE8] border-[#C98E80] text-[#6D342B] font-black shadow-xs'
                    : 'qy-glass-wood border-[#CBBBA0] text-[#463E35]'
                }`}
                aria-label="查看家人房信息：家人和可信大人知道的事"
              >
                <span className="text-xl block mb-0.5">🏡</span>
                <span className="text-sm sm:text-base block font-black">家人房</span>
                <span className="text-xs text-[#6C6359] block font-medium">家人和可信大人</span>
              </button>
            </div>

            <div className="qy-glass-wood p-5 rounded-2xl border border-[#C98E80]/70 text-sm sm:text-base space-y-3">
              {currentRoom === 'living' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-base sm:text-lg font-black text-[#5A3F1B] flex items-center gap-1.5">
                      <span>🛋️ 客厅里的信息：</span>
                    </span>
                    <button
                      onClick={() => handleSpeak("客厅里的信息：我的名字、我爱吃草莓蛋糕、我喜欢搭积木。谁都可以知道！")}
                      className="min-w-[56px] min-h-[56px] p-2 flex items-center justify-center text-[#5A3F1B] hover:bg-[#F8F0DF] rounded-xl cursor-pointer"
                      aria-label="朗读客厅信息"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-[#2A2622] font-medium text-base leading-relaxed">
                    我的名字、我爱吃草莓蛋糕、我喜欢搭积木。谁都可以知道！
                  </p>
                </div>
              )}
              {currentRoom === 'bedroom' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-base sm:text-lg font-black text-[#234358] flex items-center gap-1.5">
                      <span>🛏️ 卧室里的信息：</span>
                    </span>
                    <button
                      onClick={() => handleSpeak("卧室里的信息：我有点怕黑、我有两套喜爱的拼图玩具。关系很好的好朋友可以知道。")}
                      className="min-w-[56px] min-h-[56px] p-2 flex items-center justify-center text-[#234358] hover:bg-[#EAF1F5] rounded-xl cursor-pointer"
                      aria-label="朗读卧室信息"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-[#2A2622] font-medium text-base leading-relaxed">
                    我有点怕黑、我有两套喜爱的拼图玩具。关系很好的好朋友可以知道。
                  </p>
                </div>
              )}
              {currentRoom === 'family' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-base sm:text-lg font-black text-[#6D342B] flex items-center gap-1.5">
                      <span>🏡 家人房里的信息：</span>
                    </span>
                    <button
                      onClick={() => handleSpeak("家人房里的信息：家里的小秘密、大人的日程安排。只留给家人和真正信任的人知道。")}
                      className="min-w-[56px] min-h-[56px] p-2 flex items-center justify-center text-[#6D342B] hover:bg-[#F6ECE8] rounded-xl cursor-pointer"
                      aria-label="朗读家人房信息"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-[#2A2622] font-medium text-base leading-relaxed">
                    家里的小秘密、大人的日程安排。只留给家人和真正信任的人知道。
                  </p>
                </div>
              )}

              {/* 身体感觉提问 */}
              <div className="pt-3 border-t border-[#CBBBA0]/50 space-y-2.5">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <span className="text-sm sm:text-base font-bold text-[#463E35]">想一想：想到这些事情时，你的小肚子是？</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playWoodClack?.();
                        setBodyTension('relaxed');
                        setBodyTensionTouched(true);
                        handleSpeak('小肚子松松的，说明这间屋子里的事让你觉得很自在、很安全。');
                      }}
                      className={`qy-3d-clay-pill motion-reduce:transition-none min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-sm font-black border transition-all cursor-pointer ${
                        bodyTension === 'relaxed'
                          ? 'bg-[#EBF2EA] text-[#254A33] border-[#3B6E4C] ring-2 ring-[#8EB296]'
                          : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35]'
                      }`}
                      aria-label="肚子感觉松松的"
                    >
                      松松的 🟢
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playWoodClack?.();
                        setBodyTension('tight');
                        setBodyTensionTouched(true);
                        handleSpeak(
                          '小肚子紧紧的，这是身体在提醒你：这件事让你有点担心或不舒服，你可以不说，也可以找信任的大人帮忙。'
                        );
                      }}
                      className={`qy-3d-clay-pill motion-reduce:transition-none min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-sm font-black border transition-all cursor-pointer ${
                        bodyTension === 'tight'
                          ? 'bg-[#F8F0DF] text-[#5A3F1B] border-[#CFA66B] ring-2 ring-[#E2B96F]'
                          : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35]'
                      }`}
                      aria-label="肚子感觉紧紧的"
                    >
                      紧紧的 🟡
                    </button>
                  </div>
                </div>

                {bodyTensionTouched && (
                  <div
                    data-testid="body-tension-feedback"
                    role="status"
                    className={`p-3 rounded-2xl border text-xs sm:text-sm font-bold leading-relaxed ${
                      bodyTension === 'tight'
                        ? 'bg-[#F8F0DF] border-[#CFA66B] text-[#5A3F1B]'
                        : 'bg-[#EBF2EA] border-[#8EB296] text-[#254A33]'
                    }`}
                  >
                    {bodyTension === 'tight'
                      ? '💛 小肚子紧紧的，这是身体在提醒你：这件事让你有点担心或不舒服。你随时可以说“我现在不想聊这个”，也可以找信任的大人帮忙！'
                      : '💚 小肚子松松的，说明提到这件事时你感觉很自在、很安全。'}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3.5 bg-[#F8F0DF] rounded-2xl border border-[#CFA66B] text-sm sm:text-base text-[#5A3F1B] font-bold flex items-center gap-2">
              <span className="text-xl">🌟</span>
              <span>无论在哪间房间：让我不舒服的事，一定要告诉可信赖的大人！</span>
            </div>
          </div>
        )}
        {/* ================= TAB 3: 积木魔法句 (3D Extruded Mortise-and-Tenon Blocks) ================= */}
        {tab === 'blocks' && (
          <div className="space-y-4">
            <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[#C98E80]/75">
              <h4 className="text-base sm:text-lg font-black text-[#2A2622]">榫卯实木表达积木 · “我感到……我需要……”</h4>
              <p className="text-sm text-[#5B5248] font-medium mt-1">挑一块感受木块和一块需要木块，轻轻拼到一起：</p>
            </div>

            {/* Blocks choice: Feeling */}
            <div>
              <span className="text-sm sm:text-base font-black text-[#6D342B] block mb-2">🪵 我的身体感受木块：</span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { text: '难过', emoji: '😢' },
                  { text: '生气', emoji: '😤' },
                  { text: '想念', emoji: '💌' },
                  { text: '有点累', emoji: '🥱' },
                  { text: '孤单', emoji: '🎈' }
                ].map((f) => {
                  const isActive = feelingPart === f.text;
                  return (
                    <button
                      key={f.text}
                      onClick={() => {
                        sounds.playScaleClink();
                        setFeelingPart(f.text);
                      }}
                      style={
                        isActive && !reducedMotion
                          ? { transform: 'translate3d(0, -2px, 8px)' }
                          : undefined
                      }
                      className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] p-2.5 rounded-2xl text-base font-black border-1.5 transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                        isActive
                          ? 'bg-[#B85F52] text-[#FAF7F0] border-[#8E4337] ring-2 ring-[#F0D59B]/80'
                          : 'qy-glass-wood border-[#C98E80]/75 text-[#463E35] hover:bg-[#F6ECE8]'
                      }`}
                      aria-label={`选择感受积木：${f.text}`}
                    >
                      <span className="qy-3d-standee text-xl">{f.emoji}</span>
                      <span>{f.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Blocks choice: Need */}
            <div>
              <span className="text-sm sm:text-base font-black text-[#5A3F1B] block mb-2">🪄 我需要的帮助木块：</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {[
                  { text: '一个抱抱', emoji: '🤗' },
                  { text: '陪我玩5分钟积木', emoji: '🧱' },
                  { text: '安静一会儿', emoji: '🤫' },
                  { text: '听你讲个故事', emoji: '📖' },
                  { text: '喝一口温水', emoji: '💧' }
                ].map((n) => {
                  const isActive = needPart === n.text;
                  return (
                    <button
                      key={n.text}
                      onClick={() => {
                        sounds.playScaleClink();
                        setNeedPart(n.text);
                      }}
                      style={
                        isActive && !reducedMotion
                          ? { transform: 'translate3d(0, -2px, 8px)' }
                          : undefined
                      }
                      className={`qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] p-3 rounded-2xl text-base font-black border-1.5 transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        isActive
                          ? 'bg-[#C2813B] text-[#FAF7F0] border-[#8E5B24] ring-2 ring-[#F0D59B]/80'
                          : 'qy-glass-wood border-[#CFA66B]/75 text-[#463E35] hover:bg-[#F8F0DF]'
                      }`}
                      aria-label={`选择需要积木：${n.text}`}
                    >
                      <span className="qy-3d-standee text-xl">{n.emoji}</span>
                      <span>{n.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Assembled sentence preview in responsive 3D mortise wooden blocks with magnetic snap preview */}
            <div
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={(e) => handleStagePointer('blocks', 4, e)}
              onPointerMove={(e) => handleStagePointer('blocks', 4, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className="qy-3d-diorama-stage touch-pan-y qy-3d-book-stack overflow-hidden p-5 qy-glass-wood rounded-[26px] border-2 border-[#CFA66B] text-center"
            >
              <div className="qy-3d-diorama-plane relative space-y-3" style={getPlaneStyle('blocks')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('blocks')} />
                </div>
                <span className="qy-3d-foreground relative z-10 text-xs font-black text-[#6C6359] block tracking-wider">🪵 磁吸咬合好的榫卯木块魔法句</span>
                <div
                  data-testid="courage-interlocking-blocks-svg"
                  role="img"
                  aria-label={`榫卯拼接积木：我现在感到${feelingPart}，我需要${needPart}`}
                  className="qy-3d-midground relative z-10 flex flex-wrap items-center justify-center gap-2 py-1"
                >
                  <div className="qy-3d-wood-tile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#F6ECE8] border-2 border-[#B85F52] text-[#6D342B] text-sm sm:text-base font-black">
                    <span className="text-xs text-[#8E4337]">感到</span>
                    <span>{feelingPart}</span>
                    <span aria-hidden="true" className="ml-1 inline-block w-2.5 h-2.5 rounded-full bg-[#B85F52] shadow-[0_0_6px_rgba(184,95,82,0.5)]" />
                  </div>
                  <span aria-hidden="true" className="text-base font-black text-[#8C6239]">⇄</span>
                  <div className="qy-3d-wood-tile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#F8F0DF] border-2 border-[#C2813B] text-[#5A3F1B] text-sm sm:text-base font-black">
                    <span aria-hidden="true" className="mr-1 inline-block w-2.5 h-2.5 rounded-full bg-[#C2813B] shadow-[0_0_6px_rgba(194,129,59,0.5)]" />
                    <span className="text-xs text-[#8C6239]">需要</span>
                    <span>{needPart}</span>
                  </div>
                </div>
                <div className="qy-3d-foreground relative z-10 text-lg sm:text-2xl font-black text-[#2A2622] leading-relaxed flex flex-wrap items-center justify-center gap-1.5">
                  <span>“我现在感到</span>
                  <span className="inline-block px-3 py-1 rounded-xl bg-[#F6ECE8] border border-[#C98E80] text-[#6D342B]">{feelingPart}</span>
                  <span>，我需要</span>
                  <span className="inline-block px-3 py-1 rounded-xl bg-[#F8F0DF] border border-[#CFA66B] text-[#5A3F1B]">{needPart}</span>
                  <span>。”</span>
                </div>
                <div className="qy-3d-foreground relative z-10">
                  <button
                    onClick={() => handleSpeak(`我现在感到${feelingPart}，我需要${needPart}。`)}
                    className="qy-3d-clay-pill min-w-[56px] motion-reduce:transition-none min-h-[56px] px-6 py-2.5 bg-[#F6ECE8] hover:bg-[#EEDAD4] border border-[#C98E80] text-[#6D342B] rounded-2xl text-base font-black inline-flex items-center gap-2 transition-colors cursor-pointer shadow-2xs"
                    aria-label="听一听拼好的积木魔法句"
                  >
                    <Volume2 className="w-5 h-5" />
                    <span>听一听这句话</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: 不寄出的信 ================= */}
        {tab === 'secretBox' && (
          <div className="space-y-4">
            <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border-2 border-[#CFA66B]/85 flex items-center justify-between gap-3">
              <div>
                <h4 className="text-base sm:text-lg font-black text-[#2A2622]">黄铜锁橡木信匣 · 不寄出的信</h4>
                <p className="text-sm text-[#5B5248] font-medium mt-0.5">这里只属于你自己，默认绝对不会给大人看，安心安放感受</p>
              </div>
              <div className="qy-3d-standee w-12 h-12 rounded-2xl bg-[#F8F0DF] border border-[#CFA66B] flex items-center justify-center shrink-0 text-[#8E5B24]">
                <Lock className="w-6 h-6" />
              </div>
            </div>

            {/* 6岁儿童友好：一键点选粘土感心情贴纸 (.qy-3d-clay-pill)，无需打字也能封存心事 */}
            <div>
              <span className="text-xs sm:text-sm font-bold text-[#5B5248] block mb-2">
                点选心情贴纸放入信中（不用打字也可以哦）：
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {MOOD_STICKERS.map((sticker) => (
                  <button
                    key={sticker.label}
                    type="button"
                    onClick={() => {
                      sounds.playWoodClack?.();
                      setSecretLetter((prev) =>
                        prev.trim() ? `${prev} ${sticker.emoji}${sticker.label}` : `${sticker.emoji}${sticker.label}`
                      );
                    }}
                    className="qy-3d-clay-pill motion-reduce:transition-none min-h-[56px] min-w-[56px] p-2.5 bg-[#F6ECE8] hover:bg-[#EDD8D0] border border-[#C98E80] rounded-2xl text-xs sm:text-sm font-black text-[#6D342B] flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                    aria-label={`贴上心情贴纸：${sticker.label}`}
                  >
                    <span className="text-xl" aria-hidden="true">{sticker.emoji}</span>
                    <span>{sticker.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={secretLetter}
              onChange={(e) => setSecretLetter(e.target.value)}
              placeholder="写下或请大朋友帮忙打字：任何今天让你委屈、想念或悄悄难过的事情……放进橡木抽屉后盖上黄铜小锁。"
              rows={4}
              className="min-w-[56px] min-h-[56px] qy-paper-stationary qy-3d-book-stack w-full p-4 rounded-2xl border-2 border-[#CBBBA0] text-base sm:text-lg focus:outline-hidden focus:ring-2 focus:ring-[#CFA66B] font-medium text-[#2A2622]"
              aria-label="写下你的小秘密心事"
            />

            {/* 棉纸折信封与火漆封存具身互动卡 (.qy-3d-book-stack) */}
            <div
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={(e) => handleStagePointer('envelope', 3.5, e)}
              onPointerMove={(e) => handleStagePointer('envelope', 3.5, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className={`qy-glass-wood qy-3d-diorama-stage touch-pan-y qy-3d-book-stack overflow-hidden p-3.5 rounded-2xl border-2 transition-all motion-reduce:transition-none ${
                isEnvelopeFolded
                  ? 'border-[#3B6E4C] bg-[#EBF2EA]/40 shadow-xs'
                  : 'border-[#CFA66B]/85'
              }`}
            >
              <div className="qy-3d-diorama-plane relative flex flex-col sm:flex-row items-center justify-between gap-3" style={getPlaneStyle('envelope')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('envelope')} />
                </div>
                <div className="qy-3d-midground relative z-10 flex items-center gap-3 min-w-0">
                  <svg
                    viewBox="0 0 104 72"
                    data-testid="courage-paper-envelope-svg"
                    data-folded={isEnvelopeFolded ? 'true' : 'false'}
                    role="img"
                    aria-label={
                      isEnvelopeFolded
                        ? '棉纸信封已折好并盖上暖蜡封章'
                        : '敞开的温暖棉纸信封，等待折起心事'
                    }
                    className="qy-3d-standee w-22 h-16 shrink-0 overflow-visible"
                  >
                    {/* 信封底袋 */}
                    <rect
                      x="10"
                      y="22"
                      width="84"
                      height="44"
                      rx="6"
                      fill="#FAF7F0"
                      stroke="#C2813B"
                      strokeWidth="2.2"
                    />
                    {isEnvelopeFolded ? (
                      <g>
                        {/* 折下的封口三角盖 */}
                        <polygon
                          points="10,22 52,50 94,22"
                          fill="#F8F0DF"
                          stroke="#C2813B"
                          strokeWidth="2.2"
                          strokeLinejoin="round"
                        />
                        {/* 暖陶红火漆蜡章 */}
                        <circle
                          cx="52"
                          cy="46"
                          r="9"
                          fill="#B85F52"
                          stroke="#6D342B"
                          strokeWidth="1.8"
                        />
                        <circle cx="52" cy="46" r="4" fill="#F0D59B" />
                      </g>
                    ) : (
                      <g>
                        {/* 敞开的封口盖与露出的棉纸信笺 */}
                        <polygon
                          points="10,22 52,4 94,22"
                          fill="#F8F0DF"
                          stroke="#C2813B"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        <rect
                          x="22"
                          y="14"
                          width="60"
                          height="24"
                          rx="3"
                          fill="#EFECE5"
                          stroke="#CBBBA0"
                          strokeWidth="1.5"
                        />
                        <line x1="30" y1="22" x2="74" y2="22" stroke="#9A7B5C" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="30" y1="29" x2="62" y2="29" stroke="#9A7B5C" strokeWidth="1.5" strokeLinecap="round" />
                      </g>
                    )}
                    {/* 信封前折角 */}
                    <path
                      d="M 10 66 L 42 42 M 94 66 L 62 42"
                      stroke="#CFA66B"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="space-y-0.5">
                    <span className="text-xs sm:text-sm font-black text-[#5A3F1B] block">
                      {isEnvelopeFolded
                        ? '🔒 棉纸信封已折好盖上暖蜡章'
                        : '✉️ 柔软棉纸信封敞开着'}
                    </span>
                    <span className="text-xs text-[#5B5248] font-medium block">
                      {isEnvelopeFolded
                        ? '你的悄悄话已被棉纸轻轻包好，想看时也能随时展开'
                        : '不想打字也没关系，点右侧按钮就能把心事轻轻折进信封里'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="courage-envelope-fold-btn"
                  aria-pressed={isEnvelopeFolded}
                  onClick={() => {
                    sounds.playPaperFold?.();
                    const nextFolded = !isEnvelopeFolded;
                    setIsEnvelopeFolded(nextFolded);
                    if (nextFolded) {
                      recordLandmarkCompanionEcho({
                        placeId: 'courage',
                        childChoiceSummary: '在勇气小屋折好了棉纸信封',
                        companionReactionText: '刚才我们折好了绘本里的小信封。想说的话，可以慢慢说。',
                        eventStage: 'COMPLETED_OBSERVED',
                      });
                      handleSpeak(COURAGE_ENVELOPE_FOLD_LINE);
                    }
                  }}
                  className={`qy-3d-wood-tile relative z-10 min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] px-4 py-2.5 rounded-2xl border-2 text-xs sm:text-sm font-black transition-all motion-reduce:transition-none cursor-pointer shrink-0 ${
                    isEnvelopeFolded
                      ? 'bg-[#EBF2EA] border-[#3B6E4C] text-[#254A33]'
                      : 'bg-[#F8F0DF] hover:bg-[#F0DFBE] border-[#C2813B] text-[#5A3F1B]'
                  }`}
                >
                  {isEnvelopeFolded
                    ? '🔓 已把心事折进棉纸信封（点此展开）'
                    : '✉️ 把心事折进棉纸信封'}
                </button>
              </div>
            </div>

            {letterSaved ? (
              <div
                data-testid="secret-letter-saved-banner"
                role="status"
                className="p-4 bg-[#EBF2EA] border border-[#8EB296] text-[#254A33] rounded-2xl text-base font-black text-center animate-in zoom-in flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5 text-[#3B6E4C]" />
                <span>🔒 心事已经轻轻锁进小抽屉啦。你的感受被好好安放着！</span>
              </div>
            ) : null}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!secretLetter.trim()}
                onClick={handleSaveSecretLetter}
                className="qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] px-8 py-3 bg-[#B85F52] hover:bg-[#9E4E42] disabled:opacity-40 text-[#FAF7F0] rounded-2xl text-base sm:text-lg font-black shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                aria-label="盖上盖子，放进抽屉"
              >
                <Send className="w-5 h-5" />
                <span>盖上盖子，放进抽屉</span>
              </button>
            </div>
          </div>
        )}

        <div className="mt-5">
          {renderStorybookPageFooter({
            pageIndex: COURAGE_TABS.indexOf(tab),
            pageCount: COURAGE_TABS.length,
            onPrev: () => {
              sounds.playClick();
              const idx = COURAGE_TABS.indexOf(tab);
              setTab(COURAGE_TABS[Math.max(0, idx - 1)]);
            },
            onNext: () => {
              sounds.playClick();
              const idx = COURAGE_TABS.indexOf(tab);
              setTab(COURAGE_TABS[Math.min(COURAGE_TABS.length - 1, idx + 1)]);
            },
            prevAriaLabel: '上一页 · 勇气小屋',
            nextAriaLabel: '下一页 · 勇气小屋',
            pageDotLabels: ['第 1 页：回应卡', '第 2 页：小房子', '第 3 页：积木句', '第 4 页：秘密盒']
          })}
        </div>
        </>
        )}
        </div>
      </div>
    </div>
  );
};
