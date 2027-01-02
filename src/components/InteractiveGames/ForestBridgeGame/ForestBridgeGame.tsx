import React, { useState, useRef, useEffect } from 'react';
import { Volume2, RotateCcw, Undo2, Footprints } from 'lucide-react';
import { useOptionalApp } from '../../../context/AppContext';
import { loadPersonalizationProfile } from '../../../domain/personalization';
import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';
import {
  getProductExperienceMetrics,
  recordSpatialExplorationAction,
  recordSpatialGameCompletion,
} from '../../../domain/cognitive/productExperienceMetrics';
import {
  FOREST_BRIDGE_LEVELS,
  coordKey,
  evaluateBridgePath,
  getForestBridgeLevel,
  togglePlankAt,
  undoPlankAction,
} from '../../../domain/games/forestBridgeLogic';
import type { ForestBridgeLevelId } from '../../../domain/games/types';
import { MINI_GAME_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import { StorybookStageShell, useReducedMotionFlag } from '../../common/StorybookStageShell';
import { StorybookCastPortrait, StorybookSymbol } from '../StorybookPresentation';
import { AdventureSmartCoach } from '../AdventureSmartCoach';

export interface EmbeddedSpatialGameProps {
  onExit: () => void;
  embeddedInHub?: boolean;
  isAdultPreview?: boolean;
}

const STREAM_BLOCKED_SPOKEN =
  '身边的大人在家庭设置里暂时收起了「小溪搭桥大冒险」，你可以先回小岛玩其他开放的活动哦！';

export const ForestBridgeGame: React.FC<EmbeddedSpatialGameProps> = ({
  onExit,
  embeddedInHub = false,
}) => {
  const app = useOptionalApp();
  const personalization = app?.personalization ?? loadPersonalizationProfile();
  const speakerId = personalization.companionId || 'guoguo_squirrel';
  const reducedMotion = useReducedMotionFlag();
  const isApproved = ContentAuditRegistry.canRenderContent('game_forest_bridge');

  const [levelId, setLevelId] = useState<ForestBridgeLevelId>('bridge_shallow_stream');
  const [placedPlanks, setPlacedPlanks] = useState<string[]>([]);
  const [history, setHistory] = useState<string[][]>([]);
  const [walkPhase, setWalkPhase] = useState<'BUILDING' | 'WALKING' | 'ARRIVED'>('BUILDING');
  const [walkerStepIndex, setWalkerStepIndex] = useState<number>(-1);
  const [feedbackText, setFeedbackText] = useState<string>(
    () => getForestBridgeLevel('bridge_shallow_stream').spokenIntro
  );
  const [firstGapKey, setFirstGapKey] = useState<string | null>(null);
  const [collectedAcornsCount, setCollectedAcornsCount] = useState<number>(0);
  const [switchActivated, setSwitchActivated] = useState<boolean>(false);
  const [bellRung, setBellRung] = useState<boolean>(false);
  const [completedLevelIds, setCompletedLevelIds] = useState<string[]>(
    () => getProductExperienceMetrics().completedSpatialGameLevels.forest_bridge
  );

  const walkTimerRef = useRef<number | null>(null);
  const level = getForestBridgeLevel(levelId);
  const pathEval = evaluateBridgePath(level, placedPlanks, { switchActivated });
  const hasSwitchMechanics = level.grid.some((row) =>
    row.some((cell) => cell === 'LILYPAD_SWITCH' || cell === 'REED_GATE')
  );

  useEffect(() => {
    return () => {
      if (walkTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(walkTimerRef.current);
      }
    };
  }, []);

  const clearWalkTimer = () => {
    if (walkTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(walkTimerRef.current);
      walkTimerRef.current = null;
    }
  };

  const handleSelectLevel = (nextId: ForestBridgeLevelId) => {
    clearWalkTimer();
    sounds.playCardSelect?.();
    speechNarrator.stop();
    const nextLevel = getForestBridgeLevel(nextId);
    setLevelId(nextId);
    setPlacedPlanks([]);
    setHistory([]);
    setWalkPhase('BUILDING');
    setWalkerStepIndex(-1);
    setFirstGapKey(null);
    setCollectedAcornsCount(0);
    setSwitchActivated(false);
    setBellRung(false);
    setFeedbackText(nextLevel.spokenIntro);
  };

  const handleToggleSwitch = () => {
    if (walkPhase === 'WALKING') return;
    clearWalkTimer();
    const next = !switchActivated;
    setSwitchActivated(next);
    setWalkPhase('BUILDING');
    setWalkerStepIndex(-1);
    setFirstGapKey(null);
    sounds.playWoodLatch?.();
    recordSpatialExplorationAction('forest_bridge');
    const msg = next
      ? '咔哒！浮叶开关按下去，芦苇小闸门轻轻打开啦！'
      : '芦苇小闸门轻轻合上啦，还可以顺着水路或再按开关通行。';
    setFeedbackText(msg);
    speechNarrator.speak(msg, undefined, undefined, {
      speakerId,
      sceneId: 'forest_bridge',
    });
  };

  const handleTapCell = (r: number, c: number) => {
    if (walkPhase === 'WALKING') return;
    clearWalkTimer();
    const tappedCell = level.grid[r]?.[c];
    if (tappedCell === 'LILYPAD_SWITCH') {
      handleToggleSwitch();
      return;
    }
    if (tappedCell === 'BELL_POST') {
      setBellRung(true);
      sounds.playBell?.();
      recordSpatialExplorationAction('forest_bridge');
      const msg = '叮铃铃！溪心铜铃响起来啦，小脚踩上去稳稳的！';
      setFeedbackText(msg);
      speechNarrator.speak(msg, undefined, undefined, {
        speakerId,
        sceneId: 'forest_bridge',
      });
      return;
    }
    if (tappedCell === 'REED_GATE') {
      sounds.playMarimba?.();
      setFeedbackText(
        switchActivated
          ? '芦苇小闸门已经打开啦，木板连过来就能顺顺走过去！'
          : '芦苇小闸门还关着呢，点一下绿色浮叶开关就能打开它哦！'
      );
      return;
    }

    const res = togglePlankAt(level, placedPlanks, history, r, c);
    setPlacedPlanks(res.placedPlanks);
    setHistory(res.history);
    setWalkPhase('BUILDING');
    setWalkerStepIndex(-1);
    setFirstGapKey(null);
    setFeedbackText(res.message);

    if (res.changed) {
      sounds.playClick();
      recordSpatialExplorationAction('forest_bridge');
    } else {
      sounds.playMarimba?.();
    }
  };

  const handleUndo = () => {
    clearWalkTimer();
    const undone = undoPlankAction(placedPlanks, history);
    if (!undone.undone) return;
    sounds.playClick();
    setPlacedPlanks(undone.placedPlanks);
    setHistory(undone.history);
    setWalkPhase('BUILDING');
    setWalkerStepIndex(-1);
    setFirstGapKey(null);
    setFeedbackText('收起了一块小木板，可以继续调整路线。');
    speechNarrator.speak('已收起一块小木板，试试看别的路线吧。', undefined, undefined, {
      speakerId,
      sceneId: 'forest_bridge',
    });
  };

  const handleReset = () => {
    clearWalkTimer();
    sounds.playPaperFold?.();
    setPlacedPlanks([]);
    setHistory([]);
    setWalkPhase('BUILDING');
    setWalkerStepIndex(-1);
    setFirstGapKey(null);
    setCollectedAcornsCount(0);
    setSwitchActivated(false);
    setBellRung(false);
    setFeedbackText(level.spokenIntro);
    speechNarrator.speak('小溪已经恢复空水面啦，重新开始搭小木桥吧！', undefined, undefined, {
      speakerId,
      sceneId: 'forest_bridge',
    });
  };

  const handleWalkAcross = () => {
    clearWalkTimer();
    const check = evaluateBridgePath(level, placedPlanks, { switchActivated });
    if (!check.connected) {
      sounds.playClick();
      setWalkPhase('BUILDING');
      setWalkerStepIndex(check.path.length - 1);
      setFirstGapKey(check.firstGap ? coordKey(check.firstGap.r, check.firstGap.c) : null);
      setFeedbackText(check.guidanceText);
      speechNarrator.speak(
        '小溪还没连到草地对岸呢，点一点发光提示的水面放上一块木板试试看！',
        undefined,
        undefined,
        { speakerId, sceneId: 'forest_bridge' }
      );
      return;
    }

    setFirstGapKey(null);
    setCollectedAcornsCount(check.collectedAcorns.length);
    const hasBellOnPath = check.path.some((pt) => level.grid[pt.r][pt.c] === 'BELL_POST');

    const finalizeArrival = () => {
      setWalkPhase('ARRIVED');
      setWalkerStepIndex(check.path.length - 1);
      setFeedbackText(level.completionSpoken);
      if (hasBellOnPath) {
        setBellRung(true);
        sounds.playBell?.();
      }
      sounds.playWarmBloom?.();
      const updated = recordSpatialGameCompletion('forest_bridge', level.id, {
        gameId: 'forest_bridge',
        scenarioTitle: level.title,
        eventStage: 'COMPLETED_OBSERVED',
        childChoiceSummary: `搭通「${level.title}」（共 ${check.path.length} 步）`,
        companionReactionText: `我们刚才一起在《小溪搭桥大冒险》搭通了「${level.title}」，每块木板都接得稳稳的！`,
        updatedAt: new Date().toISOString(),
      });
      setCompletedLevelIds(updated.completedSpatialGameLevels.forest_bridge);
      app?.unlockMedal?.('spatial-builder');
      speechNarrator.speak(level.completionSpoken, undefined, undefined, {
        speakerId,
        sceneId: 'forest_bridge',
      });
    };

    if (reducedMotion || typeof window === 'undefined') {
      finalizeArrival();
      return;
    }

    setWalkPhase('WALKING');
    setWalkerStepIndex(0);
    sounds.playDiscoveryChime?.();
    setFeedbackText('咚咚咚，伙伴正踩着你搭的小木板往前走！');

    const stepForward = (idx: number) => {
      if (idx >= check.path.length - 1) {
        finalizeArrival();
        return;
      }
      walkTimerRef.current = window.setTimeout(() => {
        const nextPt = check.path[idx + 1];
        setWalkerStepIndex(idx + 1);
        if (nextPt && level.grid[nextPt.r][nextPt.c] === 'BELL_POST') {
          setBellRung(true);
          sounds.playBell?.();
        } else {
          sounds.playTap?.();
        }
        stepForward(idx + 1);
      }, 220);
    };
    stepForward(0);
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
          {STREAM_BLOCKED_SPOKEN}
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

  const lexicon = MINI_GAME_PINYIN_LEXICON.game_forest_bridge;
  const activeWalkerCoord =
    walkerStepIndex >= 0 && walkerStepIndex < pathEval.path.length
      ? pathEval.path[walkerStepIndex]
      : null;

  return (
    <div
      data-testid="forest-bridge-game"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="space-y-3 min-w-0"
    >
      {!embeddedInHub && (
        <div
          data-testid="v2-game-stage-forest-bridge"
          className="qy-glass-wood rounded-2xl px-4 py-2.5 border border-[var(--qy-twilight-border)] flex items-center justify-between gap-2"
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

      {/* 关卡切换条 */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 pb-0.5 max-w-full">
        {FOREST_BRIDGE_LEVELS.map((lv, index) => {
          const isSelected = lv.id === level.id;
          const isDone = completedLevelIds.includes(lv.id);
          return (
            <button
              key={lv.id}
              type="button"
              data-testid={`forest-bridge-level-${lv.id}`}
              aria-pressed={isSelected}
              onClick={() => handleSelectLevel(lv.id)}
              className={`qy-paper-card qy-3d-wood-tile shrink-0 whitespace-nowrap min-w-[56px] min-h-[56px] px-3 sm:px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-black border cursor-pointer flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-[var(--qy-twilight-bg)] border-[var(--qy-twilight-border)] text-[var(--qy-twilight-ink)] ring-2 ring-[var(--qy-twilight-border)]'
                  : 'bg-[#FAF7F0] border-[#C6A982]/75 text-[var(--qy-pebble-ink)] hover:bg-[#F3ECE0]'
              }`}
            >
              <span>第 {index + 1} 关 · {lv.title}</span>
              {isDone && (
                <span className="px-1.5 py-0.5 rounded-full text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)]">
                  已搭通
                </span>
              )}
            </button>
          );
        })}
      </div>

      <StorybookStageShell
        testId="forest-bridge-3d-stage"
        backdropUrl="/visual-v2/scene-stage/scene_two_homes_bridge.webp"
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
                  speechNarrator.speak(level.spokenIntro, undefined, undefined, {
                    speakerId,
                    sceneId: 'forest_bridge',
                  })
                }
                aria-label="听一听小溪搭桥玩法"
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-ochre-ink)] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>看看小路</span>
              </button>
            </div>
            <p className="text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)] leading-snug">
              {level.subtitle}
            </p>
          </div>
        }
        companion={
          <AdventureSmartCoach
            gameId="forest_bridge"
            bridgePlankCount={placedPlanks.length}
            bridgeConnected={pathEval.connected}
            bridgeWalkPhase={walkPhase}
            bridgeSwitchActivated={switchActivated}
          />
        }
      >
        <div className="qy-river-stage p-3 sm:p-4 space-y-3">
          {/* 5x4 互动小溪网格 */}
          <div className="grid grid-cols-5 gap-2 sm:gap-2.5 max-w-xl mx-auto">
            {level.grid.map((row, r) =>
              row.map((cell, c) => {
                const key = coordKey(r, c);
                const hasPlank = placedPlanks.includes(key);
                const isGapHighlight = firstGapKey === key;
                const isWalkerHere =
                  activeWalkerCoord?.r === r && activeWalkerCoord?.c === c;
                const isInPath =
                  walkPhase !== 'BUILDING' &&
                  pathEval.path.some((pt) => pt.r === r && pt.c === c);

                let cellStyle =
                  'bg-[var(--qy-twilight-bg)]/90 border-[var(--qy-twilight-border)] text-[var(--qy-twilight-ink)] qy-3d-water-wave';
                let cellLabel = '水面';
                let cellIcon = '🌊';

                if (cell === 'START_DOCK') {
                  cellStyle =
                    'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]';
                  cellLabel = '木码头';
                  cellIcon = '🪵';
                } else if (cell === 'GOAL_MEADOW') {
                  cellStyle =
                    'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]';
                  cellLabel = '绿草地';
                  cellIcon = '🌿';
                } else if (cell === 'ROCK') {
                  cellStyle =
                    'bg-[var(--qy-pebble-bg)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)]';
                  cellLabel = '大石头';
                  cellIcon = '🪨';
                } else if (cell === 'LILYPAD_FROG') {
                  cellStyle =
                    'bg-[var(--qy-moss-bg)]/75 border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]';
                  cellLabel = '小青蛙';
                  cellIcon = '🐸';
                } else if (cell === 'ACORN_STOP') {
                  cellStyle =
                    'bg-[#F8F0DF] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]';
                  cellLabel = '小橡果';
                  cellIcon = '🌰';
                } else if (cell === 'LILYPAD_SWITCH') {
                  cellStyle = switchActivated
                    ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-ink)] text-[var(--qy-moss-ink)] ring-2 ring-[var(--qy-moss-border)]'
                    : 'bg-[#E9F2E4] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]';
                  cellLabel = switchActivated ? '开关已开' : '浮叶开关';
                  cellIcon = '🪷';
                } else if (cell === 'REED_GATE') {
                  cellStyle = switchActivated
                    ? 'bg-[#EFE5D3] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                    : 'bg-[var(--qy-pebble-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]';
                  cellLabel = switchActivated ? '闸门已开' : '芦苇闸门';
                  cellIcon = switchActivated ? '🌿' : '🚧';
                } else if (cell === 'BELL_POST') {
                  cellStyle = bellRung
                    ? 'bg-[#F7E5B8] border-[var(--qy-ochre-ink)] text-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)]'
                    : 'bg-[#F8F0DF] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]';
                  cellLabel = bellRung ? '铜铃响啦' : '铜铃驿站';
                  cellIcon = '🔔';
                } else if (hasPlank) {
                  cellStyle =
                    'bg-[#EFE5D3] border-[var(--qy-wood-rim-strong)] text-[var(--qy-ink)] shadow-sm';
                  cellLabel = '已搭木板';
                  cellIcon = '🪵';
                }

                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`forest-bridge-cell-${r}-${c}`}
                    data-cell-kind={cell}
                    data-has-plank={hasPlank ? 'true' : 'false'}
                    data-gate-open={cell === 'REED_GATE' ? (switchActivated ? 'true' : 'false') : undefined}
                    data-bell-rung={cell === 'BELL_POST' ? (bellRung ? 'true' : 'false') : undefined}
                    onClick={() => handleTapCell(r, c)}
                    aria-label={`第${r + 1}行第${c + 1}列 ${cellLabel}`}
                    className={`qy-3d-wood-tile relative min-w-[56px] min-h-[60px] sm:min-h-[68px] rounded-2xl border-2 p-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${cellStyle} ${
                      isGapHighlight
                        ? 'ring-4 ring-[var(--qy-hibiscus-border)]'
                        : isInPath
                        ? 'ring-2 ring-[var(--qy-moss-ink)]'
                        : ''
                    }`}
                  >
                    {cell === 'LILYPAD_FROG' ? (
                      <StorybookCastPortrait cast="guagua_frog" mood="calm" className="w-8 h-8" />
                    ) : (
                      <span className="text-lg sm:text-xl leading-none" aria-hidden="true">
                        {isWalkerHere ? '🐾' : cellIcon}
                      </span>
                    )}
                    <span className="text-xs font-bold leading-tight truncate max-w-full">
                      {isWalkerHere ? '在这里' : cellLabel}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* 实时反馈提示条 */}
          <div className="rounded-2xl bg-[#FAF7F0]/92 border border-[#C6A982]/75 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[var(--qy-pebble-ink)]">
            {feedbackText}
          </div>

          {/* 操作按钮条 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="forest-bridge-undo-btn"
                onClick={handleUndo}
                disabled={history.length === 0 || walkPhase === 'WALKING'}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] disabled:opacity-50 border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-1.5 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" aria-hidden="true" />
                <span>拆一块</span>
              </button>

              <button
                type="button"
                data-testid="forest-bridge-reset-btn"
                onClick={handleReset}
                disabled={walkPhase === 'WALKING'}
                className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] disabled:opacity-50 border border-[#C6A982]/75 text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>重新摆</span>
              </button>

              {hasSwitchMechanics && (
                <button
                  type="button"
                  data-testid="forest-bridge-switch-btn"
                  aria-pressed={switchActivated}
                  onClick={handleToggleSwitch}
                  disabled={walkPhase === 'WALKING'}
                  className={`qy-3d-clay-pill min-w-[56px] min-h-[56px] px-4 py-2 rounded-2xl border-2 text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer ${
                    switchActivated
                      ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-ink)] text-[var(--qy-moss-ink)]'
                      : 'bg-[#F8F0DF] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] hover:bg-[#F3ECE0]'
                  }`}
                >
                  <span aria-hidden="true">🪷</span>
                  <span>{switchActivated ? '浮叶开关已开' : '按下浮叶开关'}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="forest-bridge-walk-btn"
              onClick={handleWalkAcross}
              disabled={walkPhase === 'WALKING'}
              className="qy-3d-wood-tile min-w-[56px] min-h-[56px] px-5 py-2.5 rounded-2xl bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] disabled:opacity-60 text-[var(--qy-paper-cream-0)] font-black text-sm flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Footprints className="w-4 h-4" aria-hidden="true" />
              <span>{walkPhase === 'WALKING' ? '正在走过去…' : '试着走过去'}</span>
            </button>
          </div>

          {walkPhase === 'ARRIVED' && (
            <div
              data-testid="forest-bridge-completed-banner"
              className="rounded-2xl bg-[var(--qy-moss-bg)] border-2 border-[var(--qy-moss-border)] p-3.5 text-center space-y-1.5"
            >
              <p className="text-sm sm:text-base font-black text-[var(--qy-moss-ink)]">
                🎉 小溪木桥搭通啦！{collectedAcornsCount > 0 ? `顺路还捡到了 ${collectedAcornsCount} 颗小橡果！` : ''}
              </p>
              <p className="text-xs sm:text-sm font-medium text-[var(--qy-pebble-ink)]">
                {level.completionSpoken}
              </p>
            </div>
          )}
        </div>
      </StorybookStageShell>
    </div>
  );
};
