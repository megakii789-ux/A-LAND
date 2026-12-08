import React, { useEffect, useRef, useState } from 'react';
import { ANIMAL_COMPANIONS, AnimalCompanionId } from '../domain/personalization';
import { speechNarrator, NarrationSession, COMPANION_TO_VOICE_PROFILE } from '../utils/speech';
import { sounds } from '../utils/sound';
import { useOptionalApp } from '../context/AppContext';
import {
  VisualCharacter,
  MotionState,
  companionPortraitUrl,
} from './AlandVisualAssets';
import { animateAlandSprite } from './motion/animations';

export interface CompanionActorV2Props {
  companionId: AnimalCompanionId;
  companionName?: string;
  roleBadge?: string;
  onSpeak?: () => void;
  onTriggerSpeak?: () => void;
  reducedMotion?: boolean;
  displayOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  overrideMotion?: MotionState | null;
  className?: string;
  testId?: string;
}

/**
 * CompanionActorV2 — 四伙伴绘本透明立绘角色组件（Wave 11 storybook-v3 全手绘水彩质感）
 * 契约：
 * 1. 严格使用既有业务 ID (`guoguo_squirrel` | `beibei_otter` | `tiantian_raccoon` | `qiqi_deer`) 与 `voiceProfile`；
 * 2. 朗读开始/暂停/继续/结束状态 100% 来自 `speechNarrator` 真实会话；
 * 3. 内部使用独立的语义化 `<button type="button" data-testid="v2-companion-speak-btn">`，支持 `stopPropagation()` 防止双响；
 * 4. 实时同步 `isMuted` 属性（`data-is-muted="false|true"`）。
 */
export const CompanionActorV2: React.FC<CompanionActorV2Props> = ({
  companionId,
  onSpeak,
  onTriggerSpeak,
  reducedMotion = false,
  displayOnly = false,
  size = 'md',
  overrideMotion = null,
  className = '',
  testId = 'v2-companion-speak-btn',
}) => {
  const app = useOptionalApp();
  const isMuted = app?.isMuted ?? sounds.getMasterMuted();
  const companion = ANIMAL_COMPANIONS[companionId] || ANIMAL_COMPANIONS.guoguo_squirrel;
  const voiceProfile = COMPANION_TO_VOICE_PROFILE[companion.id];
  const [session, setSession] = useState<NarrationSession>(() =>
    speechNarrator.getNarrationSession()
  );
  const [isSpeaking, setIsSpeaking] = useState<boolean>(() => speechNarrator.getSpeaking());
  const [isPaused, setIsPaused] = useState<boolean>(() => speechNarrator.getIsPaused());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = speechNarrator.subscribe(() => {
      setSession(speechNarrator.getNarrationSession());
      setIsSpeaking(speechNarrator.getSpeaking());
      setIsPaused(speechNarrator.getIsPaused());
    });
    return unsub;
  }, []);

  const isThisCompanionActivelyPlaying =
    !isMuted &&
    isSpeaking &&
    !isPaused &&
    session.companionId === companion.id &&
    session.playbackStatus === 'playing';

  const effectiveMotion: MotionState = reducedMotion
    ? 'idle'
    : overrideMotion
      ? overrideMotion
      : isThisCompanionActivelyPlaying
        ? session.sceneId === 'island_home_companion'
          ? 'greeting'
          : 'listening'
        : 'idle';

  useEffect(() => {
    if (reducedMotion || !containerRef.current) return;
    animateAlandSprite(containerRef.current, effectiveMotion);
  }, [effectiveMotion, reducedMotion, companion.id]);

  const sizeClasses =
    size === 'lg'
      ? 'w-28 h-28 sm:w-36 sm:h-36'
      : size === 'sm'
        ? 'w-14 h-14 sm:w-16 sm:h-16'
        : 'w-20 h-20 sm:w-24 sm:h-24';

  const resolvedSrc = companionPortraitUrl(companion.id);

  if (displayOnly) {
    return (
      <div
        ref={containerRef}
        data-testid={testId}
        data-companion-id={companion.id}
        data-voice-profile={voiceProfile}
        data-motion-state={effectiveMotion}
        data-playback-status={session.playbackStatus}
        aria-hidden="true"
        className={`pointer-events-none select-none inline-flex flex-col items-center ${className}`}
      >
        <div className="relative rounded-full p-1 bg-[#FAF5EA]/85 backdrop-blur-xs border border-[#C6A982]/45 shadow-[0_10px_22px_-8px_rgba(61,44,30,0.28)]">
          <VisualCharacter
            companion={companion.id}
            motion={effectiveMotion}
            reducedMotion={reducedMotion}
            className={`${sizeClasses} object-contain drop-shadow-[0_4px_10px_rgba(61,44,30,0.18)]`}
            alt=""
          />
        </div>
      </div>
    );
  }

  const handleSpeakClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onSpeak) {
      onSpeak();
    } else if (onTriggerSpeak) {
      onTriggerSpeak();
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="v2-companion-actor-container"
      data-companion-id={companion.id}
      data-voice-profile={voiceProfile}
      data-motion-state={effectiveMotion}
      data-playback-status={session.playbackStatus}
      data-image-src={resolvedSrc}
      className={`inline-flex flex-col items-center ${className}`}
    >
      <button
        type="button"
        data-testid="v2-companion-speak-btn"
        data-companion-id={companion.id}
        data-is-muted={String(isMuted)}
        data-playback-status={isMuted ? 'muted' : session.playbackStatus}
        onClick={handleSpeakClick}
        className="relative min-w-[56px] min-h-[56px] p-1.5 rounded-3xl bg-linear-to-b from-[#FCF9F2] to-[#F3ECDC] border border-[#C6A982]/50 shadow-[0_8px_20px_-6px_rgba(61,44,30,0.18)] hover:brightness-102 active:scale-96 motion-reduce:active:scale-100 transition-transform cursor-pointer focus-visible:ring-4 focus-visible:ring-[#2E6F8E]/40 focus-visible:outline-none flex items-center justify-center"
        aria-label={`${companion.name}（${companion.animal}）：点击朗读问候语`}
        title={`点击听${companion.name}说话（声线：${voiceProfile}）`}
      >
        <VisualCharacter
          companion={companion.id}
          motion={effectiveMotion}
          reducedMotion={reducedMotion}
          className={`${sizeClasses} object-contain drop-shadow-[0_4px_8px_rgba(61,44,30,0.14)]`}
          alt={`${companion.name}绘本立绘`}
        />
        <span
          data-testid="v2-companion-state-pill"
          className={`absolute -bottom-2 px-2.5 py-0.5 rounded-full text-xs font-bold border shadow-2xs whitespace-nowrap ${
            isThisCompanionActivelyPlaying
              ? 'bg-[#D99B38] text-[#2F2115] border-[#B4692A]/50'
              : isPaused && session.companionId === companion.id
                ? 'bg-[#E5F0F5] text-[#244E63] border-[#2E6F8E]/40'
                : 'bg-[#FAF6EE]/95 text-[#3D2C1E] border-[#C6A982]/45'
          }`}
        >
          {isThisCompanionActivelyPlaying
            ? '朗读中'
            : isPaused && session.companionId === companion.id
              ? '已暂停'
              : companion.name}
        </span>
      </button>
    </div>
  );
};
