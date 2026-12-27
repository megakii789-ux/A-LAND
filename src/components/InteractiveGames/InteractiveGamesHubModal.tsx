import { MINI_GAME_PINYIN_LEXICON } from '../../domain/language/pinyinLexicon';
import { StorybookSymbol } from './StorybookPresentation';
import React, { useState, useRef, useEffect } from 'react';
import { CrayonDetectiveGame } from './CrayonDetectiveGame/CrayonDetectiveGame';
import { FriendAsksHomeGame } from './FriendAsksHomeGame/FriendAsksHomeGame';
import { ToyBoatNegotiationGame } from './ToyBoatNegotiationGame/ToyBoatNegotiationGame';
import { TransferScenariosModal } from './TransferLab/TransferScenariosModal';
import { ForestBridgeGame } from './ForestBridgeGame/ForestBridgeGame';
import { BlockBuilderGame } from './BlockBuilderGame/BlockBuilderGame';
import { ShapeMosaicGame } from './ShapeMosaicGame/ShapeMosaicGame';
import { useModalReliability } from '../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../common/StorybookStageShell';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import { ContentAuditRegistry } from '../../domain/cognitive/ContentAuditRegistry';
import {
  ensureGlobalScrollListeners,
  hasTouchExceededTapThreshold,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../utils/scrollInteractionGuard';

export type AdventureHubGameId =
  | 'detective'
  | 'friend_asks'
  | 'boat'
  | 'transfer'
  | 'forest_bridge'
  | 'block_builder'
  | 'shape_mosaic';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialGame?: AdventureHubGameId;
}

