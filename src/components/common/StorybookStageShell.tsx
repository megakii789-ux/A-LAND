import React, { useState, useRef, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { useOptionalApp } from '../../context/AppContext';
import { ANIMAL_COMPANIONS, AnimalCompanionId } from '../../domain/personalization';
import { COMPANION_AURA_CLASS_MAP } from '../../domain/companions/CompanionIdentity';
import { COMPANION_TO_VOICE_PROFILE, VOICE_PROFILES } from '../../utils/speech';
import { CompanionAvatarSvg, CompanionCharacterSvg } from '../ChildIsland/CompanionIcons';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  isWheelActivityLocked,
  subscribeScrollReset,
} from '../../utils/scrollInteractionGuard';

/** Reads reduced motion preference from AppContext and OS media query without forbidden hooks. */
export function useReducedMotionFlag(): boolean {
  const app = useOptionalApp();
  const [prefersReduced, setPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    let mql: MediaQueryList | null = null;
    try {
      mql = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReduced(mql.matches);
    } catch {
      return;
    }
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReduced(event.matches);
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql?.removeEventListener('change', handleChange);
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(handleChange);
      return () => mql?.removeListener(handleChange);
    }
  }, []);

  return Boolean(app?.reducedMotion || prefersReduced);
}

export type CompanionStageMood = 'idle' | 'listening' | 'thinking' | 'comforting' | 'cheering';

const MOOD_TO_POSE_MAP: Record<
  CompanionStageMood,
  'standing' | 'listening' | 'thinking' | 'comforting' | 'cheering'
> = {
  idle: 'standing',
  listening: 'listening',
  thinking: 'thinking',
  comforting: 'comforting',
  cheering: 'cheering',
};

const COMPACT_COMPANION_DEFAULT_LINE: Record<AnimalCompanionId, string> = {
  guoguo_squirrel: '我就在你身边，想先看看哪里就点哪里。',
  beibei_otter: '慢慢来，不用急，我陪着你一起看。',
  tiantian_raccoon: '不管你想怎么试，我都在这里认真听。',
  qiqi_deer: '按照你心里舒服的节奏来就可以。',
};

export interface CompanionStagePresenceProps {
  sceneKey?: string;
  mood?: CompanionStageMood;
  bubbleText?: string;
  onReplaySpeech?: () => void;
  replayAriaLabel?: string;
  compact?: boolean;
  isSpeaking?: boolean;
  className?: string;
}

