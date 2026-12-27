import React, { useState, useEffect, useRef } from 'react';
import {
  Star,
  Puzzle,
  Award,
  Smile,
  X,
  Volume2,
  CheckCircle2,
  Sparkles,
  Plus,
  Trash2
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { AnimalCompanionId } from '../../../domain/personalization';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import { LANDMARK_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import {
  LocationBadgeIllustration,
  StarlightPuzzleIllustration
} from '../StoryGrove/StoryIllustrations';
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

const STARLIGHT_TABS = ['puzzle', 'strength', 'funnyFailure'] as const;

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const STRENGTH_SEED_STAMPS = [
  { emoji: '🎒', label: '自己收拾好了小书包' },
  { emoji: '🧱', label: '搭积木倒了没有哭又试了一次' },
  { emoji: '🧻', label: '给难过的小伙伴递了纸巾' },
  { emoji: '🎨', label: '安静专注地画完了一幅画' },
  { emoji: '👟', label: '自己认真练习穿鞋系鞋带' },
  { emoji: '🤝', label: '和好朋友商量着轮流玩玩具' },
  { emoji: '🦷', label: '早晚乖乖刷牙洗小脸' },
  { emoji: '🌱', label: '遇到难事深呼吸没有乱发脾气' },
];

const INSPIRATION_TRAITS = [
  '自己收拾好了小书包',
  '搭积木倒了又试了一次',
  '给难过的小伙伴递了纸巾'
];

export const StarlightCabinModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const appState = useApp();
  const { starlightTraits, addStarlightTrait, removeStarlightTrait } = appState;
  const companionId: AnimalCompanionId =
    (appState as unknown as { personalization?: { companionId?: AnimalCompanionId } })?.personalization?.companionId ??
    'guoguo_squirrel';
  const [tab, setTab] = useState<'puzzle' | 'strength' | 'funnyFailure'>('puzzle');
  const [newTraitInput, setNewTraitInput] = useState<string>('');
  const wasOpenRef = useRef<boolean>(false);
  const [traitToRemove, setTraitToRemove] = useState<string | null>(null);
  // Keep every undo in memory while this modal is mounted, without a time limit.
  const [removedTraits, setRemovedTraits] = useState<string[]>([]);
  const [activePieceId, setActivePieceId] = useState<string>('p1');
  const [rebuildVariant, setRebuildVariant] = useState<number>(0);
  const [wateredDewCount, setWateredDewCount] = useState<number>(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const wheelStageRef = useRef<HTMLDivElement>(null);
  const jarStageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotionFlag();
  const [wheelTilt, setWheelTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [wheelSpecular, setWheelSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });
  const [jarSpecular, setJarSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 40,
    y: 30,
    active: false,
  });

  useModalReliability({
    isOpen,
    onClose,
    scrollRef,
    pageKey: tab
  });

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTab('puzzle');
      setNewTraitInput('');
      setTraitToRemove(null);
      setActivePieceId('p1');
      setRebuildVariant(0);
      setWateredDewCount(0);
      setWheelTilt({ x: 0, y: 0 });
      setWheelSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
      setJarSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  const resetWheelPointer = () => {
    setWheelTilt({ x: 0, y: 0 });
    setWheelSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  const resetJarSpecular = () => {
    setJarSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  useEffect(() => {
    if (reducedMotion) {
      resetWheelPointer();
      resetJarSpecular();
    }
  }, [reducedMotion]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      resetWheelPointer();
      resetJarSpecular();
    });
  }, []);

  if (!isOpen) return null;

  const updateWheelFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !wheelStageRef.current || isScrollActivityLocked() || isTouchPointerEvent(e)) {
      if (isScrollActivityLocked() || isTouchPointerEvent(e)) {
        resetWheelPointer();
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
    const rect = wheelStageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setWheelTilt({
      x: Number((-ny * 4).toFixed(3)) || 0,
      y: Number((nx * 4).toFixed(3)) || 0,
    });
    setWheelSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  const updateJarSpecular = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !jarStageRef.current || isScrollActivityLocked() || isTouchPointerEvent(e)) {
      if (isScrollActivityLocked() || isTouchPointerEvent(e)) {
        resetJarSpecular();
      }
      return;
    }
    const rect = jarStageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    setJarSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  const handleSpeak = (text: string) => {
    speechNarrator.speak(text, undefined, undefined, { speakerId: companionId });
  };

  const handleAddTrait = (presetTrait?: string) => {
    const trimmed = (typeof presetTrait === 'string' ? presetTrait : newTraitInput).trim();
    if (!trimmed) return;
    sounds.playBell();
    addStarlightTrait(trimmed);
    if (typeof presetTrait !== 'string') {
      setNewTraitInput('');
    }
    speechNarrator.speak('已记下你的小强项。', undefined, undefined, { speakerId: companionId });
  };

  const handleRemoveTrait = () => {
    if (traitToRemove === null) return;
    if (starlightTraits.includes(traitToRemove)) {
      removeStarlightTrait(traitToRemove);
      setRemovedTraits(prev => [...prev.filter(trait => trait !== traitToRemove), traitToRemove]);
      speechNarrator.speak('卡片移走了。想拿回来时，点撤销就可以。', undefined, undefined, {
        speakerId: companionId,
      });
    }
    setTraitToRemove(null);
  };

  const handleUndoRemove = (trait: string) => {
    if (!starlightTraits.includes(trait)) addStarlightTrait(trait);
    setRemovedTraits(prev => prev.filter(value => value !== trait));
    speechNarrator.speak('卡片回来啦。', undefined, undefined, { speakerId: companionId });
  };

  const PUZZLE_PIECES = [
    { id: 'p1', label: '我喜欢的事', example: '画画、看恐龙绘本', emoji: '🎨' },
    { id: 'p2', label: '我擅长的事', example: '搭高高积木、跑得很快', emoji: '🏃' },
    { id: 'p3', label: '对别人好的方式', example: '递纸巾、借玩具', emoji: '🤝' },
    { id: 'p4', label: '我被爱的方式', example: '晚安拥抱、听故事', emoji: '💛' },
    { id: 'p5', label: '温暖的陪伴', example: '和家人散步、听睡前故事', emoji: '🏡' },
    { id: 'p6', label: '我在学的新本领', example: '自己系鞋带、收拾书包', emoji: '🌱' }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="星光木屋"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-sm p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        className="qy-paper-cream qy-landscape-scroll-modal border-2 border-[#96A1C7]/85 rounded-[32px] max-w-2xl w-full shadow-2xl relative my-auto animate-in zoom-in-95 duration-200 text-[#2A2622] flex flex-col max-h-[92dvh] overflow-hidden"
      >
        {/* Header: Row 1 (Icon + Pinyin/Title + Audio + Close), Row 2 (Full-width Subtitle) */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[#96A1C7]/45 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-2xl bg-[#ECEFF6] text-[#2C365C] flex items-center justify-center p-1 shadow-inner shrink-0 border border-[#96A1C7]">
                <LocationBadgeIllustration type="starlight" className="w-full h-full" />
              </div>
              <div className="min-w-0 flex-1">
                <span
                  data-testid="v2-starlight-header-pinyin"
                  className="text-xs font-bold text-[#4A5580] tracking-wide block leading-tight mb-0.5"
                >
                  {LANDMARK_PINYIN_LEXICON.starlight.pinyin}
                </span>
                <h3 className="text-[16px] sm:text-2xl leading-snug font-black text-[#2A2622]">
                  <span className="whitespace-nowrap">星光木屋</span>{' '}
                  <span className="whitespace-nowrap">· 我是谁拼图</span>
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() =>
                  handleSpeak(
                    '这里是星光木屋。在夜空树梢上点亮属于你的爱好、特长与好朋友，每一块拼图都在照亮闪闪发光的你。'
                  )
                }
                className="qy-3d-clay-pill p-2 rounded-xl bg-[#FAF7F0] text-[#2C365C] hover:bg-[#ECEFF6] border border-[#96A1C7]/60 w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer shrink-0"
                aria-label="听一听星光木屋介绍"
              >
                <Volume2 className="w-5 h-5" />
              </button>
              <button
                onClick={onClose}
                className="qy-3d-clay-pill text-[#5B5248] hover:text-[#2A2622] p-2 rounded-full bg-[#FAF7F0] hover:bg-[#ECEFF6] border border-[#96A1C7]/60 cursor-pointer w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center shrink-0"
                aria-label="离开星光木屋"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#5B5248] font-medium leading-snug">
            爱好、善良、勇气和被爱——拼在一起就是无比灿烂的你
          </p>
        </div>

        <div ref={scrollRef} className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 pb-6">

        {/* Storybook Hero Illustration */}
        <div className="mb-4 rounded-[26px] overflow-hidden shadow-sm bg-[#2C365C]">
          <StarlightPuzzleIllustration className="w-full h-32 sm:h-40 object-cover" />
        </div>

        <CompanionStagePresence
          sceneKey="starlight_cabin"
          mood="cheering"
          compact
          className="mb-4"
          bubbleText={
            tab === 'strength'
              ? `你已经在培养瓶里种下了 ${starlightTraits.length} 株真实的小强项，不用催，我陪你慢慢浇水！`
              : tab === 'funnyFailure'
                ? '没拼好的积木还能变成小拱桥或小猫城堡，多试几次本身就闪闪发光！'
                : '六块星光拼图每一块都算你的光芒，先点一块看看完整的自己。'
          }
          onReplaySpeech={() =>
            handleSpeak(
              '这里是星光木屋。在夜空树梢上点亮属于你的爱好、特长与好朋友，每一块拼图都在照亮闪闪发光的你。'
            )
          }
        />

        {/* Navigation - min-h-[56px] */}
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-[#ECEFF6]/85 border border-[#96A1C7]/60 rounded-2xl mb-6">
          <button
            onClick={() => {
              sounds.playWoodLatch?.();
              setTab('puzzle');
            }}
            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2.5 px-2 rounded-xl text-sm sm:text-base font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'puzzle'
                ? 'bg-[#FAF7F0] text-[#2C365C] border border-[#96A1C7] ring-2 ring-[#96A1C7]/45'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="打开我是谁拼图"
          >
            <Puzzle className="w-4 h-4 text-[#4A5580] shrink-0" />
            <span>“我是谁”拼图</span>
          </button>
          <button
            onClick={() => {
              sounds.playWoodLatch?.();
              setTab('strength');
            }}
            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2.5 px-2 rounded-xl text-sm sm:text-base font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'strength'
                ? 'bg-[#FAF7F0] text-[#2C365C] border border-[#96A1C7] ring-2 ring-[#96A1C7]/45'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="打开强项花园"
          >
            <Award className="w-4 h-4 text-[#4A5580] shrink-0" />
            <span>强项花园</span>
          </button>
          <button
            onClick={() => {
              sounds.playWoodLatch?.();
              setTab('funnyFailure');
            }}
            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2.5 px-2 rounded-xl text-sm sm:text-base font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'funnyFailure'
                ? 'bg-[#FAF7F0] text-[#2C365C] border border-[#96A1C7] ring-2 ring-[#96A1C7]/45'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="打开好玩的失败"
          >
            <Smile className="w-4 h-4 text-[#4A5580] shrink-0" />
            <span>好玩的失败</span>
          </button>
        </div>

        {/* ================= TAB 1: “我是谁”拼图 ================= */}
        {tab === 'puzzle' && (
          <div className="space-y-4">
            <div
              ref={wheelStageRef}
              data-testid="starlight-wheel-diorama-stage"
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={updateWheelFromPointer}
              onPointerMove={updateWheelFromPointer}
              onPointerUp={resetWheelPointer}
              onPointerCancel={resetWheelPointer}
              onPointerLeave={resetWheelPointer}
              className="qy-3d-diorama-stage touch-pan-y qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[#96A1C7]/80 overflow-hidden"
            >
              <div
                className="qy-3d-diorama-plane relative flex flex-col sm:flex-row items-center gap-4"
                style={
                  reducedMotion
                    ? undefined
                    : {
                        transform: `rotateX(${wheelTilt.x}deg) rotateY(${wheelTilt.y}deg)`,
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
                        '--qy-specular-x': `${wheelSpecular.x}%`,
                        '--qy-specular-y': `${wheelSpecular.y}%`,
                        opacity: reducedMotion || !wheelSpecular.active ? 0 : 1,
                      } as React.CSSProperties
                    }
                  />
                </div>
                {/* Six Equal-Area Interlocking Interactive Starlight Puzzle Disc (>=56px per wedge) */}
                <div className="qy-3d-midground shrink-0">
                  <svg
                    viewBox="0 0 160 160"
                    data-testid="starlight-interactive-wheel"
                    role="group"
                    aria-label="六块等大星光互动拼图盘"
                    className="w-56 h-56 shrink-0 overflow-visible qy-3d-standee"
                  >
                    <circle cx="80" cy="80" r="70" fill="#ECEFF6" stroke="#96A1C7" strokeWidth="2.2" />
                    {[0, 60, 120, 180, 240, 300].map((deg, idx) => {
                      const piece = PUZZLE_PIECES[idx];
                      const isSelected = activePieceId === piece.id;
                      return (
                        <g
                          key={piece.id}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          aria-label={`点亮拼图块：${piece.label}`}
                          data-testid={`starlight-wheel-wedge-${idx}`}
                          transform={`rotate(${deg} 80 80)`}
                          onClick={() => {
                            sounds.playLanternGlow?.();
                            setActivePieceId(piece.id);
                            handleSpeak(`${piece.label}：比如${piece.example}`);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              sounds.playLanternGlow?.();
                              setActivePieceId(piece.id);
                              handleSpeak(`${piece.label}：比如${piece.example}`);
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <path
                            d="M 80 80 L 80 14 A 66 66 0 0 1 137.2 47 Z"
                            fill={isSelected ? '#F0D59B' : idx % 2 === 0 ? '#F8F0DF' : '#EBF2EA'}
                            stroke={isSelected ? '#C2813B' : '#9A7B5C'}
                            strokeWidth={isSelected ? '3' : '1.5'}
                            opacity="0.96"
                          />
                          <text
                            x="103"
                            y="46"
                            fontSize="13"
                            textAnchor="middle"
                            transform={`rotate(${-deg} 103 42)`}
                          >
                            {piece.emoji}
                          </text>
                        </g>
                      );
                    })}
                    <circle cx="80" cy="80" r="21" fill="#FAF7F0" stroke="#CFA66B" strokeWidth="2.4" />
                    <text x="80" y="85" textAnchor="middle" fontSize="14" fontWeight="900" fill="#5A3F1B">我</text>
                  </svg>
                </div>
                <div className="qy-3d-foreground flex-1 text-center sm:text-left space-y-1.5">
                  <h4 className="text-base sm:text-lg font-black text-[#2A2622]">六块等大星光拼图盘 · 看见完整的自己</h4>
                  <p className="text-sm text-[#5B5248] font-medium">
                    直接点转盘上的小块或下面卡片：每一块星光拼图都同样珍贵，它们一起照亮独一无二的你！
                  </p>
                  {(() => {
                    const selectedPiece = PUZZLE_PIECES.find((p) => p.id === activePieceId) || PUZZLE_PIECES[0];
                    return (
                      <div
                        style={reducedMotion ? undefined : { transform: 'translate3d(0, -2px, 18px)' }}
                        className="qy-3d-book-stack inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F0] border-2 border-[#CFA66B] text-xs sm:text-sm font-black text-[#5A3F1B]"
                      >
                        <span>{selectedPiece.emoji}</span>
                        <span>正在点亮：{selectedPiece.label} · {selectedPiece.example}</span>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PUZZLE_PIECES.map((piece) => {
                const isSelected = activePieceId === piece.id;
                return (
                  <button
                    key={piece.id}
                    onClick={() => {
                      sounds.playLanternGlow?.();
                      setActivePieceId(piece.id);
                      handleSpeak(`${piece.label}：比如${piece.example}`);
                    }}
                    aria-pressed={isSelected}
                    style={
                      isSelected && !reducedMotion
                        ? { transform: 'translate3d(0, -2px, 18px)' }
                        : undefined
                    }
                    className={`qy-3d-wood-tile min-h-[96px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] p-4 rounded-2xl border-2 text-center flex flex-col justify-between items-center cursor-pointer ${
                      isSelected
                        ? 'bg-[#F8F0DF] border-[#C2813B] ring-2 ring-[#F0D59B]/75'
                        : 'qy-glass-wood border-[#96A1C7]/80 hover:border-[#CFA66B]'
                    }`}
                    aria-label={`${piece.label}：${piece.example}，点击朗读`}
                  >
                    <span className="qy-3d-standee text-3xl mb-1">{piece.emoji}</span>
                    <span className="text-base font-black text-[#2A2622]">{piece.label}</span>
                    <span className="text-xs sm:text-sm text-[#5B5248] mt-1 font-medium">{piece.example}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-sm sm:text-base text-[#2C365C] text-center leading-relaxed font-bold bg-[#ECEFF6]/80 p-3 rounded-2xl border border-[#96A1C7]/70">
              💡 你的身上有很多面闪光的拼图。无论何时，你都是世界上独一无二的可爱宝贝。
            </p>
          </div>
        )}

        {/* ================= TAB 2: 强项卡 (生态瓶培育花园) ================= */}
        {tab === 'strength' && (
          <div className="space-y-4">
            <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[#8EB296]/80 space-y-3">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row items-center gap-4 min-w-0">
                  <div
                    ref={jarStageRef}
                    data-3d-stage="true"
                    data-reduced-motion={reducedMotion ? 'true' : 'false'}
                    onPointerDown={updateJarSpecular}
                    onPointerMove={updateJarSpecular}
                    onPointerUp={resetJarSpecular}
                    onPointerCancel={resetJarSpecular}
                    onPointerLeave={resetJarSpecular}
                    className="qy-3d-diorama-stage touch-pan-y relative w-40 h-36 rounded-2xl bg-[#FAF7F0] border border-[#8EB296]/70 p-1.5 flex items-center justify-center shrink-0 overflow-hidden"
                  >
                    <div className="qy-3d-diorama-plane relative w-full h-full flex items-center justify-center">
                      <img
                        src="/visual-v2/storybook-v5/props/starlight_terrarium_jar_blooms.webp"
                        alt="星光生态玻璃培养瓶"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied === 'true') return;
                          img.dataset.fallbackApplied = 'true';
                          img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                        }}
                        className="qy-3d-midground w-full h-full object-contain opacity-90 pointer-events-none select-none"
                      />
                      <svg
                        viewBox="0 0 140 120"
                        data-testid="starlight-terrarium-jar"
                        data-watered={wateredDewCount > 0 ? 'true' : 'false'}
                        role="img"
                        aria-label={`星光生态培养瓶：已有 ${starlightTraits.length} 株强项嫩芽`}
                        className="qy-3d-standee absolute inset-0 w-full h-full pointer-events-none"
                      >
                        <path
                          d="M 48 20 L 92 20 L 106 38 C 110 46 112 58 110 88 C 108 104 98 112 70 112 C 42 112 32 104 30 88 C 28 58 30 46 34 38 Z"
                          fill={wateredDewCount > 0 ? 'rgba(234, 245, 240, 0.22)' : 'transparent'}
                          stroke="#6F8E6F"
                          strokeWidth="1.8"
                        />
                        {starlightTraits.length === 0 ? (
                          <g>
                            <circle cx="70" cy="64" r="3.5" fill="#F0D59B" opacity="0.9" />
                          </g>
                        ) : (
                          starlightTraits.slice(0, 6).map((_, sIdx) => {
                            const xs = [46, 58, 70, 82, 94, 64];
                            const heights = [26, 36, 44, 34, 24, 30];
                            const sx = xs[sIdx];
                            const topY = 84 - heights[sIdx];
                            return (
                              <g key={sIdx} data-testid={`starlight-terrarium-sprout-${sIdx}`}>
                                <path
                                  d={`M ${sx} 86 Q ${sx + (sIdx % 2 === 0 ? -4 : 4)} ${(86 + topY) / 2} ${sx} ${topY}`}
                                  fill="none"
                                  stroke="#3B6E4C"
                                  strokeWidth="2.4"
                                  strokeLinecap="round"
                                />
                                <ellipse cx={sx - 5} cy={topY + 8} rx="5" ry="3" transform={`rotate(-25 ${sx - 5} ${topY + 8})`} fill="#68A377" />
                                <ellipse cx={sx + 5} cy={topY + 12} rx="5" ry="3" transform={`rotate(25 ${sx + 5} ${topY + 12})`} fill="#8EB296" />
                                <circle cx={sx} cy={topY} r={wateredDewCount > 0 ? '4.8' : '3.8'} fill="#F0D59B" stroke="#C2813B" strokeWidth="1.2" />
                              </g>
                            );
                          })
                        )}
                        {wateredDewCount > 0 ? (
                          <g data-testid="starlight-terrarium-dewdrops">
                            <circle cx="48" cy="34" r="3" fill="#7EA6BF" />
                            <circle cx="70" cy="28" r="3.4" fill="#7EA6BF" />
                            <circle cx="90" cy="36" r="2.8" fill="#7EA6BF" />
                            <circle cx="58" cy="48" r="2.6" fill="#F0D59B" />
                            <circle cx="84" cy="50" r="2.6" fill="#F0D59B" />
                          </g>
                        ) : null}
                      </svg>
                      <div
                        aria-hidden="true"
                        className="qy-3d-specular"
                        style={
                          {
                            '--qy-specular-x': `${jarSpecular.x}%`,
                            '--qy-specular-y': `${jarSpecular.y}%`,
                            opacity: reducedMotion ? 0 : jarSpecular.active ? 1 : 0.45,
                          } as React.CSSProperties
                        }
                      />
                    </div>
                  </div>
                  <div className="text-center sm:text-left min-w-0">
                    <h4 className="text-base sm:text-lg font-black text-[#254A33]">星光生态培养瓶 · 我的强项小花园</h4>
                    <p className="text-sm text-[#5B5248] font-medium mt-0.5">
                      不说“你最棒”，而是种下你真真实实做到的小本领嫩芽
                    </p>
                    <p className="text-xs font-bold text-[#3B6E4C] mt-1.5">
                      {starlightTraits.length === 0
                        ? '🌱 玻璃瓶里的泥土准备好了，选一颗小种子试试看'
                        : `🌿 瓶子里已经长出 ${starlightTraits.length} 株闪闪发光的小嫩芽`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="starlight-water-sprouts-btn"
                  aria-label="用星光小水壶给强项嫩芽浇水"
                  onClick={() => {
                    sounds.playWaterSplash?.();
                    setWateredDewCount((prev) => prev + 1);
                    handleSpeak(
                      '哗啦啦，星光小水壶浇下亮晶晶的露珠，你的小强项嫩芽长得更精神啦！'
                    );
                  }}
                  className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-2.5 rounded-2xl bg-[#EAF1F5] hover:bg-[#DCE8EE] border-1.5 border-[#8AAEC3] text-[#234358] font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  <img
                    src="/visual-v2/storybook-v4/props/starlight_watering_can.webp"
                    alt="星光小水壶"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied === 'true') return;
                      img.dataset.fallbackApplied = 'true';
                      img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                    }}
                    className={`w-9 h-9 object-contain shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
                      wateredDewCount > 0 ? '-rotate-12' : ''
                    }`}
                  />
                  <span>给嫩芽浇星光水</span>
                </button>
              </div>
              {wateredDewCount > 0 ? (
                <div
                  role="status"
                  data-testid="starlight-watered-bloom-note"
                  className="p-2.5 rounded-xl bg-[#EBF2EA] border border-[#8EB296]/80 text-xs sm:text-sm font-bold text-[#254A33]"
                >
                  💧 亮晶晶的星光露珠落进培养瓶啦，每一株真实的小强项都在慢慢舒展叶片！
                </div>
              ) : null}
              <div>
                <span className="text-xs sm:text-sm font-black text-[#2C365C] block mb-2">
                  🌱 点一点强项小种子，种进你的星光培养瓶（不用打字哦）：
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STRENGTH_SEED_STAMPS.map((seed, idx) => {
                    const isPlanted = starlightTraits.includes(seed.label);
                    return (
                      <button
                        key={seed.label}
                        type="button"
                        data-testid={`starlight-seed-stamp-${idx}`}
                        onClick={() => handleAddTrait(seed.label)}
                        className={`qy-3d-clay-pill min-h-[64px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] p-2.5 rounded-2xl border-2 text-left flex items-center gap-2 cursor-pointer ${
                          isPlanted
                            ? 'bg-[#F8F0DF] border-[#CFA66B] text-[#5A3F1B] font-black ring-2 ring-[#F0D59B]/65'
                            : 'bg-[#FAF7F0] hover:bg-[#ECEFF6] border-[#96A1C7]/75 text-[#2C365C] font-bold'
                        }`}
                        aria-label={`种下强项种子：${seed.label}`}
                      >
                        <span className="text-2xl shrink-0">{seed.emoji}</span>
                        <span className="text-xs leading-snug line-clamp-2">{seed.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {starlightTraits.length === 0 ? (
              <div
                data-testid="starlight-empty-traits"
                className="p-4 rounded-2xl qy-glass-wood qy-3d-book-stack border-2 border-dashed border-[#96A1C7]/80 space-y-3"
              >
                <div data-testid="starlight-empty-illustration" role="img" aria-label="星光照着等待种子的花园" className="rounded-2xl overflow-hidden">
                  <StarlightPuzzleIllustration className="w-full h-32" />
                </div>
                <p className="text-sm sm:text-base font-bold text-[#463E35]">
                  生态瓶里正等着第一颗小强项种子呢！如果下面的小事你做过，可以记下来，也可以自己写：
                </p>
                <div className="flex flex-wrap gap-2">
                  {INSPIRATION_TRAITS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => handleAddTrait(sample)}
                      className="qy-3d-clay-pill min-h-[64px] min-w-[56px] focus-visible:ring-4 px-3.5 py-2 rounded-2xl bg-[#ECEFF6] hover:bg-[#DDE3F0] border border-[#96A1C7] text-xs sm:text-sm font-black text-[#2C365C] flex items-center gap-1.5 cursor-pointer"
                      aria-label={`添加灵感强项：${sample}`}
                    >
                      <Plus className="w-4 h-4 text-[#4A5580] shrink-0" />
                      <span>{sample}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {starlightTraits.map((t) => (
                  <div
                    key={t}
                    className="qy-3d-book-stack min-h-[56px] pl-4 pr-2 py-2 rounded-2xl qy-glass-wood border border-[#8EB296] text-sm sm:text-base font-black text-[#254A33] flex items-center gap-2 max-w-full"
                  >
                    <Sparkles className="w-4 h-4 text-[#C2813B] shrink-0" />
                    <span className="min-w-0 break-words">{t}</span>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setTraitToRemove(t);
                        speechNarrator.speak('想移走这张卡片吗？也可以先留下它。', undefined, undefined, {
                          speakerId: companionId,
                        });
                      }}
                      className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] focus-visible:ring-4 rounded-xl text-[#6C6359] hover:text-[#6D342B] hover:bg-[#F6ECE8] flex items-center justify-center cursor-pointer shrink-0"
                      aria-label={`移除强项：${t}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {traitToRemove !== null && (
              <div role="group" aria-label="确认移除卡片" className="p-4 qy-glass-wood qy-3d-book-stack border-2 border-[#96A1C7] rounded-2xl space-y-3">
                <p className="font-bold break-words">想把“{traitToRemove}”这张卡片移走吗？移走后还可以撤销。</p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => setTraitToRemove(null)} aria-label="留下这张卡片"
                    className="qy-3d-clay-pill min-h-[64px] min-w-[56px] px-4 rounded-xl bg-[#ECEFF6] border border-[#96A1C7] text-[#2C365C] font-bold focus-visible:ring-4 cursor-pointer">
                    先留下
                  </button>
                  <button type="button" onClick={handleRemoveTrait} aria-label="确认移除这张卡片"
                    className="qy-3d-clay-pill min-h-[64px] min-w-[56px] px-4 rounded-xl bg-[#EFECE5] border border-[#B5AA99] text-[#463E35] font-bold focus-visible:ring-4 cursor-pointer">
                    移走卡片
                  </button>
                </div>
              </div>
            )}

            {removedTraits.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#ECEFF6] border border-[#96A1C7] space-y-2">
                <p role="status" className="font-bold text-[#2C365C]">刚移走的卡片，还可以拿回来：</p>
                {removedTraits.map(trait => (
                  <button key={trait} type="button" onClick={() => handleUndoRemove(trait)} aria-label={`撤销移除：${trait}`}
                    className="qy-3d-wood-tile w-full min-h-[64px] min-w-[56px] px-4 py-3 rounded-xl bg-[#FAF7F0] border border-[#96A1C7] text-[#2C365C] font-bold text-left break-words focus-visible:ring-4 cursor-pointer">
                    撤销移除：{trait}
                  </button>
                ))}
              </div>
            )}

            {/* Add new trait */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <input
                type="text"
                value={newTraitInput}
                onChange={(e) => setNewTraitInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleAddTrait();
                  }
                }}
                placeholder="添加我的新强项（例如：学会了收拾书包、会安慰哭泣的小伙伴）"
                className="flex-1 min-h-[56px] text-base px-4 py-3 rounded-2xl border-2 border-[#CBBBA0] bg-[#FAF7F0] focus:outline-hidden focus:ring-2 focus:ring-[#96A1C7] font-medium text-[#2A2622]"
                aria-label="输入我的新强项"
              />
              <button
                type="button"
                onClick={() => handleAddTrait()}
                disabled={!newTraitInput.trim()}
                className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-6 py-3 bg-[#4A5580] hover:bg-[#3A4469] disabled:opacity-40 text-[#FAF7F0] rounded-2xl text-base font-black shrink-0 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                aria-label="把新强项记下来"
              >
                <Plus className="w-5 h-5" />
                <span>记下来</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= TAB 3: 好玩的失败 (失败实验小手账) ================= */}
        {tab === 'funnyFailure' && (
          <div className="space-y-4">
            <div className="qy-glass-wood qy-3d-book-stack p-6 rounded-[26px] border-1.5 border-[#CFA66B] text-center space-y-4">
              <div className="qy-3d-standee w-52 h-36 mx-auto rounded-2xl bg-[#F8F0DF] border border-[#CFA66B]/70 flex items-center justify-center shadow-inner overflow-hidden">
                <img
                  src={
                    rebuildVariant === 0
                      ? '/visual-v2/storybook-v6/starlight_rebuild_tower.webp'
                      : rebuildVariant === 1
                        ? '/visual-v2/storybook-v6/starlight_rebuild_arch.webp'
                        : '/visual-v2/storybook-v6/starlight_rebuild_castle.webp'
                  }
                  alt={
                    rebuildVariant === 0
                      ? '歪歪斜斜也没关系的小高塔绘本插画'
                      : rebuildVariant === 1
                        ? '彩虹小拱桥积木绘本插画'
                        : '笑眯眯的小猫城堡积木绘本插画'
                  }
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied === 'true') return;
                    img.dataset.fallbackApplied = 'true';
                    img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
              <p
                data-testid="starlight-failure-variant-label"
                className="text-xs font-black text-[#5A3F1B] bg-[#FAF7F0] inline-block px-3 py-1 rounded-full border border-[#CFA66B]/70"
              >
                {rebuildVariant === 0
                  ? '造型 1：歪歪斜斜也没关系的小高塔'
                  : rebuildVariant === 1
                    ? '造型 2：用倒掉的积木搭出彩虹小拱桥'
                    : '造型 3：改成笑眯眯的小猫城堡'}
              </p>
              <h4 className="text-xl sm:text-2xl font-black text-[#2A2622]">试验小手账：积木倒了？笑一笑继续搭！</h4>
              <p className="text-base sm:text-lg text-[#5B5248] leading-relaxed max-w-md mx-auto font-medium">
                搭不好的积木也能继续玩，系不好的鞋带明天再试一次。没做好也没关系，我正在认真学新东西呢！
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  data-testid="starlight-failure-transform-btn"
                  onClick={() => {
                    sounds.playWoodLatch?.();
                    const next = (rebuildVariant + 1) % 3;
                    setRebuildVariant(next);
                    const lines = [
                      '又变回歪歪斜斜可爱小塔啦，多试几次就会更稳哦！',
                      '哇！倒掉的积木变成彩虹小拱桥啦！',
                      '嘿！换一种方法，搭出了笑眯眯的小猫城堡！'
                    ];
                    handleSpeak(lines[next]);
                  }}
                  className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-5 py-3 bg-[#FAF7F0] hover:bg-[#F8F0DF] text-[#5A3F1B] border-2 border-[#CFA66B] rounded-2xl text-base font-black cursor-pointer inline-flex items-center gap-2"
                >
                  <span>换一种奇思妙想搭法 ✨</span>
                </button>
                <button
                  onClick={() => {
                    sounds.playWarmBloom?.();
                    handleSpeak("搭不好的积木也能继续玩，没做好也没关系，我正在学新东西！给勇敢尝试的自己鼓鼓掌！");
                  }}
                  className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-8 py-3 bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FAF7F0] rounded-2xl text-base sm:text-lg font-black cursor-pointer inline-flex items-center gap-2"
                  aria-label="给勇敢尝试的自己鼓鼓掌"
                >
                  <Volume2 className="w-5 h-5" />
                  <span>给勇敢尝试的自己鼓鼓掌 👏</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5">
          {renderStorybookPageFooter({
            pageIndex: STARLIGHT_TABS.indexOf(tab),
            pageCount: STARLIGHT_TABS.length,
            onPrev: () => {
              sounds.playClick();
              const idx = STARLIGHT_TABS.indexOf(tab);
              setTab(STARLIGHT_TABS[Math.max(0, idx - 1)]);
            },
            onNext: () => {
              sounds.playClick();
              const idx = STARLIGHT_TABS.indexOf(tab);
              setTab(STARLIGHT_TABS[Math.min(STARLIGHT_TABS.length - 1, idx + 1)]);
            },
            prevAriaLabel: '上一页 · 星光木屋',
            nextAriaLabel: '下一页 · 星光木屋',
            pageDotLabels: ['第 1 页：我喜欢', '第 2 页：我擅长', '第 3 页：我想试']
          })}
        </div>
        </div>
      </div>
    </div>
  );
};