export const InteractiveGamesHubModal: React.FC<Props> = ({
  isOpen,
  onClose,
  initialGame = 'detective',
}) => {
  const [activeGame, setActiveGame] = useState<AdventureHubGameId>(initialGame);
  const [isTransferOpen, setIsTransferOpen] = useState(initialGame === 'transfer');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const headerStageRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const downOriginRef = useRef<{ x: number; y: number } | null>(null);
  const touchDragCanceledRef = useRef(false);
  const reducedMotion = useReducedMotionFlag();
  const [headerTilt, setHeaderTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [headerSpecular, setHeaderSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      touchDragCanceledRef.current = true;
      setHeaderTilt({ x: 0, y: 0 });
      setHeaderSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
    });
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setHeaderTilt({ x: 0, y: 0 });
      setHeaderSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
  }, [reducedMotion]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveGame(initialGame);
    setIsTransferOpen(initialGame === 'transfer');
  }, [isOpen, initialGame]);

  useEffect(() => {
    if (!isOpen) return;
    const key = isTransferOpen ? 'transfer' : activeGame;
    const activeTabEl = tabRefs.current[key];
    if (activeTabEl && typeof activeTabEl.scrollIntoView === 'function') {
      try {
        activeTabEl.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          inline: 'nearest',
          block: 'nearest',
        });
      } catch {
        // ignore in mock DOM environments
      }
    }
  }, [isOpen, activeGame, isTransferOpen, reducedMotion]);

  const handleCloseHub = () => {
    speechNarrator.stop();
    setIsTransferOpen(false);
    onClose();
  };

  const handleCloseHubRef = useRef(handleCloseHub);
  handleCloseHubRef.current = handleCloseHub;
  const stableCloseHubRef = useRef(() => {
    handleCloseHubRef.current();
  });

  useModalReliability({
    isOpen,
    onClose: stableCloseHubRef.current,
    scrollRef,
    suppressEscapeWhenNestedOpen: isTransferOpen,
    pageKey: activeGame,
  });

  if (!isOpen) return null;

  const isDetectiveApproved = ContentAuditRegistry.canRenderContent('game_crayon_detective');
  const isFriendAsksApproved = ContentAuditRegistry.canRenderContent('game_friend_asks_home');
  const isBoatApproved = ContentAuditRegistry.canRenderContent('game_toy_boat');
  const isForestBridgeApproved = ContentAuditRegistry.canRenderContent('game_forest_bridge');
  const isBlockBuilderApproved = ContentAuditRegistry.canRenderContent('game_block_builder');
  const isShapeMosaicApproved = ContentAuditRegistry.canRenderContent('game_shape_mosaic');

  const isCurrentGameApproved =
    activeGame === 'detective'
      ? isDetectiveApproved
      : activeGame === 'friend_asks'
      ? isFriendAsksApproved
      : activeGame === 'boat'
      ? isBoatApproved
      : activeGame === 'forest_bridge'
      ? isForestBridgeApproved
      : activeGame === 'block_builder'
      ? isBlockBuilderApproved
      : activeGame === 'shape_mosaic'
      ? isShapeMosaicApproved
      : true;

  const handleSwitchGame = (game: AdventureHubGameId) => {
    sounds.playPaperFold?.();
    speechNarrator.stop();
    if (game === 'transfer') {
      setIsTransferOpen(true);
    } else {
      setIsTransferOpen(false);
      setActiveGame(game);
    }
  };

  const resetHeaderStageTilt = () => {
    downOriginRef.current = null;
    touchDragCanceledRef.current = false;
    setHeaderTilt({ x: 0, y: 0 });
    setHeaderSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  const handleHeaderStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    downOriginRef.current = { x: e.clientX, y: e.clientY };
    touchDragCanceledRef.current = false;
    if (reducedMotion || isScrollActivityLocked() || isTouchPointerEvent(e) || !headerStageRef.current) {
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl &&
      typeof targetEl.closest === 'function' &&
      targetEl.closest('button, svg, input, a, [data-no-stage-tilt="true"]')
    ) {
      return;
    }
    const rect = headerStageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setHeaderTilt({
      x: Number((-ny * 3.5).toFixed(3)) || 0,
      y: Number((nx * 3.5).toFixed(3)) || 0,
    });
    setHeaderSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  const handleHeaderStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || isScrollActivityLocked() || !headerStageRef.current) {
      resetHeaderStageTilt();
      return;
    }
    if (isTouchPointerEvent(e)) {
      if (hasTouchExceededTapThreshold(downOriginRef.current, e.clientX, e.clientY)) {
        touchDragCanceledRef.current = true;
      }
      setHeaderTilt({ x: 0, y: 0 });
      setHeaderSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
      return;
    }
    if (touchDragCanceledRef.current) return;
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl &&
      typeof targetEl.closest === 'function' &&
      targetEl.closest('button, svg, input, a, [data-no-stage-tilt="true"]')
    ) {
      return;
    }
    const rect = headerStageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setHeaderTilt({
      x: Number((-ny * 3.5).toFixed(3)) || 0,
      y: Number((nx * 3.5).toFixed(3)) || 0,
    });
    setHeaderSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  return (
    <div
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-1.5 sm:p-3 overflow-hidden"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="真实动动手探险岛"
        data-3d-book-stack="true"
        className="qy-book-cover qy-storybook-parchment qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal rounded-3xl max-w-5xl w-full min-w-0 max-h-[94dvh] flex flex-col shadow-[var(--qy-shadow-lift-3)] border-2 border-[var(--qy-pebble-border)] overflow-hidden"
      >
        {/* 顶部主导航控制栏（仅在头部舞台使用 .qy-3d-diorama-stage，touch-pan-y 防触控滑移） */}
        <div
          ref={headerStageRef}
          data-3d-stage="true"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={handleHeaderStagePointerDown}
          onPointerMove={handleHeaderStagePointerMove}
          onPointerUp={resetHeaderStageTilt}
          onPointerCancel={resetHeaderStageTilt}
          onPointerLeave={resetHeaderStageTilt}
          className="qy-landscape-hub-header qy-3d-diorama-stage touch-pan-y shrink-0 relative overflow-hidden bg-[var(--qy-paper-cream-0)] px-2.5 sm:px-4 py-1 sm:py-1.5 border-b border-[var(--qy-pebble-border)] min-w-0"
        >
          <div
            className="qy-3d-diorama-plane relative flex flex-col gap-1 min-w-0"
            style={
              reducedMotion
                ? undefined
                : { transform: `rotateX(${headerTilt.x}deg) rotateY(${headerTilt.y}deg)` }
            }
          >
            <div
              aria-hidden="true"
              className="qy-3d-specular"
              style={
                {
                  '--qy-specular-x': `${headerSpecular.x}%`,
                  '--qy-specular-y': `${headerSpecular.y}%`,
                  opacity: reducedMotion || !headerSpecular.active ? 0 : 1,
                } as React.CSSProperties
              }
            />
            <div className="qy-3d-foreground flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="qy-3d-standee inline-flex shrink-0">
                  <StorybookSymbol kind="book" className="w-7 h-7 sm:w-8 sm:h-8" />
                </span>
                <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-lg font-black text-[var(--qy-pebble-ink)] whitespace-nowrap">
                    真实动动手探险岛
                  </h2>
                  <span
                    data-testid="games-nav-scroll-hint"
                    className="hidden sm:inline-flex text-xs font-bold text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)]/80 px-2 py-0.5 rounded-full border border-[var(--qy-ochre-border)]/60"
                  >
                    点按切换 7 个游戏
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseHub}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] p-1.5 rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] hover:border-[var(--qy-wood-rim-strong)] text-[var(--qy-pebble-ink)] text-sm sm:text-base font-black flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="关闭游戏集"
              >
                ✕
              </button>
            </div>

            {/* 7 款探险游戏卡带切换条（<640px 单行吸附横滑，640-1023px 4列，>=1024px 7列） */}
            <div className="qy-atlas-tabs qy-3d-midground min-w-0 max-w-full">
              <button
                ref={(el) => {
                  tabRefs.current.detective = el;
                }}
                type="button"
                onClick={() => handleSwitchGame('detective')}
                aria-pressed={activeGame === 'detective' && !isTransferOpen}
                aria-label={`${MINI_GAME_PINYIN_LEXICON.game_crayon_detective.title}（蜡笔侦探）`}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 shrink-0 cursor-pointer border border-[#C6A982]/70 ${
                  activeGame === 'detective' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-ochre-ink)] shadow-xs ring-2 ring-[var(--qy-ochre-border)]'
                    : 'bg-[#FAF7F0] text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/game_crayon_detective.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block lg:hidden w-8 h-8 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="search" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap lg:truncate text-left">
                      {MINI_GAME_PINYIN_LEXICON.game_crayon_detective.title}
                    </span>
                  </span>
                </div>
                {!isDetectiveApproved && (
                  <span className="text-xs px-1.5 py-0.5 bg-[var(--qy-pebble-bg)]/90 text-[var(--qy-pebble-ink)] rounded font-medium shrink-0">
                    已隐藏
                  </span>
                )}
              </button>

              <button
                ref={(el) => {
                  tabRefs.current.friend_asks = el;
                }}
                type="button"
                onClick={() => handleSwitchGame('friend_asks')}
                aria-pressed={activeGame === 'friend_asks' && !isTransferOpen}
                aria-label={MINI_GAME_PINYIN_LEXICON.game_friend_asks_home.title}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 shrink-0 cursor-pointer border border-[#C6A982]/70 ${
                  activeGame === 'friend_asks' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-hibiscus-ink)] shadow-xs ring-2 ring-[var(--qy-hibiscus-border)]'
                    : 'bg-[#FAF7F0] text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/game_friend_asks_home.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block lg:hidden w-8 h-8 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="chat" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap lg:truncate text-left">
                      {MINI_GAME_PINYIN_LEXICON.game_friend_asks_home.title}
                    </span>
                  </span>
                </div>
                {!isFriendAsksApproved && (
                  <span className="text-xs px-1.5 py-0.5 bg-[var(--qy-pebble-bg)]/90 text-[var(--qy-pebble-ink)] rounded font-medium shrink-0">
                    已隐藏
                  </span>
                )}
              </button>

              <button
                ref={(el) => {
                  tabRefs.current.boat = el;
                }}
                type="button"
                onClick={() => handleSwitchGame('boat')}
                aria-pressed={activeGame === 'boat' && !isTransferOpen}
                aria-label={`${MINI_GAME_PINYIN_LEXICON.game_toy_boat.title}（小船协商）`}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 shrink-0 cursor-pointer border border-[#C6A982]/70 ${
                  activeGame === 'boat' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-moss-ink)] shadow-xs ring-2 ring-[var(--qy-moss-border)]'
                    : 'bg-[#FAF7F0] text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/game_toy_boat.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block lg:hidden w-8 h-8 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="boat" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap lg:truncate text-left">
                      {MINI_GAME_PINYIN_LEXICON.game_toy_boat.title}
                    </span>
                  </span>
                </div>
                {!isBoatApproved && (
                  <span className="text-xs px-1.5 py-0.5 bg-[var(--qy-pebble-bg)]/90 text-[var(--qy-pebble-ink)] rounded font-medium shrink-0">
                    已隐藏
                  </span>
                )}
              </button>

              <button
                ref={(el) => {
                  tabRefs.current.transfer = el;
                }}
                type="button"
                onClick={() => handleSwitchGame('transfer')}
                aria-pressed={isTransferOpen}
                aria-label={MINI_GAME_PINYIN_LEXICON.game_transfer_lab.title}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 border border-[#C6A982]/70 shrink-0 cursor-pointer ${
                  isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-ochre-ink)] shadow-xs ring-2 ring-[var(--qy-ochre-border)]'
                    : 'bg-[#FAF7F0] hover:bg-[#F3ECE0] text-[var(--qy-ochre-ink)]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/game_transfer_lab.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block lg:hidden w-8 h-8 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="leaf" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap lg:truncate text-left">
                      {MINI_GAME_PINYIN_LEXICON.game_transfer_lab.title}
                    </span>
                  </span>
                </div>
              </button>

              <button
                ref={(el) => {
                  tabRefs.current.forest_bridge = el;
                }}
                type="button"
                onClick={() => handleSwitchGame('forest_bridge')}
                aria-pressed={activeGame === 'forest_bridge' && !isTransferOpen}
                aria-label={MINI_GAME_PINYIN_LEXICON.game_forest_bridge.title}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-twilight-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 border border-[#C6A982]/70 shrink-0 cursor-pointer ${
                  activeGame === 'forest_bridge' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-twilight-ink)] shadow-xs ring-2 ring-[var(--qy-twilight-border)]'
                    : 'bg-[#FAF7F0] hover:bg-[#F3ECE0] text-[var(--qy-pebble-ink)]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/scene_two_homes_bridge.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block lg:hidden w-8 h-8 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="boat" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap lg:truncate text-left">
                      {MINI_GAME_PINYIN_LEXICON.game_forest_bridge.title}
                    </span>
                  </span>
                </div>
                {!isForestBridgeApproved && (
                  <span className="text-xs px-1.5 py-0.5 bg-[var(--qy-pebble-bg)]/90 text-[var(--qy-pebble-ink)] rounded font-medium shrink-0">
                    已隐藏
                  </span>
                )}
              </button>

              <button
                ref={(el) => {
                  tabRefs.current.block_builder = el;
                }}
                type="button"
                onClick={() => handleSwitchGame('block_builder')}
                aria-pressed={activeGame === 'block_builder' && !isTransferOpen}
                aria-label={MINI_GAME_PINYIN_LEXICON.game_block_builder.title}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 border border-[#C6A982]/70 shrink-0 cursor-pointer ${
                  activeGame === 'block_builder' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-ochre-ink)] shadow-xs ring-2 ring-[var(--qy-ochre-border)]'
                    : 'bg-[#FAF7F0] hover:bg-[#F3ECE0] text-[var(--qy-pebble-ink)]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/scene_difficulty_breaker.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block lg:hidden w-8 h-8 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="book" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap lg:truncate text-left">
                      {MINI_GAME_PINYIN_LEXICON.game_block_builder.title}
                    </span>
                  </span>
                </div>
                {!isBlockBuilderApproved && (
                  <span className="text-xs px-1.5 py-0.5 bg-[var(--qy-pebble-bg)]/90 text-[var(--qy-pebble-ink)] rounded font-medium shrink-0">
                    已隐藏
                  </span>
                )}
              </button>

              <button
                ref={(el) => {
                  tabRefs.current.shape_mosaic = el;
                }}
                type="button"
                onClick={() => handleSwitchGame('shape_mosaic')}
                aria-pressed={activeGame === 'shape_mosaic' && !isTransferOpen}
                aria-label={MINI_GAME_PINYIN_LEXICON.game_shape_mosaic.title}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 border border-[#C6A982]/70 shrink-0 cursor-pointer ${
                  activeGame === 'shape_mosaic' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-hibiscus-ink)] shadow-xs ring-2 ring-[var(--qy-hibiscus-border)]'
                    : 'bg-[#FAF7F0] hover:bg-[#F3ECE0] text-[var(--qy-pebble-ink)]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/scene_starlight_cabin.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block lg:hidden w-8 h-8 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="sparkles" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap lg:truncate text-left">
                      {MINI_GAME_PINYIN_LEXICON.game_shape_mosaic.title}
                    </span>
                  </span>
                </div>
                {!isShapeMosaicApproved && (
                  <span className="text-xs px-1.5 py-0.5 bg-[var(--qy-pebble-bg)]/90 text-[var(--qy-pebble-ink)] rounded font-medium shrink-0">
                    已隐藏
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* 动态游戏主体展示 */}
        <div
          ref={scrollRef}
          className="qy-modal-scroll-body flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain px-2 sm:px-3 pt-1 sm:pt-1.5 pb-6"
        >
          {!isCurrentGameApproved ? (
            <div
              data-testid="interactive-game-audit-gate-blocked"
              className="qy-glass-wood p-5 sm:p-8 rounded-3xl border-2 border-[var(--qy-ochre-border)] text-center space-y-4 my-3 max-w-xl mx-auto"
            >
              <StorybookSymbol kind="leaf" className="w-10 h-10 mx-auto" />
              <h3 className="text-base sm:text-lg font-black text-[var(--qy-ochre-ink)]">
                这个小游戏暂时休息中
              </h3>
              <p className="text-xs sm:text-sm text-[var(--qy-pebble-ink)] max-w-md mx-auto leading-relaxed font-medium">
                身边的大人在家庭设置里暂时收起了这个游戏，现在可以先玩其他游戏，或回小岛看看别的角落哦。
              </p>
              <div className="pt-2 flex flex-col sm:flex-row flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseHub}
                  className="qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-5 py-3 bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-md text-[var(--qy-paper-cream-0)] font-black rounded-2xl text-sm cursor-pointer shadow-sm"
                >
                  回小岛玩其他活动
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeGame === 'detective' && (
                <CrayonDetectiveGame
                  onExit={handleCloseHub}
                  onOpenTransferLab={() => setIsTransferOpen(true)}
                  embeddedInHub={true}
                />
              )}
              {activeGame === 'friend_asks' && (
                <FriendAsksHomeGame onExit={handleCloseHub} embeddedInHub={true} />
              )}
              {activeGame === 'boat' && (
                <ToyBoatNegotiationGame onExit={handleCloseHub} embeddedInHub={true} />
              )}
              {activeGame === 'forest_bridge' && (
                <ForestBridgeGame onExit={handleCloseHub} embeddedInHub={true} />
              )}
              {activeGame === 'block_builder' && (
                <BlockBuilderGame onExit={handleCloseHub} embeddedInHub={true} />
              )}
              {activeGame === 'shape_mosaic' && (
                <ShapeMosaicGame onExit={handleCloseHub} embeddedInHub={true} />
              )}
            </>
          )}
        </div>
      </div>

      {/* 迁移实验室弹窗渲染在 .qy-book-cover 之外，避免任何祖先容器影响 fixed inset-0 定位 */}
      <TransferScenariosModal
        isOpen={isTransferOpen}
        onClose={() => {
          setIsTransferOpen(false);
        }}
      />
    </div>
  );
};
