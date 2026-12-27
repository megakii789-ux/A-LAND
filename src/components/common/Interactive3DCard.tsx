import React, { useRef, useState, useEffect } from 'react';
import { useReducedMotionFlag } from './StorybookStageShell';
import {
  ensureGlobalScrollListeners,
  hasTouchExceededTapThreshold,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../utils/scrollInteractionGuard';

export interface Interactive3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number; // max tilt angle in degrees, default 8
  perspective?: number; // perspective in px, default 900
  glareOpacity?: number; // max glare reflection opacity, default 0.2
  disabled?: boolean;
  role?: string;
  tabIndex?: number;
  onClick?: (e: React.MouseEvent) => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  'aria-label'?: string;
  'data-testid'?: string;
  style?: React.CSSProperties;
}

/**
 * Reusable 60fps Hardware-Accelerated 3D Interactive Perspective Card
 * - Uses CSS 3D transforms (`rotateX`, `rotateY`, `translateZ`)
 * - Smooth pointer-following & touch-press tilt with physical damping
 * - Dynamic warm mineral specular light sheen that moves with the tilt angle
 * - Child-friendly tactile feel (like physical wooden/clay tiles)
 * - Strictly respects OS prefers-reduced-motion AND app.reducedMotion
 */
export const Interactive3DCard: React.FC<Interactive3DCardProps> = ({
  children,
  className = '',
  maxTilt = 8,
  perspective = 900,
  glareOpacity = 0.2,
  disabled = false,
  role,
  tabIndex,
  onClick,
  onKeyDown,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
  style,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const downOriginRef = useRef<{ x: number; y: number } | null>(null);
  const downRectRef = useRef<{ top: number; left: number } | null>(null);
  const isPressedRef = useRef<boolean>(false);
  const touchDragCanceledRef = useRef<boolean>(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const reducedMotion = useReducedMotionFlag();

  const resetPointerState = () => {
    downOriginRef.current = null;
    downRectRef.current = null;
    isPressedRef.current = false;
    touchDragCanceledRef.current = false;
    setIsHovered(false);
    setIsPressed(false);
    setTilt({ x: 0, y: 0 });
    setGlare((prev) => (prev.opacity !== 0 ? { ...prev, opacity: 0 } : prev));
  };

  useEffect(() => {
    if (reducedMotion || disabled) {
      resetPointerState();
    }
  }, [reducedMotion, disabled]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset((fromExplicitOrWheel) => {
      if (!fromExplicitOrWheel && isPressedRef.current && downRectRef.current && cardRef.current) {
        const curRect = cardRef.current.getBoundingClientRect();
        if (
          curRect &&
          Math.abs(curRect.top - downRectRef.current.top) < 1 &&
          Math.abs(curRect.left - downRectRef.current.left) < 1
        ) {
          return;
        }
      }
      resetPointerState();
    });
  }, []);

  const updatePointerTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || reducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const normalizedX = Math.max(-1, Math.min(1, (x / rect.width) * 2 - 1));
    const normalizedY = Math.max(-1, Math.min(1, (y / rect.height) * 2 - 1));

    // Invert Y for correct intuitive tilt: cursor at top tilts card back (negative rotateX)
    const tiltX = Number((-normalizedY * maxTilt).toFixed(3)) || 0;
    const tiltY = Number((normalizedX * maxTilt).toFixed(3)) || 0;

    setTilt({ x: tiltX, y: tiltY });
    setGlare({
      x: Math.max(0, Math.min(100, (x / rect.width) * 100)),
      y: Math.max(0, Math.min(100, (y / rect.height) * 100)),
      opacity: glareOpacity,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || reducedMotion || isScrollActivityLocked()) {
      resetPointerState();
      return;
    }
    if (isTouchPointerEvent(e)) {
      if (touchDragCanceledRef.current) {
        return;
      }
      if (hasTouchExceededTapThreshold(downOriginRef.current, e.clientX, e.clientY)) {
        touchDragCanceledRef.current = true;
        isPressedRef.current = false;
        downRectRef.current = null;
        setIsHovered(false);
        setIsPressed(false);
        setTilt({ x: 0, y: 0 });
        setGlare((prev) => (prev.opacity !== 0 ? { ...prev, opacity: 0 } : prev));
      }
      return;
    }
    touchDragCanceledRef.current = false;
    if (!isPressed) {
      setIsHovered(true);
    }
    updatePointerTilt(e);
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || reducedMotion || isScrollActivityLocked() || isTouchPointerEvent(e)) return;
    setIsHovered(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    downOriginRef.current = { x: e.clientX, y: e.clientY };
    touchDragCanceledRef.current = false;
    if (disabled || reducedMotion) {
      resetPointerState();
      return;
    }
    const rect = cardRef.current ? cardRef.current.getBoundingClientRect() : null;
    downRectRef.current = rect ? { top: rect.top, left: rect.left } : null;
    isPressedRef.current = true;
    setIsPressed(true);
    if (!isTouchPointerEvent(e)) {
      setIsHovered(true);
    } else {
      setIsHovered(false);
    }
    updatePointerTilt(e);
  };

  const scaleTransform = isPressed
    ? 'scale3d(0.975, 0.975, 1)'
    : isHovered
      ? 'scale3d(1.02, 1.02, 1.02)'
      : 'scale3d(1, 1, 1)';

  const rootStyle: React.CSSProperties | undefined =
    reducedMotion || disabled
      ? style
      : {
          ...style,
          transform: `perspective(${perspective}px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) ${scaleTransform}`,
          transition: isPressed
            ? 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)'
            : isHovered
              ? 'transform 0.1s cubic-bezier(0.2, 0, 0, 1)'
              : 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
          transformStyle: 'preserve-3d' as const,
        };

  return (
    <div
      ref={cardRef}
      data-testid={dataTestId}
      data-3d-card="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={resetPointerState}
      onPointerDown={handlePointerDown}
      onPointerUp={resetPointerState}
      onPointerCancel={resetPointerState}
      onClick={onClick}
      onKeyDown={onKeyDown}
      role={role}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      style={rootStyle}
      className={`relative overflow-hidden touch-pan-y ${reducedMotion || disabled ? '' : 'will-change-transform '}focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${className}`}
    >
      {/* 3D Content Container with preserve-3d */}
      <div
        style={reducedMotion || disabled ? undefined : { transformStyle: 'preserve-3d' }}
        className="w-full h-full"
      >
        {children}
      </div>

      {/* Dynamic Warm Mineral Specular Glare / Light Reflection Overlay */}
      {!reducedMotion && !disabled && (
        <div
          className="absolute inset-0 pointer-events-none rounded-[inherit] transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle 280px at ${glare.x}% ${glare.y}%, rgba(255, 246, 224, ${glare.opacity}), rgba(240, 213, 155, ${glare.opacity * 0.55}) 38%, transparent 72%)`,
            opacity: glare.opacity > 0 ? 1 : 0,
          }}
          aria-hidden="true"
        />
      )}
    </div>
  );
};
