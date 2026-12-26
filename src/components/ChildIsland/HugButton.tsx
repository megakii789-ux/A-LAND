import React, { useState } from 'react';
import { Heart, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import { useReducedMotionFlag } from '../common/StorybookStageShell';

export const HugButton: React.FC = () => {
  const { requestHug, personalization } = useApp();
  const [showLocalPrompt, setShowLocalPrompt] = useState(false);
  const reducedMotion = useReducedMotionFlag();

  const handleHugClick = () => {
    const activeCompanionId =
      personalization?.companionId ??
      speechNarrator.getCommittedCompanionId?.() ??
      'guoguo_squirrel';
    sounds.playWarmHug?.();
    requestHug('当前照顾者');
    setShowLocalPrompt(true);
    speechNarrator.speak(
      '这里不会向手机发送远程消息。请直接走到身边你信任的大人那里，或者把求助卡拿给身边的大人看。',
      undefined,
      undefined,
      {
        speakerId: activeCompanionId,
        sceneId: 'hug_help_entry',
      }
    );
    setTimeout(() => {
      setShowLocalPrompt(false);
    }, 3800);
  };

  return (
    <div
      className="relative inline-block"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      <button
        type="button"
        onClick={handleHugClick}
        className={`qy-3d-clay-pill group relative flex items-center gap-2.5 sm:gap-3 px-4 py-2.5 sm:px-6 sm:py-4 rounded-2xl sm:rounded-3xl font-bold text-base sm:text-lg cursor-pointer min-h-[56px] sm:min-h-[64px] min-w-[56px] border-2 focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none ${
          showLocalPrompt
            ? 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)] ring-4 ring-[var(--qy-moss-border)]/45'
            : 'bg-linear-to-r from-[var(--qy-hibiscus-bg)] to-[var(--qy-ochre-bg)] hover:from-[var(--qy-ochre-bg)] hover:to-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border-[var(--qy-hibiscus-border)] ring-4 ring-[var(--qy-hibiscus-border)]/35'
        }`}
        aria-label="找身边的大人抱抱：这里不会发送远程通知，请直接找身边信任的大人"
      >
        <div
          className={`qy-3d-standee w-10 h-10 rounded-2xl flex items-center justify-center transition-transform duration-300 motion-reduce:transition-none ${
            showLocalPrompt
              ? 'bg-[var(--qy-paper-cream-0)]/85'
              : 'bg-[var(--qy-paper-cream-0)]/75'
          }`}
        >
          {showLocalPrompt ? (
            <Users className="w-6 h-6 text-[var(--qy-moss-ink)]" />
          ) : (
            <Heart className="w-6 h-6 fill-[var(--qy-hibiscus-ink)] text-[var(--qy-hibiscus-ink)]" />
          )}
        </div>
        <div className="text-left">
          <div className="text-base sm:text-lg font-extrabold leading-tight flex items-center gap-1.5">
            <span>{showLocalPrompt ? '请直接找身边的大人' : '找身边大人抱抱'}</span>
          </div>
          <div className="text-xs font-medium opacity-90">
            {showLocalPrompt
              ? '本机不发远程通知 · 已打开当面求助卡'
              : '点一下，打开给身边大人看的求助卡'}
          </div>
        </div>
      </button>
    </div>
  );
};