/** Displays the active companion avatar/portrait, persona pill, calm paper bubble, and optional 56px+ replay button. */
export const CompanionStagePresence: React.FC<CompanionStagePresenceProps> = ({
  sceneKey,
  mood = 'idle',
  bubbleText,
  onReplaySpeech,
  replayAriaLabel,
  compact = false,
  isSpeaking = false,
  className = '',
}) => {
  const app = useOptionalApp();
  const companionId: AnimalCompanionId = app?.personalization?.companionId ?? 'guoguo_squirrel';
  const companion = ANIMAL_COMPANIONS[companionId] ?? ANIMAL_COMPANIONS.guoguo_squirrel;
  const profileId = COMPANION_TO_VOICE_PROFILE[companionId] ?? 'playful-buddy';
  const voiceProfile = VOICE_PROFILES[profileId] ?? VOICE_PROFILES['playful-buddy'];
  const pose = MOOD_TO_POSE_MAP[mood];
  const auraClass = COMPANION_AURA_CLASS_MAP[companionId] ?? '';
  const displayBubble = bubbleText?.trim() || COMPACT_COMPANION_DEFAULT_LINE[companionId];
  const reducedMotion = useReducedMotionFlag();

  return (
    <div
      data-testid="companion-stage-presence"
      data-companion-id={companionId}
      data-scene-key={sceneKey}
      data-mood={mood}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className={`qy-paper-fiber flex flex-nowrap items-center gap-2.5 sm:gap-3 rounded-2xl border border-[#C6A982]/65 bg-[#FAF7F0] px-3 py-2 sm:px-3.5 sm:py-2.5 text-[#3D2C1E] shadow-[0_6px_16px_-8px_rgba(61,44,30,0.16),inset_0_1px_0_rgba(255,255,255,0.82)] ${auraClass} ${className}`}
    >
      <div
        className={`qy-3d-standee shrink-0 flex items-center justify-center rounded-full ${
          isSpeaking ? 'qy-companion-speaking-halo' : ''
        }`}
      >
        {compact ? (
          <CompanionAvatarSvg companionId={companionId} size="md" className="w-11 h-11 sm:w-12 sm:h-12" />
        ) : (
          <CompanionCharacterSvg companionId={companionId} pose={pose} className="w-11 h-11 sm:w-16 sm:h-16" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs sm:text-sm font-extrabold text-[#3D2C1E]">{companion.name}</span>
          <span className="inline-flex items-center rounded-full border border-[#C6A982]/60 bg-[#F5EFE4] px-2 py-0.5 text-xs font-bold text-[#6E563B]">
            {voiceProfile.name}
          </span>
        </div>
        <p className="text-xs sm:text-sm leading-snug sm:leading-relaxed text-[#524333]">{displayBubble}</p>
      </div>

      {onReplaySpeech && (
        <button
          type="button"
          onClick={onReplaySpeech}
          aria-label={replayAriaLabel || `听${companion.name}说一遍`}
          className="qy-pressable w-14 h-14 min-w-[56px] min-h-[56px] shrink-0 inline-flex items-center justify-center rounded-2xl border border-[#C6A982]/70 bg-[#F5EFE4] hover:bg-[#EDE3D2] text-[#3D2C1E] cursor-pointer transition-colors shadow-[var(--qy-shadow-lift-1)] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export interface StorybookStageShellProps {
  backdropUrl?: string;
  backdropAlt?: string;
  testId?: string;
  topBar?: React.ReactNode;
  bottomCaption?: React.ReactNode;
  companion?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  enable3dParallax?: boolean;
  maxTilt?: number;
  dioramaDepth?: 'gentle' | 'deep';
  showSpecular?: boolean;
}

const INTERACTIVE_TILT_EXCLUSION_SELECTOR = 'svg, button, input, a, [data-no-stage-tilt="true"]';

/** 4-layer mineral paper storybook container keeping HTML headers/captions cleanly separated from scene art. */
export const StorybookStageShell: React.FC<StorybookStageShellProps> = ({
  backdropUrl,
  backdropAlt = '',
  testId,
  topBar,
  bottomCaption,
  companion,
  children,
  className = '',
  enable3dParallax = true,
  maxTilt = 4.5,
  dioramaDepth = 'gentle',
  showSpecular = true,
}) => {
  const reducedMotion = useReducedMotionFlag();
  const stageRef = useRef<HTMLElement | null>(null);
  const tiltRectRef = useRef<{ top: number; left: number } | null>(null);
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [specular, setSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });

  const resetStageTilt = () => {
    tiltRectRef.current = null;
    setTilt({ x: 0, y: 0 });
    setSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  useEffect(() => {
    if (reducedMotion || !enable3dParallax) {
      resetStageTilt();
    }
  }, [reducedMotion, enable3dParallax]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset((fromExplicitOrWheel) => {
      if (!fromExplicitOrWheel && tiltRectRef.current && stageRef.current) {
        const curRect = stageRef.current.getBoundingClientRect();
        if (
          curRect &&
          Math.abs(curRect.top - tiltRectRef.current.top) < 1 &&
          Math.abs(curRect.left - tiltRectRef.current.left) < 1
        ) {
          return;
        }
      }
      resetStageTilt();
    });
  }, []);

  const updateStageTiltFromPointer = (e: React.PointerEvent<HTMLElement>) => {
    const blockByScrollLock =
      (e.type === 'pointerdown' && isScrollActivityLocked()) || isWheelActivityLocked();
    if (reducedMotion || !enable3dParallax || !stageRef.current || blockByScrollLock || isTouchPointerEvent(e)) {
      if (blockByScrollLock || isTouchPointerEvent(e)) {
        resetStageTilt();
      }
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (targetEl && typeof targetEl.closest === 'function' && targetEl.closest(INTERACTIVE_TILT_EXCLUSION_SELECTOR)) {
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return;
    }
    tiltRectRef.current = { top: rect.top, left: rect.left };
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    const clampedMaxTilt = Math.max(0, Math.min(7, Number.isFinite(maxTilt) ? maxTilt : 4.5));

    setTilt({
      x: Number((-ny * clampedMaxTilt).toFixed(3)) || 0,
      y: Number((nx * clampedMaxTilt).toFixed(3)) || 0,
    });
    setSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  const planeTransformStyle: React.CSSProperties | undefined =
    reducedMotion || !enable3dParallax
      ? undefined
      : {
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        };

  return (
    <section
      ref={stageRef}
      data-testid={testId}
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-diorama-depth={dioramaDepth}
      onPointerDown={updateStageTiltFromPointer}
      onPointerMove={updateStageTiltFromPointer}
      onPointerUp={resetStageTilt}
      onPointerCancel={resetStageTilt}
      onPointerLeave={resetStageTilt}
      className={`qy-book-surface qy-paper-fiber qy-3d-diorama-stage touch-pan-y relative overflow-hidden rounded-[26px] border-2 border-[#C6A982]/75 bg-[#FAF7F0] text-[#3D2C1E] shadow-[0_12px_28px_-12px_rgba(61,44,30,0.22)] ${className}`}
    >
      <div className="qy-3d-diorama-plane relative w-full" style={planeTransformStyle}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          {backdropUrl && (
            <img
              src={backdropUrl}
              alt={backdropAlt}
              aria-hidden={backdropAlt ? undefined : true}
              draggable={false}
              className="qy-3d-backdrop pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 select-none"
            />
          )}
          <div
            aria-hidden="true"
            className="qy-stage-vignette pointer-events-none absolute inset-0 rounded-[inherit]"
          />
          {showSpecular && (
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
          )}
        </div>

        <div className="relative z-10 flex flex-col gap-3 p-3 sm:p-4" style={{ transformStyle: 'preserve-3d' }}>
          {topBar && <div className="qy-3d-foreground relative z-20">{topBar}</div>}
          <div className="qy-3d-midground relative z-10 min-w-0">{children}</div>
          {companion && <div className="qy-3d-foreground relative z-20">{companion}</div>}
          {bottomCaption && <div className="qy-3d-foreground relative z-20">{bottomCaption}</div>}
        </div>
      </div>
    </section>
  );
};
