import React, { useState, useRef, useEffect } from 'react';
import { sounds } from '../../utils/sound';
import { useReducedMotionFlag } from './StorybookStageShell';
import {
  TOUCH_SCROLL_DRIFT_THRESHOLD_PX,
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../utils/scrollInteractionGuard';

export interface Interactive3DMedalTokenProps {
  frontIcon: string;
  frontTitle: string;
  frontSubtitle?: string;
  backDescription: string;
  backAffirmation?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'gold' | 'emerald' | 'amber' | 'sky' | 'rose';
  isUnlocked?: boolean;
  interactiveInspect?: boolean;
}

const COLOR_THEMES = {
  gold: {
    gradient: 'from-[#F8F0DF] via-[#E2B96F] to-[#C2813B]',
    border: 'border-[#A66E2E]',
    shadow: 'shadow-[#8E5B24]/25',
    ring: 'ring-[#CFA66B]',
    text: 'text-[#3A280F]',
    backBg: 'bg-gradient-to-br from-[#FCF9F2] to-[#EFE0C3]'
  },
  emerald: {
    gradient: 'from-[#EBF2EA] via-[#A9C9AF] to-[#6E9C77]',
    border: 'border-[#3B6E4C]',
    shadow: 'shadow-[#254A33]/25',
    ring: 'ring-[#8EB296]',
    text: 'text-[#1D3B28]',
    backBg: 'bg-gradient-to-br from-[#FAF7F0] to-[#DCE9DB]'
  },
  amber: {
    gradient: 'from-[#FAF7F0] via-[#E5CFA9] to-[#CFA66B]',
    border: 'border-[#9A7B5C]',
    shadow: 'shadow-[#7A5423]/25',
    ring: 'ring-[#CFA66B]',
    text: 'text-[#2A2622]',
    backBg: 'bg-gradient-to-br from-[#FAF7F0] to-[#EFECE5]'
  },
  sky: {
    gradient: 'from-[#EAF1F5] via-[#9BBCCE] to-[#5689A6]',
    border: 'border-[#3A6D8C]',
    shadow: 'shadow-[#234358]/25',
    ring: 'ring-[#8AAEC3]',
    text: 'text-[#162B3A]',
    backBg: 'bg-gradient-to-br from-[#FCF9F2] to-[#DCE8EE]'
  },
  rose: {
    gradient: 'from-[#F6ECE8] via-[#DFA89C] to-[#BA685A]',
    border: 'border-[#8E4337]',
    shadow: 'shadow-[#6D342B]/25',
    ring: 'ring-[#C98E80]',
    text: 'text-[#4F221C]',
    backBg: 'bg-gradient-to-br from-[#FCF9F2] to-[#EEDAD4]'
  }
};

const SIZE_CONFIGS = {
  sm: {
    box: 'w-20 h-20',
    icon: 'text-2xl',
    title: 'text-xs',
    rim: 'border-2'
  },
  md: {
    box: 'w-32 h-32',
    icon: 'text-4xl',
    title: 'text-sm',
    rim: 'border-4'
  },
  lg: {
    box: 'w-48 h-48 sm:w-56 sm:h-56',
    icon: 'text-6xl sm:text-7xl',
    title: 'text-lg sm:text-xl',
    rim: 'border-6'
  }
};

/**
 * Interactive 3D Medal / Token Component
 * - 3D dual-sided flip with preserve-3d
 * - Touch & pointer drag 3D rotation inspection
 * - Tactile coin rim and material specular highlight
 * - Respects prefers-reduced-motion
 */
export const Interactive3DMedalToken: React.FC<Interactive3DMedalTokenProps> = ({
  frontIcon,
  frontTitle,
  frontSubtitle,
  backDescription,
  backAffirmation = '真实的陪伴比完美的回答更有力量',
  size = 'md',
  variant = 'gold',
  isUnlocked = true,
  interactiveInspect = true
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, startRotY: 0, startRotX: 0 });
  const theme = COLOR_THEMES[variant] || COLOR_THEMES.gold;
  const dimensions = SIZE_CONFIGS[size] || SIZE_CONFIGS.md;
  const reducedMotion = useReducedMotionFlag();

  useEffect(() => {
    if (reducedMotion || !interactiveInspect) {
      setIsDragging(false);
      setTilt({ x: 0, y: 0 });
    }
  }, [reducedMotion, interactiveInspect]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      setIsDragging(false);
      setTilt({ x: 0, y: 0 });
    });
  }, []);

  const handleFlip = () => {
    sounds.playWoodClack();
    setIsFlipped(prev => !prev);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!interactiveInspect || reducedMotion || isScrollActivityLocked()) return;
    setIsDragging(true);
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      startRotY: tilt.y,
      startRotX: tilt.x
    };
    if (!isTouchPointerEvent(e)) {
      (e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !interactiveInspect || reducedMotion || isScrollActivityLocked()) {
      if (isScrollActivityLocked()) {
        setIsDragging(false);
        setTilt({ x: 0, y: 0 });
      }
      return;
    }
    const deltaX = e.clientX - dragStart.current.x;
    const deltaY = e.clientY - dragStart.current.y;
    if (
      isTouchPointerEvent(e) &&
      Math.abs(deltaY) > Math.abs(deltaX) &&
      Math.abs(deltaY) > TOUCH_SCROLL_DRIFT_THRESHOLD_PX
    ) {
      setIsDragging(false);
      setTilt({ x: 0, y: 0 });
      return;
    }
    // Map drag distance to rotation angles
    setTilt({
      x: Math.max(-45, Math.min(45, dragStart.current.startRotX - deltaY * 0.7)),
      y: dragStart.current.startRotY + deltaX * 0.7
    });
  };

  const resetPointerDrag = (e?: React.PointerEvent) => {
    setIsDragging(false);
    setTilt({ x: 0, y: 0 });
    if (e) {
      try {
        const el = e.currentTarget as HTMLElement;
        if (el?.hasPointerCapture?.(e.pointerId)) {
          el.releasePointerCapture?.(e.pointerId);
        }
      } catch {
        // Ignore synthetic event release errors in test renderers
      }
    }
  };

  const handleResetRotation = (e: React.MouseEvent) => {
    e.stopPropagation();
    sounds.playClick();
    setTilt({ x: 0, y: 0 });
  };

  const totalRotateY = (isFlipped ? 180 : 0) + (reducedMotion ? 0 : tilt.y);

  return (
    <div
      className="flex flex-col items-center select-none"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      {/* 3D Perspective Stage */}
      <div
        className={`perspective-[1200px] touch-pan-y cursor-grab active:cursor-grabbing min-w-[56px] min-h-[56px] ${dimensions.box}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={resetPointerDrag}
        onPointerCancel={resetPointerDrag}
        onPointerLeave={resetPointerDrag}
        onClick={handleFlip}
        role="button"
        tabIndex={0}
        aria-label={`${frontTitle}，点击翻转查看说明`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleFlip();
          }
        }}
      >
        <div
          className={`w-full h-full relative transition-transform motion-reduce:transition-none ${isDragging || reducedMotion ? 'duration-0' : 'duration-500'}`}
          style={{
            transformStyle: 'preserve-3d',
            transform: reducedMotion
              ? `rotateY(${isFlipped ? 180 : 0}deg)`
              : `rotateX(${tilt.x}deg) rotateY(${totalRotateY}deg)`
          }}
        >
          {/* FRONT FACE */}
          <div
            className={`absolute inset-0 rounded-full bg-gradient-to-br ${theme.gradient} ${theme.border} ${dimensions.rim} shadow-2xl flex flex-col items-center justify-center p-3 text-center backface-hidden`}
            style={{
              backfaceVisibility: 'hidden',
              filter: isUnlocked ? 'none' : 'grayscale(0.85) opacity(0.65)'
            }}
          >
            {/* Coin inner bevel ring */}
            <div className="absolute inset-1.5 rounded-full border border-[#FFFCF7]/55 pointer-events-none" />
            <div className="absolute inset-3 rounded-full border border-dashed border-[#FFFCF7]/45 pointer-events-none" />

            {/* Emblem Icon */}
            <span className={`${dimensions.icon} filter drop-shadow-md transform transition-transform motion-reduce:transition-none group-hover:scale-110`}>
              {frontIcon}
            </span>

            {/* Title */}
            <span className={`mt-1 font-black ${dimensions.title} ${theme.text} tracking-tight leading-tight line-clamp-1`}>
              {frontTitle}
            </span>

            {frontSubtitle ? (
              <span className="text-xs text-[var(--qy-ochre-ink)] font-bold mt-0.5 line-clamp-1">
                {frontSubtitle}
              </span>
            ) : null}
          </div>

          {/* BACK FACE */}
          <div
            className={`absolute inset-0 rounded-full ${theme.backBg} ${theme.border} ${dimensions.rim} shadow-2xl flex flex-col items-center justify-center p-4 text-center backface-hidden`}
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)'
            }}
          >
            <div className="absolute inset-1.5 rounded-full border border-[var(--qy-pebble-border)]/60 pointer-events-none" />
            <span className="text-xs font-black text-[var(--qy-ink-muted)] uppercase tracking-widest mb-1">
              印记含义
            </span>
            <p className="text-xs sm:text-sm text-[var(--qy-ink)] font-bold leading-snug line-clamp-3 px-1">
              {backDescription}
            </p>
            {backAffirmation ? (
              <p className="text-xs text-[var(--qy-ink-muted)] mt-2 font-medium italic line-clamp-2 px-2">
                “{backAffirmation}”
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Control hints under token */}
      {interactiveInspect ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold text-[var(--qy-ink-muted)]">
          <button
            type="button"
            onClick={handleFlip}
            className="min-w-[56px] min-h-[56px] px-3 rounded-xl inline-flex items-center justify-center bg-[#FAF7F0] hover:bg-[#F6F3EC] border border-[var(--qy-pebble-border)] text-[var(--qy-ink)] transition-colors motion-reduce:transition-none cursor-pointer"
          >
            点击翻转 🔄
          </button>
          <span>· 拖拽3D视角</span>
          {tilt.x !== 0 || tilt.y !== 0 ? (
            <button
              type="button"
              onClick={handleResetRotation}
              className="min-w-[56px] min-h-[56px] px-3 rounded-xl inline-flex items-center justify-center bg-[var(--qy-ochre-bg)] hover:bg-[#EFE2C8] border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] transition-colors motion-reduce:transition-none cursor-pointer"
            >
              复位
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
