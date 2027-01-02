import React, { useState } from 'react';
import { Volume2, RotateCcw, Undo2, RotateCw } from 'lucide-react';
import { useOptionalApp } from '../../../context/AppContext';
import { loadPersonalizationProfile } from '../../../domain/personalization';
import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';
import {
  getProductExperienceMetrics,
  recordSpatialExplorationAction,
  recordSpatialGameCompletion,
} from '../../../domain/cognitive/productExperienceMetrics';
import {
  MosaicHistoryEntry,
  MosaicPlacementRecord,
  SHAPE_MOSAIC_PUZZLES,
  doesPieceRotationMatchSlot,
  getShapeMosaicPuzzle,
  isMosaicPuzzleComplete,
  placePieceInSlot,
  removeMosaicPlacement,
  rotatePiece,
  rotatePieceCounterClockwise,
  undoMosaicPlacement,
} from '../../../domain/games/shapeMosaicLogic';
import type {
  ShapeMosaicKind,
  ShapeMosaicPuzzleId,
  ShapeMosaicRotation,
} from '../../../domain/games/types';
import { MINI_GAME_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import { StorybookStageShell, useReducedMotionFlag } from '../../common/StorybookStageShell';
import { StorybookCastPortrait, StorybookSymbol } from '../StorybookPresentation';
import { AdventureSmartCoach } from '../AdventureSmartCoach';
import type { EmbeddedSpatialGameProps } from '../ForestBridgeGame/ForestBridgeGame';

const MOSAIC_BLOCKED_SPOKEN =
  '身边的大人在家庭设置里暂时收起了「七巧星光拼拼乐」，你可以先回小岛玩其他开放的活动哦！';

const TangramPieceSvg: React.FC<{
  kind: ShapeMosaicKind;
  rotation: ShapeMosaicRotation;
  fillToken: string;
  borderToken: string;
  isGhost?: boolean;
  className?: string;
}> = ({ kind, rotation, fillToken, borderToken, isGhost = false, className = 'w-11 h-11' }) => {
  const fill = isGhost ? 'transparent' : fillToken;
  const strokeDash = isGhost ? '4 3' : undefined;

  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      fill="none"
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      {kind === 'TRIANGLE_BIG' && (
        <polygon
          points="24,5 43,41 5,41"
          fill={fill}
          stroke={borderToken}
          strokeWidth="2.8"
          strokeDasharray={strokeDash}
          strokeLinejoin="round"
        />
      )}
      {kind === 'TRIANGLE_SMALL' && (
        <polygon
          points="24,11 39,37 9,37"
          fill={fill}
          stroke={borderToken}
          strokeWidth="2.8"
          strokeDasharray={strokeDash}
          strokeLinejoin="round"
        />
      )}
      {kind === 'SQUARE' && (
        <rect
          x="10"
          y="10"
          width="28"
          height="28"
          rx="4"
          fill={fill}
          stroke={borderToken}
          strokeWidth="2.8"
          strokeDasharray={strokeDash}
        />
      )}
      {kind === 'PARALLELOGRAM' && (
        <polygon
          points="14,10 42,10 34,38 6,38"
          fill={fill}
          stroke={borderToken}
          strokeWidth="2.8"
          strokeDasharray={strokeDash}
          strokeLinejoin="round"
        />
      )}
      {kind === 'DIAMOND_STAR' && (
        <polygon
          points="24,4 38,24 24,44 10,24"
          fill={fill}
          stroke={borderToken}
          strokeWidth="2.8"
          strokeDasharray={strokeDash}
          strokeLinejoin="round"
        />
      )}
      {kind === 'HALF_MOON_ARCH' && (
        <path
          d="M6,34 A18,18 0 0,1 42,34 Z"
          fill={fill}
          stroke={borderToken}
          strokeWidth="2.8"
          strokeDasharray={strokeDash}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

function buildInitialRotations(puzzleId: ShapeMosaicPuzzleId): Record<string, ShapeMosaicRotation> {
  const puz = getShapeMosaicPuzzle(puzzleId);
  const map: Record<string, ShapeMosaicRotation> = {};
  for (const piece of puz.trayPieces) {
    map[piece.id] = piece.initialRotation;
  }
  return map;
}

export const ShapeMosaicGame: React.FC<EmbeddedSpatialGameProps> = ({
  onExit,
  embeddedInHub = false,
}) => {
  const app = useOptionalApp();
  const personalization = app?.personalization ?? loadPersonalizationProfile();
  const speakerId = personalization.companionId || 'guoguo_squirrel';
  const reducedMotion = useReducedMotionFlag();
  const isApproved = ContentAuditRegistry.canRenderContent('game_shape_mosaic');

  const initialPuzzle = getShapeMosaicPuzzle('mosaic_sailboat');
  const [puzzleId, setPuzzleId] = useState<ShapeMosaicPuzzleId>('mosaic_sailboat');
  const [pieceRotations, setPieceRotations] = useState<Record<string, ShapeMosaicRotation>>(() =>
    buildInitialRotations('mosaic_sailboat')
  );
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(
    initialPuzzle.trayPieces[0]?.id ?? null
  );
  const [placements, setPlacements] = useState<Record<string, MosaicPlacementRecord>>({});
  const [history, setHistory] = useState<MosaicHistoryEntry[]>([]);
  const [hintSlotId, setHintSlotId] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState<string>(initialPuzzle.spokenIntro);
  const [isComplete, setIsComplete] = useState<boolean>(false);
  const [completedPuzzles, setCompletedPuzzles] = useState<string[]>(
    () => getProductExperienceMetrics().completedSpatialGameLevels.shape_mosaic
  );

  const puzzle = getShapeMosaicPuzzle(puzzleId);
  const placedPieceIds = new Set(Object.values(placements).map((r) => r.pieceId));
  const selectedPieceObj =
    selectedPieceId && !placedPieceIds.has(selectedPieceId)
      ? puzzle.trayPieces.find((p) => p.id === selectedPieceId)
      : undefined;
  const selectedRotation = selectedPieceObj
    ? pieceRotations[selectedPieceObj.id] ?? selectedPieceObj.initialRotation
    : 0;
  const alignedSlotIds = new Set(
    puzzle.slots
      .filter(
        (slot) =>
          !placements[slot.slotId] &&
          Boolean(selectedPieceObj) &&
          selectedPieceObj!.kind === slot.kind &&
          doesPieceRotationMatchSlot(slot, selectedRotation)
      )
      .map((slot) => slot.slotId)
  );
  const mosaicAlignedCount = alignedSlotIds.size;

  const handleSelectPuzzle = (nextId: ShapeMosaicPuzzleId) => {
    sounds.playCardSelect?.();
    speechNarrator.stop();
    const nextPuzzle = getShapeMosaicPuzzle(nextId);
    setPuzzleId(nextId);
    setPieceRotations(buildInitialRotations(nextId));
    setSelectedPieceId(nextPuzzle.trayPieces[0]?.id ?? null);
    setPlacements({});
    setHistory([]);
    setHintSlotId(null);
    setIsComplete(false);
    setFeedbackText(nextPuzzle.spokenIntro);
  };

  const handleSelectPiece = (pieceId: string) => {
    sounds.playTap?.();
    setSelectedPieceId(pieceId);
    setHintSlotId(null);
  };

  const handleRotateSelected = () => {
    const targetId =
      selectedPieceId && !placedPieceIds.has(selectedPieceId)
        ? selectedPieceId
        : puzzle.trayPieces.find((p) => !placedPieceIds.has(p.id))?.id ?? null;
    if (!targetId) return;

    sounds.playClick();
    recordSpatialExplorationAction('shape_mosaic');
    const nextRot = rotatePiece(pieceRotations[targetId] ?? 0);
    setSelectedPieceId(targetId);
    setPieceRotations((prev) => ({
      ...prev,
      [targetId]: nextRot,
    }));
    setFeedbackText(`把积木轻轻转到 ${nextRot}° 啦！再点画板上的虚线影子试一试。`);
  };

  const handleRotateCounterClockwise = () => {
    const targetId =
      selectedPieceId && !placedPieceIds.has(selectedPieceId)
        ? selectedPieceId
        : puzzle.trayPieces.find((p) => !placedPieceIds.has(p.id))?.id ?? null;
    if (!targetId) return;

    sounds.playClick();
    recordSpatialExplorationAction('shape_mosaic');
    const nextRot = rotatePieceCounterClockwise(pieceRotations[targetId] ?? 0);
    setSelectedPieceId(targetId);
    setPieceRotations((prev) => ({
      ...prev,
      [targetId]: nextRot,
    }));
    setFeedbackText(`把积木向左转到 ${nextRot}° 啦！看到金边微光就点上去拼好吧。`);
  };

  const handleTapSlot = (slotId: string) => {
    // Allow tapping a filled slot to take the piece back to the tray
    if (placements[slotId]) {
      const removed = removeMosaicPlacement(placements, history, slotId);
      setPlacements(removed.placements);
      setHistory(removed.history);
      setIsComplete(false);
      setHintSlotId(null);
      sounds.playClick();
      setFeedbackText('把这块积木拿回小木盒啦，可以重新转动试试！');
      return;
    }

    if (!selectedPieceId || placedPieceIds.has(selectedPieceId)) {
      const nextUnplaced = puzzle.trayPieces.find((p) => !placedPieceIds.has(p.id));
      if (nextUnplaced) {
        setSelectedPieceId(nextUnplaced.id);
      }
      setFeedbackText('先从下面小木盒点选一块彩色积木，再放进影子里吧！');
      return;
    }

    const currentRotation = pieceRotations[selectedPieceId] ?? 0;
    const res = placePieceInSlot(
      puzzle,
      placements,
      history,
      selectedPieceId,
      currentRotation,
      slotId
    );

    if (res.status === 'NEEDS_ROTATION') {
      sounds.playMarimba?.();
      setHintSlotId(slotId);
      setFeedbackText(res.message);
      speechNarrator.speak('快拼好啦，点转一转换个方向试试', undefined, undefined, {
        speakerId,
        sceneId: 'shape_mosaic',
      });
      return;
    }

    if (res.status === 'WRONG_SHAPE') {
      sounds.playMarimba?.();
      setHintSlotId(slotId);
      setFeedbackText(res.message);
      speechNarrator.speak(res.message, undefined, undefined, {
        speakerId,
        sceneId: 'shape_mosaic',
      });
      return;
    }

    if (res.placed) {
      sounds.playClick();
      recordSpatialExplorationAction('shape_mosaic');
      setPlacements(res.placements);
      setHistory(res.history);
      setHintSlotId(null);
      setFeedbackText(res.message);

      const newPlacedSet = new Set(Object.values(res.placements).map((r) => r.pieceId));
      const nextRemaining = puzzle.trayPieces.find((p) => !newPlacedSet.has(p.id));
      setSelectedPieceId(nextRemaining?.id ?? null);

      if (res.isComplete) {
        setIsComplete(true);
        sounds.playWarmBloom?.();
        const updated = recordSpatialGameCompletion('shape_mosaic', puzzle.id, {
          gameId: 'shape_mosaic',
          scenarioTitle: puzzle.title,
          eventStage: 'COMPLETED_OBSERVED',
          childChoiceSummary: `拼出「${puzzle.title}」`,
          companionReactionText: `我们刚才一起在《七巧星光拼拼乐》拼好了「${puzzle.title}」，每块七巧板都转到了刚好的位置！`,
          updatedAt: new Date().toISOString(),
        });
        setCompletedPuzzles(updated.completedSpatialGameLevels.shape_mosaic);
        app?.unlockMedal?.('spatial-builder');
        speechNarrator.speak(puzzle.completionSpoken, undefined, undefined, {
          speakerId,
          sceneId: 'shape_mosaic',
        });
      }
    }
  };

  const handleUndo = () => {
    const undone = undoMosaicPlacement(placements, history);
    if (!undone.undone) return;
    sounds.playClick();
    const completedAfterUndo = isMosaicPuzzleComplete(puzzle, undone.placements);
    setPlacements(undone.placements);
    setHistory(undone.history);
    setIsComplete(completedAfterUndo);
    setHintSlotId(null);
    const placedSet = new Set(Object.values(undone.placements).map((r) => r.pieceId));
    setSelectedPieceId(puzzle.trayPieces.find((p) => !placedSet.has(p.id))?.id ?? null);
    setFeedbackText(
      completedAfterUndo
        ? puzzle.completionSpoken
        : '撤回了一块七巧板，再转转方向试试吧！'
    );
    speechNarrator.speak('已撤回上一步拼图，再试试别的方向吧。', undefined, undefined, {
      speakerId,
      sceneId: 'shape_mosaic',
    });
  };

  const handleReset = () => {
    sounds.playPaperFold?.();
    setPieceRotations(buildInitialRotations(puzzle.id));
    setSelectedPieceId(puzzle.trayPieces[0]?.id ?? null);
    setPlacements({});
    setHistory([]);
    setHintSlotId(null);
    setIsComplete(false);
    setFeedbackText(puzzle.spokenIntro);
    speechNarrator.speak('拼图板已经清空啦，从喜欢的积木开始转一转吧！', undefined, undefined, {
      speakerId,
      sceneId: 'shape_mosaic',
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
          {MOSAIC_BLOCKED_SPOKEN}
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

  const lexicon = MINI_GAME_PINYIN_LEXICON.game_shape_mosaic;

  return (
    <div
      data-testid="shape-mosaic-game"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="space-y-3 min-w-0"
    >
      {!embeddedInHub && (
        <div
          data-testid="v2-game-stage-shape-mosaic"
          className="qy-glass-wood rounded-2xl px-4 py-2.5 border border-[var(--qy-hibiscus-border)] flex items-center justify-between gap-2"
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

      {/* 图案选择条 */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 pb-0.5 max-w-full">
        {SHAPE_MOSAIC_PUZZLES.map((pz, index) => {
          const isSelected = pz.id === puzzle.id;
          const isDone = completedPuzzles.includes(pz.id);
          return (
            <button
              key={pz.id}
              type="button"
              data-testid={`mosaic-puzzle-${pz.id}`}
              aria-pressed={isSelected}
              onClick={() => handleSelectPuzzle(pz.id)}
              className={`qy-paper-card qy-3d-wood-tile shrink-0 whitespace-nowrap min-w-[56px] min-h-[56px] px-3 sm:px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-black border cursor-pointer flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)] ring-2 ring-[var(--qy-hibiscus-border)]'
                  : 'bg-[#FAF7F0] border-[#C6A982]/75 text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
              }`}
            >
              <span>图案 {index + 1} · {pz.title}</span>
              {isDone && (
                <span className="px-1.5 py-0.5 rounded-full text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)]">
                  已拼成
                </span>
              )}
            </button>
          );
        })}
      </div>

      <StorybookStageShell
        testId="shape-mosaic-3d-stage"
        backdropUrl="/visual-v2/scene-stage/scene_starlight_cabin.webp"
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
                  speechNarrator.speak(puzzle.spokenIntro, undefined, undefined, {
                    speakerId,
                    sceneId: 'shape_mosaic',
                  })
                }
                aria-label="听一听七巧星光拼拼乐玩法"
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-ochre-ink)] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>听玩法</span>
              </button>
            </div>
            <p className="text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)] leading-snug">
              {puzzle.subtitle}
            </p>
          </div>
        }
        companion={
          <AdventureSmartCoach
            gameId="shape_mosaic"
            mosaicSelectedPieceId={selectedPieceId}
            mosaicPlacedCount={Object.keys(placements).length}
            mosaicTotalSlots={puzzle.slots.length}
            mosaicComplete={isComplete}
            mosaicAlignedCount={mosaicAlignedCount}
          />
        }
      >
        <div className="qy-diorama-floor-grid rounded-2xl bg-[#FAF7F0]/88 border-2 border-[#C6A982]/80 p-3 sm:p-4 space-y-3">
          {/* 轮廓拼图画板（相对坐标放置 4-5 个可点拼图槽位） */}
          <div className="relative w-full min-h-[256px] sm:min-h-[276px] rounded-2xl bg-[#F6F3EC] border-2 border-dashed border-[#C6A982] overflow-hidden">
            {puzzle.slots.map((slot) => {
              const placed = placements[slot.slotId];
              const placedPieceMeta = placed
                ? puzzle.trayPieces.find((p) => p.id === placed.pieceId)
                : undefined;
              const isHint = hintSlotId === slot.slotId;
              const isAlignedGlow = alignedSlotIds.has(slot.slotId);

              return (
                <button
                  key={slot.slotId}
                  type="button"
                  data-testid={`mosaic-slot-${slot.slotId}`}
                  data-placed={placed ? 'true' : 'false'}
                  data-aligned-glow={isAlignedGlow ? 'true' : 'false'}
                  onClick={() => handleTapSlot(slot.slotId)}
                  aria-label={`${slot.label} 拼图轮廓位${placed ? '（已拼好，点按可取回）' : ''}`}
                  style={{
                    left: `${slot.xPercent}%`,
                    top: `${slot.yPercent}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`qy-3d-clay-pill absolute min-w-[60px] min-h-[60px] p-1.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                    placed
                      ? 'bg-[#FAF7F0] border-[var(--qy-moss-border)] shadow-sm'
                      : isHint
                      ? 'bg-[var(--qy-hibiscus-bg)]/90 border-[var(--qy-hibiscus-border)] ring-4 ring-[var(--qy-hibiscus-border)]'
                      : isAlignedGlow
                      ? 'bg-[#F8F0DF] border-[var(--qy-ochre-ink)] ring-4 ring-[var(--qy-ochre-border)]/75'
                      : 'bg-[#FAF7F0]/70 hover:bg-[#F3ECE0] border-dashed border-[var(--qy-ochre-border)]'
                  }`}
                >
                  <TangramPieceSvg
                    kind={slot.kind}
                    rotation={placed ? placed.rotation : slot.targetRotation}
                    fillToken={placedPieceMeta?.fillToken ?? 'var(--qy-ochre-bg)'}
                    borderToken={
                      placedPieceMeta?.borderToken ?? 'var(--qy-ochre-border)'
                    }
                    isGhost={!placed}
                    className="w-10 h-10 sm:w-11 sm:h-11"
                  />
                  <span className="text-xs font-bold text-[var(--qy-pebble-ink)] whitespace-nowrap">
                    {slot.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 旋转与木盒区 */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-[var(--qy-ochre-ink)]">
                先选下面积木，点旋转按钮调好方向，看到金边微光再点上方轮廓：
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="mosaic-rotate-ccw-btn"
                  onClick={handleRotateCounterClockwise}
                  disabled={isComplete}
                  className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3.5 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] disabled:opacity-50 border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>向左转 90°</span>
                </button>
                <button
                  type="button"
                  data-testid="mosaic-rotate-btn"
                  onClick={handleRotateSelected}
                  disabled={isComplete}
                  className="qy-3d-wood-tile min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl bg-[var(--qy-ochre-ink)] hover:bg-[#463013] disabled:opacity-50 text-[var(--qy-paper-cream-0)] text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <RotateCw className="w-4 h-4" aria-hidden="true" />
                  <span>向右转 90°</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {puzzle.trayPieces.map((piece) => {
                const isPlaced = placedPieceIds.has(piece.id);
                const isSelected = selectedPieceId === piece.id && !isPlaced;
                const rot = pieceRotations[piece.id] ?? piece.initialRotation;

                return (
                  <button
                    key={piece.id}
                    type="button"
                    data-testid={`mosaic-tray-piece-${piece.id}`}
                    aria-pressed={isSelected}
                    disabled={isPlaced}
                    onClick={() => handleSelectPiece(piece.id)}
                    className={`qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3 py-2 rounded-2xl border-2 flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-black transition-all ${
                      isPlaced
                        ? 'opacity-45 bg-[#EFE7D8] border-[#C6A982]/50 cursor-default'
                        : isSelected
                        ? 'bg-[#F5EFE4] border-[var(--qy-ochre-ink)] text-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)]'
                        : 'bg-[#FAF7F0] border-[#C6A982]/75 text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
                    }`}
                  >
                    <TangramPieceSvg
                      kind={piece.kind}
                      rotation={rot}
                      fillToken={piece.fillToken}
                      borderToken={piece.borderToken}
                      className="w-9 h-9 shrink-0"
                    />
                    <div className="text-left">
                      <span className="block leading-tight">{piece.label}</span>
                      <span className="block text-xs font-bold text-[var(--qy-pebble-ink)]/75">
                        {isPlaced ? '已拼上' : `${rot}°`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 实时反馈 & 撤销重置 */}
          <div className="rounded-2xl bg-[#FAF7F0] border border-[#C6A982]/75 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)]">
            {feedbackText}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="mosaic-undo-btn"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] disabled:opacity-50 border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-1.5 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" aria-hidden="true" />
                <span>撤一步</span>
              </button>

              <button
                type="button"
                data-testid="mosaic-reset-btn"
                onClick={handleReset}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>重新拼</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <StorybookCastPortrait
                cast="rongrong_hedgehog"
                mood={isComplete ? 'calm' : 'waiting'}
                active={isComplete}
                className="w-12 h-12"
              />
              <span className="text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)]">
                茸茸刺猬在看你的七巧拼图呢
              </span>
            </div>
          </div>

          {isComplete && (
            <div
              data-testid="mosaic-completed-banner"
              className="rounded-2xl bg-[var(--qy-moss-bg)] border-2 border-[var(--qy-moss-border)] p-3.5 text-center space-y-1.5"
            >
              <p className="text-sm sm:text-base font-black text-[var(--qy-moss-ink)]">
                ✨ 七巧星光拼图全部拼好啦！
              </p>
              <p className="text-xs sm:text-sm font-medium text-[var(--qy-pebble-ink)]">
                {puzzle.completionSpoken}
              </p>
            </div>
          )}
        </div>
      </StorybookStageShell>
    </div>
  );
};
