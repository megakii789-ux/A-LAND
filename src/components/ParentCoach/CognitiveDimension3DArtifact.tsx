import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, MoveHorizontal } from 'lucide-react';
import { useReducedMotionFlag } from '../common/StorybookStageShell';
import { sounds } from '../../utils/sound';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../utils/scrollInteractionGuard';

export interface CognitiveDimension3DArtifactProps {
  dimension: 'fen' | 'tong' | 'ze';
}

const INTERACTIVE_TILT_EXCLUSION_SELECTOR = 'button, input, a, [data-no-stage-tilt="true"]';

/**
 * 3D Cognitive Dimension Physical Artifact Explorer
 * Visually and tangibly teaches parents the 3 core psychological postures:
 * - 分 (Separation): 3D isometric dual-blocks demonstrating separation of facts from feelings
 * - 通 (Connection): 3D empathy bridge connecting two independent floating islands
 * - 择 (Choice): 3D tactile agency compass for bounded micro-choices
 */
export const CognitiveDimension3DArtifact: React.FC<CognitiveDimension3DArtifactProps> = ({ dimension }) => {
  const reducedMotion = useReducedMotionFlag();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [specular, setSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });

  // State for "分" (Separation)
  const [separationDistance, setSeparationDistance] = useState<number>(35); // 0 (stuck) to 100 (clearly separated)

  // State for "通" (Connection)
  const [isResonating, setIsResonating] = useState<boolean>(false);

  // State for "择" (Choice)
  const [selectedChoice, setSelectedChoice] = useState<'a' | 'b' | null>('a');
  const [compassAngle, setCompassAngle] = useState<number>(-35);

  const resetStageTilt = () => {
    setTilt({ x: 0, y: 0 });
    setSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  useEffect(() => {
    if (reducedMotion) {
      resetStageTilt();
    }
  }, [reducedMotion]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      resetStageTilt();
    });
  }, []);

  const updateStageTiltFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !stageRef.current || isScrollActivityLocked() || isTouchPointerEvent(e)) {
      if (isScrollActivityLocked() || isTouchPointerEvent(e)) {
        resetStageTilt();
      }
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (targetEl && typeof targetEl.closest === 'function' && targetEl.closest(INTERACTIVE_TILT_EXCLUSION_SELECTOR)) {
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setTilt({
      x: Number((-ny * 8).toFixed(3)) || 0,
      y: Number((nx * 10).toFixed(3)) || 0,
    });
    setSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  const handleSeparateToggle = () => {
    sounds.playWoodLatch?.();
    setSeparationDistance(prev => (prev > 50 ? 10 : 80));
  };

  const handleResonate = () => {
    sounds.playWarmBloom?.();
    setIsResonating(true);
    setTimeout(() => setIsResonating(false), 2400);
  };

  const handleSelectChoice = (choice: 'a' | 'b', angle: number) => {
    sounds.playScaleClink?.();
    setSelectedChoice(choice);
    setCompassAngle(angle);
  };

  return (
    <div
      data-testid="cognitive-dimension-3d-artifact"
      data-dimension={dimension}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-3d-book-stack bg-[#F6F3EC] rounded-2xl p-4 sm:p-5 border border-[#DFD6C5] mt-4 overflow-hidden select-none"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-black text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)] border border-[#CFA66B] px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            3D 物理认知教具
          </span>
          <span className="text-xs font-bold text-[var(--qy-pebble-ink)]">
            {dimension === 'fen' && '事实与情绪的物理分离模拟'}
            {dimension === 'tong' && '独立岛屿间的双向共情桥梁'}
            {dimension === 'ze' && '安全围栏内的微选择罗盘'}
          </span>
        </div>
      </div>

      {/* ARTIFACT 1: 分 (Separation) */}
      {dimension === 'fen' && (
        <div className="flex flex-col items-center">
          {/* 3D Isometric Stage (Outer Shell owns overflow-hidden & perspective; inner .qy-3d-diorama-plane unclipped) */}
          <div
            ref={stageRef}
            data-testid="cognitive-3d-stage-fen"
            data-3d-stage="true"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            onPointerDown={updateStageTiltFromPointer}
            onPointerMove={updateStageTiltFromPointer}
            onPointerUp={resetStageTilt}
            onPointerCancel={resetStageTilt}
            onPointerLeave={resetStageTilt}
            className="qy-3d-diorama-stage touch-pan-y relative w-full h-48 sm:h-56 bg-linear-to-b from-[var(--qy-twilight-bg)]/70 to-[#F6F3EC] rounded-xl border border-[#DFD6C5] flex items-center justify-center overflow-hidden"
          >
            {/* Ground grid plane */}
            <div
              className="absolute inset-0 opacity-15 pointer-events-none"
              style={{
                backgroundImage: 'radial-gradient(var(--qy-twilight-ink) 1px, transparent 1px)',
                backgroundSize: '16px 16px'
              }}
            />
            <div
              aria-hidden="true"
              className="qy-3d-specular"
              style={
                {
                  '--qy-specular-x': `${specular.x}%`,
                  '--qy-specular-y': `${specular.y}%`,
                  opacity: reducedMotion || !specular.active ? 0 : 1,
                } as React.CSSProperties
              }
            />

            {/* Unclipped inner 3D plane for dual blocks */}
            <div
              className="qy-3d-diorama-plane relative flex items-center justify-center"
              style={
                reducedMotion
                  ? undefined
                  : {
                      transform: `rotateX(${25 + tilt.x}deg) rotateY(${-20 + tilt.y}deg)`,
                    }
              }
            >
              {/* Block A: 事实方块 (Fact Block) */}
              <div
                className="qy-3d-standee w-24 sm:w-28 h-20 sm:h-24 bg-[var(--qy-twilight-ink)] rounded-xl shadow-2xl border-2 border-[var(--qy-twilight-border)] flex flex-col items-center justify-center text-[#FFFCF7] text-center p-2 transition-transform duration-500 motion-reduce:transition-none"
                style={
                  reducedMotion
                    ? undefined
                    : {
                        transform: `translateX(-${separationDistance * 0.9}px) translateZ(${separationDistance * 0.2}px)`,
                      }
                }
              >
                <span className="text-xl sm:text-2xl mb-0.5">📦</span>
                <span className="text-xs sm:text-sm font-black">客观事实</span>
                <span className="text-xs opacity-90 font-medium">“积木倒了”</span>
              </div>

              {/* Connecting Tension String (visualizing cognitive fusion vs detachment) */}
              <div
                className="h-1 bg-[var(--qy-ochre-ink)]/80 transition-all duration-500 motion-reduce:transition-none rounded-full"
                style={{
                  width: `${separationDistance * 1.5}px`,
                  opacity: separationDistance > 60 ? 0.2 : 0.85
                }}
              />

              {/* Block B: 情绪方块 (Emotion Block) */}
              <div
                className="qy-3d-standee w-24 sm:w-28 h-20 sm:h-24 bg-[var(--qy-ochre-ink)] rounded-xl shadow-2xl border-2 border-[var(--qy-ochre-border)] flex flex-col items-center justify-center text-[#FFFCF7] text-center p-2 transition-transform duration-500 motion-reduce:transition-none"
                style={
                  reducedMotion
                    ? undefined
                    : {
                        transform: `translateX(${separationDistance * 0.9}px) translateZ(${separationDistance * 0.2}px)`,
                      }
                }
              >
                <span className="text-xl sm:text-2xl mb-0.5">🔥</span>
                <span className="text-xs sm:text-sm font-black">当下感受</span>
                <span className="text-xs opacity-90 font-medium">“我很沮丧”</span>
              </div>
            </div>

            {/* Real-time status banner inside viewport */}
            <div className="absolute bottom-2.5 px-3 py-1 bg-[#FFFCF7]/95 backdrop-blur-xs rounded-full border border-[#DFD6C5] text-xs font-bold text-[var(--qy-pebble-ink)] shadow-2xs">
              {separationDistance > 50 ? (
                <span className="text-[var(--qy-moss-ink)]">✅ 事实与情绪已分离：孩子看清客观事件，情绪被允许流动</span>
              ) : (
                <span className="text-[var(--qy-ochre-ink)]">⚠️ 概念黏连：孩子容易觉得“我把积木弄倒是因为我很笨”</span>
              )}
            </div>
          </div>

          {/* Interactive controls */}
          <div className="w-full mt-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleSeparateToggle}
              className="qy-3d-wood-tile flex-1 min-h-[56px] min-w-[56px] py-2 px-4 bg-[var(--qy-twilight-ink)] hover:opacity-95 text-[#FFFCF7] rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
            >
              <MoveHorizontal className="w-4 h-4" />
              <span>{separationDistance > 50 ? '体验“黏连状态”' : '体验“退后一步·物理分离”'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ARTIFACT 2: 通 (Connection) */}
      {dimension === 'tong' && (
        <div className="flex flex-col items-center">
          <div
            ref={stageRef}
            data-testid="cognitive-3d-stage-tong"
            data-3d-stage="true"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            onPointerDown={updateStageTiltFromPointer}
            onPointerMove={updateStageTiltFromPointer}
            onPointerUp={resetStageTilt}
            onPointerCancel={resetStageTilt}
            onPointerLeave={resetStageTilt}
            className="qy-3d-diorama-stage touch-pan-y relative w-full h-48 sm:h-56 bg-linear-to-b from-[var(--qy-moss-bg)]/70 to-[#F6F3EC] rounded-xl border border-[#DFD6C5] flex items-center justify-center overflow-hidden"
          >
            {/* Water waves background */}
            <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(#426C54_1px,transparent_1px)] [background-size:20px_20px]" />
            <div
              aria-hidden="true"
              className="qy-3d-specular"
              style={
                {
                  '--qy-specular-x': `${specular.x}%`,
                  '--qy-specular-y': `${specular.y}%`,
                  opacity: reducedMotion || !specular.active ? 0 : 1,
                } as React.CSSProperties
              }
            />

            {/* Unclipped inner 3D Dual Islands & Empathy Bridge */}
            <div
              className="qy-3d-diorama-plane relative flex items-center justify-between w-full max-w-[360px] px-2"
              style={
                reducedMotion
                  ? undefined
                  : {
                      transform: `rotateX(${20 + tilt.x}deg) rotateY(${-10 + tilt.y}deg)`,
                    }
              }
            >
              {/* Island A: Child's Boundary */}
              <div className="qy-3d-standee w-24 sm:w-28 h-24 sm:h-28 shrink-0 rounded-3xl bg-[var(--qy-moss-ink)] shadow-2xl border-4 border-[var(--qy-moss-border)] flex flex-col items-center justify-center text-[#FFFCF7] text-center p-1.5 sm:p-2 z-10">
                <span className="text-2xl sm:text-3xl mb-0.5">🌱</span>
                <span className="text-xs sm:text-sm font-black">孩子的小岛</span>
                <span className="text-xs opacity-90">有独立的边界</span>
              </div>

              {/* Interactive 3D Resonating Bridge */}
              <div className="relative flex-1 h-12 flex items-center justify-center px-1 min-w-[48px]">
                {/* Bridge arch */}
                <div
                  className={`w-full h-3 rounded-full transition-all duration-700 motion-reduce:transition-none ${
                    isResonating
                      ? 'bg-linear-to-r from-[var(--qy-ochre-border)] via-[var(--qy-hibiscus-border)] to-[var(--qy-moss-border)] shadow-lg scale-y-125 motion-reduce:scale-y-100'
                      : 'bg-[#DFD6C5] border border-[#C6B9A3]'
                  }`}
                />
                {/* Wave resonance pulses */}
                {isResonating && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-xs font-black text-[var(--qy-ochre-ink)] bg-[#FFFCF7]/95 px-2.5 py-0.5 rounded-full border border-[var(--qy-ochre-border)] shadow-md animate-pulse motion-reduce:animate-none whitespace-nowrap">
                      “我听懂你了，我陪着你” 🤝
                    </span>
                  </div>
                )}
              </div>

              {/* Island B: Adult's Boundary */}
              <div className="qy-3d-standee w-24 sm:w-28 h-24 sm:h-28 shrink-0 rounded-3xl bg-[var(--qy-twilight-ink)] shadow-2xl border-4 border-[var(--qy-twilight-border)] flex flex-col items-center justify-center text-[#FFFCF7] text-center p-1.5 sm:p-2 z-10">
                <span className="text-2xl sm:text-3xl mb-0.5">🏡</span>
                <span className="text-xs sm:text-sm font-black">大人的小岛</span>
                <span className="text-xs opacity-90">稳定的避风港</span>
              </div>
            </div>

            <div className="absolute bottom-2.5 px-3 py-1 bg-[#FFFCF7]/95 backdrop-blur-xs rounded-full border border-[#DFD6C5] text-xs font-bold text-[var(--qy-pebble-ink)] shadow-2xs max-w-[94%] text-center">
              {isResonating ? '✨ 共情桥梁共振中：不吞并彼此，但温暖流动' : '点击下方按钮体验共情波'}
            </div>
          </div>

          <div className="w-full mt-3">
            <button
              type="button"
              onClick={handleResonate}
              className="qy-3d-wood-tile w-full min-h-[56px] min-w-[56px] py-2 px-4 bg-[var(--qy-moss-ink)] hover:opacity-95 text-[#FFFCF7] rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
            >
              <Sparkles className="w-4 h-4" />
              <span>敲响“共情共振波”</span>
            </button>
          </div>
        </div>
      )}

      {/* ARTIFACT 3: 择 (Choice) */}
      {dimension === 'ze' && (
        <div className="flex flex-col items-center">
          <div
            ref={stageRef}
            data-testid="cognitive-3d-stage-ze"
            data-3d-stage="true"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            onPointerDown={updateStageTiltFromPointer}
            onPointerMove={updateStageTiltFromPointer}
            onPointerUp={resetStageTilt}
            onPointerCancel={resetStageTilt}
            onPointerLeave={resetStageTilt}
            className="qy-3d-diorama-stage touch-pan-y relative w-full h-48 sm:h-56 bg-linear-to-b from-[var(--qy-ochre-bg)]/70 to-[#F6F3EC] rounded-xl border border-[#DFD6C5] flex items-center justify-center overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="qy-3d-specular"
              style={
                {
                  '--qy-specular-x': `${specular.x}%`,
                  '--qy-specular-y': `${specular.y}%`,
                  opacity: reducedMotion || !specular.active ? 0 : 1,
                } as React.CSSProperties
              }
            />

            {/* Unclipped inner 3D Dial Stage */}
            <div
              className="qy-3d-diorama-plane qy-3d-standee relative w-44 sm:w-48 h-44 sm:h-48 rounded-full bg-linear-to-br from-[var(--qy-ochre-bg)] via-[#FFFCF7] to-[var(--qy-ochre-bg)] border-4 border-[var(--qy-ochre-border)] shadow-2xl flex items-center justify-center"
              style={
                reducedMotion
                  ? undefined
                  : {
                      transform: `rotateX(${30 + tilt.x}deg) rotateY(${tilt.y}deg)`,
                    }
              }
            >
              {/* Dial tick marks */}
              <div className="absolute inset-2 rounded-full border border-dashed border-[var(--qy-ochre-border)]/70" />

              {/* Option A Sector */}
              <div className="absolute top-2.5 left-3 text-center">
                <span className="text-xs font-black text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)] px-2 py-0.5 rounded-md border border-[var(--qy-ochre-border)]">
                  A: 先穿睡衣
                </span>
              </div>

              {/* Option B Sector */}
              <div className="absolute top-2.5 right-3 text-center">
                <span className="text-xs font-black text-[var(--qy-twilight-ink)] bg-[var(--qy-twilight-bg)] px-2 py-0.5 rounded-md border border-[var(--qy-twilight-border)]">
                  B: 先刷牙齿
                </span>
              </div>

              {/* Non-negotiable boundary at bottom */}
              <div className="absolute bottom-2 text-center w-full">
                <span className="text-xs font-bold text-[var(--qy-pebble-ink)] bg-[#F6F3EC] border border-[#DFD6C5] px-2 py-0.5 rounded-full">
                  围栏：今晚必须准备入睡
                </span>
              </div>

              {/* 3D Rotating Compass Needle */}
              <div
                className="w-1.5 h-20 bg-linear-to-t from-[var(--qy-pebble-border)] via-[var(--qy-ochre-ink)] to-[var(--qy-hibiscus-ink)] rounded-full shadow-lg transition-transform duration-500 ease-out motion-reduce:transition-none origin-center"
                style={{
                  transform: `rotate(${compassAngle}deg)`,
                  transformOrigin: 'center center'
                }}
              />

              {/* Center Pivot Bevel */}
              <div className="absolute w-5 h-5 rounded-full bg-[#FFFCF7] border-2 border-[var(--qy-ochre-ink)] shadow-md" />
            </div>

            <div className="absolute bottom-2.5 px-3 py-1 bg-[#FFFCF7]/95 backdrop-blur-xs rounded-full border border-[#DFD6C5] text-xs font-bold text-[var(--qy-pebble-ink)] shadow-2xs">
              {selectedChoice === 'a' && '孩子选择 A：掌控感获得满足，自主配合完成入睡'}
              {selectedChoice === 'b' && '孩子选择 B：尊重孩子的掌控感，无需对抗与威逼'}
            </div>
          </div>

          <div className="w-full mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSelectChoice('a', -45)}
              className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                selectedChoice === 'a'
                  ? 'bg-[var(--qy-ochre-ink)] text-[#FFFCF7]'
                  : 'bg-[#FFFCF7] text-[var(--qy-pebble-ink)] border border-[#DFD6C5] hover:bg-[#F6F3EC]'
              }`}
            >
              <span>转到选项 A</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectChoice('b', 45)}
              className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                selectedChoice === 'b'
                  ? 'bg-[var(--qy-twilight-ink)] text-[#FFFCF7]'
                  : 'bg-[#FFFCF7] text-[var(--qy-pebble-ink)] border border-[#DFD6C5] hover:bg-[#F6F3EC]'
              }`}
            >
              <span>转到选项 B</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
