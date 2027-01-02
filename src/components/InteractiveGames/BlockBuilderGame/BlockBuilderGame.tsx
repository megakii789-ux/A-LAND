import React, { useState } from 'react';
import { Volume2, RotateCcw, Undo2 } from 'lucide-react';
import { useOptionalApp } from '../../../context/AppContext';
import { loadPersonalizationProfile } from '../../../domain/personalization';
import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';
import {
  getProductExperienceMetrics,
  recordSpatialExplorationAction,
  recordSpatialGameCompletion,
} from '../../../domain/cognitive/productExperienceMetrics';
import {
  BLOCK_BUILDER_BLUEPRINTS,
  BLOCK_PIECE_PALETTE,
  BlockGrid,
  BlockPlacementHistoryEntry,
  createInitialBlockGrid,
  getBlockBuilderBlueprint,
  getMirroredTargets,
  getSymmetryMismatchCoords,
  isBlueprintComplete,
  placeBlockInGrid,
  removeBlockAt,
  undoBlockPlacement,
} from '../../../domain/games/blockBuilderLogic';
import type {
  BlockBuilderBlueprintId,
  BlockBuilderPieceKind,
} from '../../../domain/games/types';
import { MINI_GAME_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import { StorybookStageShell, useReducedMotionFlag } from '../../common/StorybookStageShell';
import { StorybookCastPortrait, StorybookSymbol } from '../StorybookPresentation';
import { AdventureSmartCoach } from '../AdventureSmartCoach';
import type { EmbeddedSpatialGameProps } from '../ForestBridgeGame/ForestBridgeGame';

const BLOCK_BLOCKED_SPOKEN =
  '身边的大人在家庭设置里暂时收起了「积木对称小屋」，你可以先回小岛玩其他开放的活动哦！';

const BlockShapeIllustration: React.FC<{
  kind: BlockBuilderPieceKind;
  isLit?: boolean;
  className?: string;
}> = ({
  kind,
  isLit = false,
  className = 'w-8 h-8',
}) => {
  if (kind === 'SQUARE_BASE') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true" fill="none">
        <rect
          x="4"
          y="6"
          width="28"
          height="24"
          rx="4"
          fill="var(--qy-ochre-bg)"
          stroke="var(--qy-ochre-ink)"
          strokeWidth="2.4"
        />
        <line x1="8" y1="14" x2="28" y2="14" stroke="var(--qy-ochre-border)" strokeWidth="1.6" />
        <line x1="8" y1="22" x2="28" y2="22" stroke="var(--qy-ochre-border)" strokeWidth="1.6" />
      </svg>
    );
  }
  if (kind === 'ARCH_DOOR') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true" fill="none">
        <rect
          x="5"
          y="5"
          width="26"
          height="26"
          rx="4"
          fill="#EFE5D3"
          stroke="var(--qy-ochre-ink)"
          strokeWidth="2.2"
        />
        <path
          d="M11 31V18C11 13.5 14 10.5 18 10.5C22 10.5 25 13.5 25 18V31Z"
          fill="var(--qy-hibiscus-bg)"
          stroke="var(--qy-hibiscus-ink)"
          strokeWidth="2"
        />
      </svg>
    );
  }
  if (kind === 'WINDOW_BLOCK') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true" fill="none">
        <rect
          x="5"
          y="5"
          width="26"
          height="26"
          rx="4"
          fill={isLit ? '#F7E5B8' : '#FAF7F0'}
          stroke={isLit ? 'var(--qy-ochre-ink)' : 'var(--qy-twilight-ink)'}
          strokeWidth="2.2"
        />
        <rect
          x="10"
          y="10"
          width="16"
          height="16"
          rx="2"
          fill={isLit ? '#F5DDA6' : 'var(--qy-twilight-bg)'}
          stroke={isLit ? 'var(--qy-ochre-ink)' : 'var(--qy-twilight-border)'}
          strokeWidth="1.8"
        />
        <line
          x1="18"
          y1="10"
          x2="18"
          y2="26"
          stroke={isLit ? 'var(--qy-ochre-ink)' : 'var(--qy-twilight-ink)'}
          strokeWidth="1.6"
        />
        <line
          x1="10"
          y1="18"
          x2="26"
          y2="18"
          stroke={isLit ? 'var(--qy-ochre-ink)' : 'var(--qy-twilight-ink)'}
          strokeWidth="1.6"
        />
      </svg>
    );
  }
  if (kind === 'ROOF_TRIANGLE') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true" fill="none">
        <polygon
          points="18,4 32,30 4,30"
          fill="var(--qy-hibiscus-bg)"
          stroke="var(--qy-hibiscus-ink)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'CHIMNEY_WARM') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true" fill="none">
        <rect
          x="10"
          y="12"
          width="16"
          height="19"
          rx="3"
          fill={isLit ? '#F5DDA6' : 'var(--qy-ochre-bg)'}
          stroke="var(--qy-ochre-ink)"
          strokeWidth="2.2"
        />
        <rect
          x="8"
          y="9"
          width="20"
          height="5"
          rx="2"
          fill="var(--qy-hibiscus-bg)"
          stroke="var(--qy-hibiscus-ink)"
          strokeWidth="1.8"
        />
        <circle
          cx="18"
          cy="22"
          r="3.2"
          fill={isLit ? '#E2B96F' : '#EFE5D3'}
          stroke="var(--qy-ochre-ink)"
          strokeWidth="1.4"
        />
      </svg>
    );
  }
  if (kind === 'EAVE_BEAM') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true" fill="none">
        <path
          d="M4 14H32L28 24H8L4 14Z"
          fill="var(--qy-ochre-bg)"
          stroke="var(--qy-ochre-ink)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <rect
          x="10"
          y="24"
          width="16"
          height="7"
          rx="2"
          fill="#EFE5D3"
          stroke="var(--qy-ochre-border)"
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true" fill="none">
      <line x1="11" y1="31" x2="11" y2="6" stroke="var(--qy-ochre-ink)" strokeWidth="2.6" strokeLinecap="round" />
      <polygon
        points="12,7 29,13 12,19"
        fill="var(--qy-moss-bg)"
        stroke="var(--qy-moss-ink)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const BlockBuilderGame: React.FC<EmbeddedSpatialGameProps> = ({
  onExit,
  embeddedInHub = false,
}) => {
  const app = useOptionalApp();
  const personalization = app?.personalization ?? loadPersonalizationProfile();
  const speakerId = personalization.companionId || 'guoguo_squirrel';
  const reducedMotion = useReducedMotionFlag();
  const isApproved = ContentAuditRegistry.canRenderContent('game_block_builder');

  const initialBp = getBlockBuilderBlueprint('block_acorn_hut');
  const [blueprintId, setBlueprintId] = useState<BlockBuilderBlueprintId>('block_acorn_hut');
  const [grid, setGrid] = useState<BlockGrid>(() => createInitialBlockGrid(initialBp));
  const [history, setHistory] = useState<BlockPlacementHistoryEntry[]>([]);
  const [selectedPiece, setSelectedPiece] = useState<BlockBuilderPieceKind>('SQUARE_BASE');
  const [feedbackText, setFeedbackText] = useState<string>(initialBp.spokenIntro);
  const [isComplete, setIsComplete] = useState<boolean>(false);
  const [isWindowLit, setIsWindowLit] = useState<boolean>(false);
  const [completedBlueprints, setCompletedBlueprints] = useState<string[]>(
    () => getProductExperienceMetrics().completedSpatialGameLevels.block_builder
  );

  const blueprint = getBlockBuilderBlueprint(blueprintId);
  const mirroredTargets = getMirroredTargets(blueprint);
  const mismatchCoords = getSymmetryMismatchCoords(blueprint, grid);

  let placedRightCount = 0;
  for (let r = 0; r < blueprint.rows; r++) {
    for (let c = 2; c < blueprint.cols; c++) {
      if (grid[r][c] !== null) placedRightCount += 1;
    }
  }

  const handleSelectBlueprint = (nextId: BlockBuilderBlueprintId) => {
    sounds.playCardSelect?.();
    speechNarrator.stop();
    const nextBp = getBlockBuilderBlueprint(nextId);
    setBlueprintId(nextId);
    setGrid(createInitialBlockGrid(nextBp));
    setHistory([]);
    setIsComplete(false);
    setIsWindowLit(false);
    setFeedbackText(nextBp.spokenIntro);
  };

  const handleToggleLantern = () => {
    const next = !isWindowLit;
    setIsWindowLit(next);
    sounds.playLanternGlow();
    recordSpatialExplorationAction('block_builder');
    const msg = next
      ? '暖灯点亮啦！小窗和烟囱透出暖洋洋的琥珀微光！'
      : '轻轻吹熄小窗灯火，继续专心摆积木吧！';
    setFeedbackText(msg);
    speechNarrator.speak(msg, undefined, undefined, {
      speakerId,
      sceneId: 'block_builder',
    });
  };

  const handleSelectPiece = (kind: BlockBuilderPieceKind) => {
    sounds.playTap?.();
    setSelectedPiece(kind);
  };

  const handleTapSlot = (r: number, c: number) => {
    if (c < 2) {
      sounds.playMarimba?.();
      setFeedbackText('左边是镜子样板区哦，请在右边虚线小格子里面搭积木！');
      return;
    }

    const existing = grid[r][c];
    // If clicking an already placed mismatch or same block, allow picking it off gently if nothing is above
    if (existing !== null && existing === selectedPiece) {
      const rem = removeBlockAt(blueprint, grid, history, r, c);
      setGrid(rem.grid);
      setHistory(rem.history);
      setIsComplete(rem.isComplete);
      setFeedbackText(rem.message);
      sounds.playClick();
      return;
    }

    const res = placeBlockInGrid(blueprint, grid, history, r, c, selectedPiece);
    setGrid(res.grid);
    setHistory(res.history);
    setFeedbackText(res.message);

    if (res.status === 'NEEDS_SUPPORT') {
      sounds.playMarimba?.();
      speechNarrator.speak(
        '积木不能悬在半空中哦！先把底下那一格的底座积木摆好吧。',
        undefined,
        undefined,
        { speakerId, sceneId: 'block_builder' }
      );
      return;
    }

    if (res.placed) {
      sounds.playClick();
      recordSpatialExplorationAction('block_builder');
      if (res.isComplete) {
        setIsComplete(true);
        sounds.playWarmBloom?.();
        const updated = recordSpatialGameCompletion('block_builder', blueprint.id, {
          gameId: 'block_builder',
          scenarioTitle: blueprint.title,
          eventStage: 'COMPLETED_OBSERVED',
          childChoiceSummary: `对称搭好「${blueprint.title}」`,
          companionReactionText: `我们刚才一起在《积木对称小屋》稳稳搭好了「${blueprint.title}」，左右两边像照镜子一样齐整！`,
          updatedAt: new Date().toISOString(),
        });
        setCompletedBlueprints(updated.completedSpatialGameLevels.block_builder);
        app?.unlockMedal?.('spatial-builder');
        speechNarrator.speak(blueprint.completionSpoken, undefined, undefined, {
          speakerId,
          sceneId: 'block_builder',
        });
      } else {
        setIsComplete(false);
      }
    }
  };

  const handleUndo = () => {
    const undone = undoBlockPlacement(grid, history);
    if (!undone.undone) return;
    sounds.playClick();
    const completedAfterUndo = isBlueprintComplete(blueprint, undone.grid);
    setGrid(undone.grid);
    setHistory(undone.history);
    setIsComplete(completedAfterUndo);
    setFeedbackText(
      completedAfterUndo
        ? blueprint.completionSpoken
        : '撤回了一块积木，可以继续照着镜子左边搭！'
    );
    speechNarrator.speak('已撤销上一步积木摆放，可以换一块重新搭。', undefined, undefined, {
      speakerId,
      sceneId: 'block_builder',
    });
  };

  const handleReset = () => {
    sounds.playPaperFold?.();
    setGrid(createInitialBlockGrid(blueprint));
    setHistory([]);
    setIsComplete(false);
    setIsWindowLit(false);
    setFeedbackText(blueprint.spokenIntro);
    speechNarrator.speak('积木盘已经清空啦，从底座开始搭起吧！', undefined, undefined, {
      speakerId,
      sceneId: 'block_builder',
    });
  };

  if (!isApproved) {
    return (
      <div
        data-testid="audit-gate-blocked"
        className="qy-glass-wood p-6 rounded-3xl border-2 border-[var(--qy-ochre-border)] text-center space-y-4 my-3 max-w-xl mx-auto"
      >
        <StorybookSymbol kind="leaf" className="w-10 h-10 mx-auto" />
        <h3 className="text-lg font-black text-[var(--qy-ochre-ink)]">这个小游戏暂时休息中</h3>
        <p className="text-sm text-[var(--qy-pebble-ink)] font-medium leading-relaxed">
          {BLOCK_BLOCKED_SPOKEN}
        </p>
        <button
          type="button"
          onClick={onExit}
          className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-6 py-3 rounded-2xl bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)] font-black text-sm cursor-pointer"
        >
          回小岛玩其他活动
        </button>
      </div>
    );
  }

  const lexicon = MINI_GAME_PINYIN_LEXICON.game_block_builder;

  return (
    <div
      data-testid="block-builder-game"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="space-y-3 min-w-0"
    >
      {!embeddedInHub && (
        <div
          data-testid="v2-game-stage-block-builder"
          className="qy-glass-wood rounded-2xl px-4 py-2.5 border border-[var(--qy-ochre-border)] flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-[var(--qy-pebble-ink)] truncate">
              {lexicon.title}
            </h2>
            <p className="text-xs text-[var(--qy-pebble-ink)]/80 font-medium">{lexicon.pinyin}</p>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-xl bg-[var(--qy-paper-cream-0)] border border-[var(--qy-pebble-border)] text-sm font-black cursor-pointer"
          >
            回小岛
          </button>
        </div>
      )}

      {/* 蓝图选择条 */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 pb-0.5 max-w-full">
        {BLOCK_BUILDER_BLUEPRINTS.map((bp, index) => {
          const isSelected = bp.id === blueprint.id;
          const isDone = completedBlueprints.includes(bp.id);
          return (
            <button
              key={bp.id}
              type="button"
              data-testid={`block-blueprint-${bp.id}`}
              aria-pressed={isSelected}
              onClick={() => handleSelectBlueprint(bp.id)}
              className={`qy-paper-card qy-3d-wood-tile shrink-0 whitespace-nowrap min-w-[56px] min-h-[56px] px-3 sm:px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-black border cursor-pointer flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)]'
                  : 'bg-[#FAF7F0] border-[#C6A982]/75 text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
              }`}
            >
              <span>图纸 {index + 1} · {bp.title}</span>
              {isDone && (
                <span className="px-1.5 py-0.5 rounded-full text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)]">
                  已搭好
                </span>
              )}
            </button>
          );
        })}
      </div>

      <StorybookStageShell
        testId="block-builder-3d-stage"
        backdropUrl="/visual-v2/scene-stage/scene_difficulty_breaker.webp"
        dioramaDepth="gentle"
        topBar={
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-wrap">
                {lexicon.rubyTokens.map((tk, i) => (
                  <span
                    key={`${tk.char}-${i}`}
                    className="inline-flex flex-col items-center px-1.5 sm:px-2 py-0.5 rounded-xl bg-[#FAF7F0]/90 border border-[#C6A982]/60 text-xs font-black text-[var(--qy-pebble-ink)]"
                  >
                    <span className="text-xs leading-none text-[var(--qy-ochre-ink)]">{tk.py}</span>
                    <span className="text-sm leading-tight">{tk.char}</span>
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  speechNarrator.speak(blueprint.spokenIntro, undefined, undefined, {
                    speakerId,
                    sceneId: 'block_builder',
                  })
                }
                aria-label="听一听积木对称小屋玩法"
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-ochre-ink)] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>听玩法</span>
              </button>
            </div>
            <p className="text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)] leading-snug">
              {blueprint.subtitle}
            </p>
          </div>
        }
        companion={
          <AdventureSmartCoach
            gameId="block_builder"
            blockPlacedCount={placedRightCount}
            blockMismatchCount={mismatchCoords.length}
            blockBlueprintComplete={isComplete}
            isWindowLit={isWindowLit}
          />
        }
      >
        <div className="qy-oak-desk p-3 sm:p-4 space-y-3">
          {/* 4x4 镜像积木建筑网格 */}
          <div className="max-w-lg mx-auto space-y-1.5">
            <div className="grid grid-cols-2 gap-4 text-center text-xs font-black">
              <span className="px-2 py-1 rounded-full bg-[#FAF7F0]/90 border border-[#C6A982]/70 text-[var(--qy-pebble-ink)]">
                🪞 左边镜子样板
              </span>
              <span className="px-2 py-1 rounded-full bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]">
                🧱 右边动手搭这里
              </span>
            </div>

            <div className="relative grid grid-cols-4 gap-1.5 sm:gap-2 p-1.5 sm:p-2.5 rounded-2xl bg-[#FAF7F0]/85 border-2 border-[#C6A982]/80">
              {grid.map((rowArr, r) =>
                rowArr.map((cellKind, c) => {
                  const isRightBuildZone = c >= 2;
                  const targetSlot = mirroredTargets.find((t) => t.row === r && t.col === c);
                  const isMismatch = mismatchCoords.some((m) => m.row === r && m.col === c);
                  const pieceMeta = BLOCK_PIECE_PALETTE.find((p) => p.kind === cellKind);
                  const isLanternLitSlot =
                    isWindowLit &&
                    (cellKind === 'WINDOW_BLOCK' || cellKind === 'CHIMNEY_WARM');

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      data-testid={`block-slot-${r}-${c}`}
                      data-zone={isRightBuildZone ? 'build' : 'template'}
                      data-piece={cellKind ?? 'EMPTY'}
                      data-lantern-lit={isLanternLitSlot ? 'true' : 'false'}
                      onClick={() => handleTapSlot(r, c)}
                      aria-label={`${isRightBuildZone ? '搭建区' : '镜子样板'}第${r + 1}层第${c + 1}格 ${
                        pieceMeta ? pieceMeta.label : '空位'
                      }`}
                      className={`qy-3d-wood-tile min-w-[56px] min-h-[58px] sm:min-h-[64px] rounded-xl border-2 px-0.5 py-1 sm:p-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                        isLanternLitSlot
                          ? 'bg-[#F7E5B8] border-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]'
                          : !isRightBuildZone
                          ? cellKind
                            ? 'bg-[#EFE7D8] border-[#C6A982] text-[var(--qy-pebble-ink)]'
                            : 'bg-[#F6F3EC]/50 border-dashed border-[#C6A982]/40'
                          : isMismatch
                          ? 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] ring-2 ring-[var(--qy-hibiscus-border)]'
                          : cellKind
                          ? 'bg-[#F8F0DF] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                          : targetSlot
                          ? 'bg-[#FAF7F0] border-dashed border-[var(--qy-ochre-border)]'
                          : 'bg-[#F6F3EC]/60 border-dashed border-[#C6A982]/45'
                      } ${c === 1 ? 'sm:mr-1.5' : c === 2 ? 'sm:ml-1.5' : ''}`}
                    >
                      {cellKind ? (
                        <>
                          <BlockShapeIllustration
                            kind={cellKind}
                            isLit={isLanternLitSlot}
                            className="w-7 h-7 sm:w-8 sm:h-8"
                          />
                          <span className="text-xs font-bold leading-none whitespace-nowrap tracking-tight">
                            {pieceMeta?.label}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-[var(--qy-pebble-ink)]/60">
                          {isRightBuildZone && targetSlot ? '虚线位' : r === 3 ? '草地' : '蓝天'}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* 积木选材托盘 */}
          <div className="space-y-1.5">
            <p className="text-xs font-black text-[var(--qy-ochre-ink)]">
              第一步选积木，第二步点右边虚线格放上去（从最底排往上搭稳）：
            </p>
            <div className="flex flex-wrap gap-2">
              {BLOCK_PIECE_PALETTE.map((piece) => {
                const isSel = selectedPiece === piece.kind;
                return (
                  <button
                    key={piece.kind}
                    type="button"
                    data-testid={`block-piece-${piece.kind}`}
                    aria-pressed={isSel}
                    onClick={() => handleSelectPiece(piece.kind)}
                    className={`qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3 py-2 rounded-2xl border-2 flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-black ${
                      isSel
                        ? 'bg-[#F5EFE4] border-[var(--qy-ochre-ink)] text-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)]'
                        : 'bg-[#FAF7F0] border-[#C6A982]/75 text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
                    }`}
                  >
                    <BlockShapeIllustration kind={piece.kind} className="w-7 h-7 shrink-0" />
                    <span>{piece.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 实时反馈 & 撤销重置 */}
          <div className="rounded-2xl bg-[#FAF7F0]/92 border border-[#C6A982]/75 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)]">
            {feedbackText}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="block-undo-btn"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] disabled:opacity-50 border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-1.5 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" aria-hidden="true" />
                <span>撤一步</span>
              </button>

              <button
                type="button"
                data-testid="block-reset-btn"
                onClick={handleReset}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>清空重搭</span>
              </button>

              <button
                type="button"
                data-testid="block-builder-lantern-toggle"
                aria-pressed={isWindowLit}
                onClick={handleToggleLantern}
                className={`qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl border-2 text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer ${
                  isWindowLit
                    ? 'bg-[#F7E5B8] border-[var(--qy-ochre-ink)] text-[var(--qy-ochre-ink)]'
                    : 'bg-[#F8F0DF] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] hover:bg-[#F3ECE0]'
                }`}
              >
                <span aria-hidden="true">🏮</span>
                <span>{isWindowLit ? '小灯正暖亮' : '点亮小窗灯火'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <StorybookCastPortrait
                cast="bobo_bear"
                mood={isComplete ? 'calm' : 'waiting'}
                active={isComplete}
                className="w-12 h-12"
              />
              <span className="text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)]">
                波波熊在旁边帮你扶着积木架
              </span>
            </div>
          </div>

          {isComplete && (
            <div
              data-testid="block-completed-banner"
              className="rounded-2xl bg-[var(--qy-moss-bg)] border-2 border-[var(--qy-moss-border)] p-3.5 text-center space-y-1.5"
            >
              <p className="text-sm sm:text-base font-black text-[var(--qy-moss-ink)]">
                🏠 对称小屋稳稳搭成啦！
              </p>
              <p className="text-xs sm:text-sm font-medium text-[var(--qy-pebble-ink)]">
                {blueprint.completionSpoken}
              </p>
            </div>
          )}
        </div>
      </StorybookStageShell>
    </div>
  );
};
