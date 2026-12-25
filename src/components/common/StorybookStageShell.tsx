import React, { useState, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { useOptionalApp } from '../../context/AppContext';
import { ANIMAL_COMPANIONS, AnimalCompanionId } from '../../domain/personalization';
import { COMPANION_AURA_CLASS_MAP } from '../../domain/companions/CompanionIdentity';
import { COMPANION_TO_VOICE_PROFILE, VOICE_PROFILES } from '../../utils/speech';
import { CompanionAvatarSvg, CompanionCharacterSvg } from '../ChildIsland/CompanionIcons';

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

  return (
    <div
      data-testid="companion-stage-presence"
      data-companion-id={companionId}
      data-scene-key={sceneKey}
      data-mood={mood}
      className={`qy-paper-fiber flex flex-wrap items-center gap-3 rounded-2xl border border-[#C6A982]/65 bg-[#FAF7F0] px-3.5 py-2.5 text-[#3D2C1E] shadow-[0_6px_16px_-8px_rgba(61,44,30,0.16),inset_0_1px_0_rgba(255,255,255,0.82)] ${auraClass} ${className}`}
    >
      <div
        className={`shrink-0 flex items-center justify-center rounded-full ${
          isSpeaking ? 'qy-companion-speaking-halo' : ''
        }`}
      >
        {compact ? (
          <CompanionAvatarSvg companionId={companionId} size="md" className="w-12 h-12" />
        ) : (
          <CompanionCharacterSvg companionId={companionId} pose={pose} className="w-16 h-16" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-extrabold text-[#3D2C1E]">{companion.name}</span>
          <span className="inline-flex items-center rounded-full border border-[#C6A982]/60 bg-[#F5EFE4] px-2 py-0.5 text-xs font-bold text-[#6E563B]">
            {voiceProfile.name}
          </span>
        </div>
        <p className="text-xs sm:text-sm leading-relaxed text-[#524333]">{displayBubble}</p>
      </div>

      {onReplaySpeech && (
        <button
          type="button"
          onClick={onReplaySpeech}
          aria-label={replayAriaLabel || `听${companion.name}说一遍`}
          className="qy-pressable min-w-[56px] min-h-[56px] shrink-0 inline-flex items-center justify-center rounded-2xl border border-[#C6A982]/70 bg-[#F5EFE4] hover:bg-[#EDE3D2] text-[#3D2C1E] cursor-pointer transition-colors px-3 shadow-[var(--qy-shadow-lift-1)] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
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
}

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
}) => {
  const reducedMotion = useReducedMotionFlag();

  return (
    <section
      data-testid={testId}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className={`qy-book-surface qy-paper-fiber relative overflow-hidden rounded-[26px] border-2 border-[#C6A982]/75 bg-[#FAF7F0] text-[#3D2C1E] shadow-[0_12px_28px_-12px_rgba(61,44,30,0.22)] ${className}`}
    >
      {backdropUrl && (
        <img
          src={backdropUrl}
          alt={backdropAlt}
          aria-hidden={backdropAlt ? undefined : true}
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 select-none"
        />
      )}
      <div
        aria-hidden="true"
        className="qy-stage-vignette pointer-events-none absolute inset-0 rounded-[inherit]"
      />

      <div className="relative z-10 flex flex-col gap-3 p-3 sm:p-4">
        {topBar && <div className="relative z-20">{topBar}</div>}
        <div className="relative z-10 min-w-0">{children}</div>
        {companion && <div className="relative z-20">{companion}</div>}
        {bottomCaption && <div className="relative z-20">{bottomCaption}</div>}
      </div>
    </section>
  );
};
