import { MINI_GAME_PINYIN_LEXICON } from '../../domain/language/pinyinLexicon';
import { StorybookSymbol } from './StorybookPresentation';
import React, { useState, useRef, useEffect } from 'react';
import { CrayonDetectiveGame } from './CrayonDetectiveGame/CrayonDetectiveGame';
import { FriendAsksHomeGame } from './FriendAsksHomeGame/FriendAsksHomeGame';
import { ToyBoatNegotiationGame } from './ToyBoatNegotiationGame/ToyBoatNegotiationGame';
import { TransferScenariosModal } from './TransferLab/TransferScenariosModal';
import { useModalReliability } from '../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../common/StorybookStageShell';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import { ContentAuditRegistry } from '../../domain/cognitive/ContentAuditRegistry';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialGame?: 'detective' | 'friend_asks' | 'boat' | 'transfer';
}

export const InteractiveGamesHubModal: React.FC<Props> = ({
  isOpen,
  onClose,
  initialGame = 'detective',
}) => {
  const [activeGame, setActiveGame] = useState<'detective' | 'friend_asks' | 'boat' | 'transfer'>(
    initialGame
  );
  const [isTransferOpen, setIsTransferOpen] = useState(initialGame === 'transfer');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const headerStageRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotionFlag();
  const [headerTilt, setHeaderTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [headerSpecular, setHeaderSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });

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

  const isCurrentGameApproved =
    activeGame === 'detective'
      ? isDetectiveApproved
      : activeGame === 'friend_asks'
      ? isFriendAsksApproved
      : activeGame === 'boat'
      ? isBoatApproved
      : true;

  const handleSwitchGame = (game: 'detective' | 'friend_asks' | 'boat' | 'transfer') => {
    sounds.playPaperFold?.();
    speechNarrator.stop();
    if (game === 'transfer') {
      setIsTransferOpen(true);
    } else {
      setIsTransferOpen(false);
      setActiveGame(game);
    }
  };

  const handleHeaderStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !headerStageRef.current) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl && typeof targetEl.closest === 'function' && targetEl.closest('button, svg, input, a, [data-no-stage-tilt="true"]')) {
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

  const resetHeaderStageTilt = () => {
    setHeaderTilt({ x: 0, y: 0 });
    setHeaderSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  return (
    <div
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="真实动动手探险岛"
        data-3d-book-stack="true"
        className="qy-book-cover qy-storybook-parchment qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal rounded-3xl max-w-4xl w-full min-w-0 max-h-[96vh] flex flex-col shadow-[var(--qy-shadow-lift-3)] border-2 border-[var(--qy-pebble-border)] overflow-hidden"
      >
        {/* 顶部主导航控制栏（仅在头部舞台使用 .qy-3d-diorama-stage，不包裹下方弹窗避免 containing-block 问题） */}
        <div
          ref={headerStageRef}
          data-3d-stage="true"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={handleHeaderStagePointerMove}
          onPointerMove={handleHeaderStagePointerMove}
          onPointerUp={resetHeaderStageTilt}
          onPointerCancel={resetHeaderStageTilt}
          onPointerLeave={resetHeaderStageTilt}
          className="qy-landscape-hub-header qy-3d-diorama-stage shrink-0 relative overflow-hidden bg-[var(--qy-paper-cream-0)] px-2.5 sm:px-4 py-1.5 sm:py-2 border-b border-[var(--qy-pebble-border)] min-w-0"
        >
          <div
            className="qy-3d-diorama-plane relative flex flex-col gap-1 sm:gap-1.5 min-w-0"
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
                    点按切换 4 个游戏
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

            {/* 紧凑 3D 探险游戏卡带切换条（手机单行横滑 <= 132px，平板/桌面 4 列 <= 148px） */}
            <div className="qy-atlas-tabs qy-3d-midground min-w-0 max-w-full pb-0.5">
              <button
                type="button"
                onClick={() => handleSwitchGame('detective')}
                aria-pressed={activeGame === 'detective' && !isTransferOpen}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer border border-[#C6A982]/70 ${
                  activeGame === 'detective' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-ochre-ink)] shadow-xs ring-2 ring-[var(--qy-ochre-border)]'
                    : 'bg-[#FAF7F0] text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/game_crayon_detective.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block w-9 h-9 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="search" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap sm:truncate text-left">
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
                type="button"
                onClick={() => handleSwitchGame('friend_asks')}
                aria-pressed={activeGame === 'friend_asks' && !isTransferOpen}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer border border-[#C6A982]/70 ${
                  activeGame === 'friend_asks' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-hibiscus-ink)] shadow-xs ring-2 ring-[var(--qy-hibiscus-border)]'
                    : 'bg-[#FAF7F0] text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/game_friend_asks_home.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block w-9 h-9 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="chat" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap sm:truncate text-left">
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
                type="button"
                onClick={() => handleSwitchGame('boat')}
                aria-pressed={activeGame === 'boat' && !isTransferOpen}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer border border-[#C6A982]/70 ${
                  activeGame === 'boat' && !isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-moss-ink)] shadow-xs ring-2 ring-[var(--qy-moss-border)]'
                    : 'bg-[#FAF7F0] text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/game_toy_boat.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block w-9 h-9 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="boat" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap sm:truncate text-left">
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
                type="button"
                onClick={() => handleSwitchGame('transfer')}
                aria-pressed={isTransferOpen}
                className={`qy-paper-card qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1.5 sm:px-2 sm:py-1.5 rounded-xl text-xs font-bold flex flex-row items-center gap-1.5 sm:gap-2 border border-[#C6A982]/70 shrink-0 cursor-pointer ${
                  isTransferOpen
                    ? 'bg-[#F5EFE4] hover:bg-[#EFE5D4] text-[var(--qy-ochre-ink)] shadow-xs ring-2 ring-[var(--qy-ochre-border)]'
                    : 'bg-[#FAF7F0] hover:bg-[#F3ECE0] text-[var(--qy-ochre-ink)]'
                }`}
              >
                <img
                  src="/visual-v2/scene-stage/game_transfer_lab.webp"
                  alt=""
                  draggable={false}
                  className="qy-3d-standee pointer-events-none hidden sm:block w-9 h-9 object-cover rounded-lg border border-[#C6A982]/60 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <StorybookSymbol kind="leaf" className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap sm:truncate text-left">
                      {MINI_GAME_PINYIN_LEXICON.game_transfer_lab.title}
                    </span>
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* 动态游戏主体展示 */}
        <div ref={scrollRef} className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-2 sm:p-3 pb-6">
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
