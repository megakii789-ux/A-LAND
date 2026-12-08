import React, { useState, useEffect, useRef } from 'react';
import { sounds } from '../../utils/sound';

export interface Organic3DBreathingSphereProps {
  phase: 'inhale' | 'hold' | 'exhale' | 'rest';
  theme: 'grass' | 'bear' | 'balloon';
  isPaused?: boolean;
}

/**
 * 3D Organic Tactile Breathing Sphere (3D 呼吸触感晶球)
 * - Multi-layered 3D concentric breathing ripples with perspective depth
 * - Interactive tactile elasticity on child tap/touch
 * - Child-friendly, non-judgmental, calming visual physics
 * - Strictly respects prefers-reduced-motion
 */
export const Organic3DBreathingSphere: React.FC<Organic3DBreathingSphereProps> = ({
  phase,
  theme,
  isPaused = false
}) => {
  const [tapRipple, setTapRipple] = useState(false);
  const [rippleCount, setRippleCount] = useState(0);
  const [touchAngle, setTouchAngle] = useState({ x: 0, y: 0 });

  const getThemeEmoji = () => {
    switch (theme) {
      case 'grass':
        return phase === 'inhale' ? '🌿' : phase === 'exhale' ? '🍃' : '🌱';
      case 'bear':
        return phase === 'inhale' ? '🐻' : phase === 'exhale' ? '😴' : '🧸';
      case 'balloon':
        return phase === 'inhale' ? '🎈' : phase === 'exhale' ? '💨' : '✨';
    }
  };

  const getPhaseText = () => {
    switch (phase) {
      case 'inhale':
        return '深深吸气... 肚子鼓起来';
      case 'hold':
        return '轻轻停一停... 感觉好安静';
      case 'exhale':
        return '缓缓呼气... 把烦恼吹出去';
      case 'rest':
        return '轻松休息... 身体松松的';
    }
  };

  const handleSphereTap = (e: React.PointerEvent<HTMLDivElement>) => {
    sounds.playBell();
    sounds.playKalimbaBloom();
    setTapRipple(true);
    setRippleCount((prev) => prev + 1);

    const rect = e.currentTarget?.getBoundingClientRect?.();
    if (rect && rect.width > 0 && rect.height > 0) {
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      setTouchAngle({ x: -y * 15, y: x * 15 });
    }

    setTimeout(() => {
      setTapRipple(false);
      setTouchAngle({ x: 0, y: 0 });
    }, 600);
  };

  // Determine scale and color gradient by phase
  const getScaleClass = () => {
    if (isPaused) return 'scale-100';
    switch (phase) {
      case 'inhale':
        return 'scale-115 sm:scale-125';
      case 'hold':
        return 'scale-115 sm:scale-125';
      case 'exhale':
        return 'scale-85 sm:scale-90';
      case 'rest':
        return 'scale-90 sm:scale-95';
    }
  };

  const getColors = () => {
    switch (theme) {
      case 'grass':
        return {
          coreGradient: 'from-[#EBF2EA] via-[#F7FAF6] to-[#F8F0DF]',
          border: 'border-[#8EB296]',
          glow: 'bg-[#8EB296]/30',
          textColor: 'text-[#254A33]'
        };
      case 'bear':
        return {
          coreGradient: 'from-[#F8F0DF] via-[#FAF7F0] to-[#F3EEE3]',
          border: 'border-[#CFA66B]',
          glow: 'bg-[#CFA66B]/30',
          textColor: 'text-[#5A3F1B]'
        };
      case 'balloon':
        return {
          coreGradient: 'from-[#EAF1F5] via-[#ECEFF6] to-[#F6ECE8]',
          border: 'border-[#8AAEC3]',
          glow: 'bg-[#8AAEC3]/30',
          textColor: 'text-[#234358]'
        };
    }
  };

  const colors = getColors();

  return (
    <div
      data-testid="calm-breathing-sphere-touch"
      className="relative w-64 h-64 sm:w-72 sm:h-72 min-w-[56px] min-h-[56px] mx-auto flex items-center justify-center select-none perspective-[1000px] cursor-pointer"
      onPointerDown={handleSphereTap}
      role="button"
      tabIndex={0}
      aria-label={`呼吸引导球：当前${getPhaseText()}，点击可触摸互动`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          sounds.playBell();
          sounds.playKalimbaBloom();
          setTapRipple(true);
          setRippleCount((prev) => prev + 1);
          setTimeout(() => setTapRipple(false), 600);
        }
      }}
    >
      {rippleCount > 0 ? (
        <div
          key={`ripple-${rippleCount}`}
          className="pointer-events-none absolute inset-2 rounded-full border-2 border-[#3A6D8C]/45 qy-water-ripple-ring"
        />
      ) : null}
      {tapRipple ? (
        <div
          className="pointer-events-none absolute inset-7 rounded-full border border-[#CFA66B]/60 qy-water-ripple-ring"
        />
      ) : null}
      {/* Outer 3D Halo Ripple Layer 1 */}
      <div
        className={`absolute inset-0 rounded-full transition-all duration-[3800ms] ease-in-out motion-reduce:transition-none pointer-events-none blur-md ${colors.glow} ${getScaleClass()}`}
        style={{
          transform: `translateZ(-40px) scale(${tapRipple ? 1.3 : 1.15})`
        }}
      />

      {/* Intermediate 3D Wave Ring Layer 2 */}
      <div
        className={`absolute w-56 h-56 sm:w-60 sm:h-60 rounded-full border-2 border-dashed border-[#FAF7F0]/75 pointer-events-none transition-all duration-[3800ms] ease-in-out motion-reduce:transition-none ${getScaleClass()}`}
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${touchAngle.x * 0.5}deg) rotateY(${touchAngle.y * 0.5}deg) translateZ(-15px)`
        }}
      />

      {/* Main 3D Tactile Interactive Core Sphere */}
      <div
        className={`relative w-44 h-44 sm:w-50 sm:h-50 rounded-full bg-gradient-to-tr ${colors.coreGradient} border-4 ${colors.border} shadow-2xl flex flex-col items-center justify-center p-4 text-center transition-all duration-[3800ms] ease-in-out motion-reduce:transition-none ${getScaleClass()} ${tapRipple ? 'brightness-110' : ''}`}
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${touchAngle.x}deg) rotateY(${touchAngle.y}deg) translateZ(25px)`,
          transitionProperty: tapRipple ? 'transform, filter' : 'transform, all',
          transitionDuration: tapRipple ? '0.2s' : '3800ms'
        }}
      >
        {/* Soft Inner Highlight */}
        <div className="absolute top-3 left-5 w-14 h-8 bg-[#FFFCF7]/65 rounded-full blur-[2px] pointer-events-none" />

        {/* Central Theme Visual (storybook-v3 sleeping bear or watercolor symbol) */}
        {theme === 'bear' ? (
          <img
            src="/visual-v2/storybook-v3/cast/calm_sleeping_bear.webp"
            alt="安静呼吸的小熊"
            style={{ transform: 'translateZ(30px)' }}
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-[0_4px_10px_rgba(61,44,30,0.18)] transition-transform duration-300 motion-reduce:transition-none"
          />
        ) : (
          <span
            style={{ transform: 'translateZ(30px)' }}
            className="text-4xl sm:text-5xl filter drop-shadow-md transition-transform duration-300 motion-reduce:transition-none"
          >
            {getThemeEmoji()}
          </span>
        )}

        {/* Phase Guidance Label */}
        <span
          style={{ transform: 'translateZ(20px)' }}
          className={`text-sm sm:text-base font-black ${colors.textColor} tracking-tight mt-1 leading-tight`}
        >
          {phase === 'inhale'
            ? '慢慢吸气...'
            : phase === 'hold'
            ? '轻轻停一停'
            : phase === 'exhale'
            ? '缓缓呼气...'
            : '轻松休息'}
        </span>

        <span
          style={{ transform: 'translateZ(15px)' }}
          className="text-xs font-bold text-[var(--qy-ink-muted)] mt-0.5"
        >
          肚子像软软的小气球
        </span>
      </div>

      {/* Touch Interaction Hint */}
      <div className="absolute -bottom-2 text-xs font-bold text-[var(--qy-moss-ink)] bg-[#FAF7F0]/90 px-3 py-0.5 rounded-full border border-[var(--qy-moss-border)] shadow-2xs pointer-events-none">
        触摸晶球可感受温和涟漪 🌿
      </div>
    </div>
  );
};
