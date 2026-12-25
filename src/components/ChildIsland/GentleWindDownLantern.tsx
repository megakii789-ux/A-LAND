import React, { useState, useRef, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ANIMAL_COMPANIONS } from '../../domain/personalization/constants';
import {
  CAREGIVER_WIPE_EVENT,
  WIND_DOWN_CHANGE_EVENT,
  WIND_DOWN_SNOOZE_MS,
  WIND_DOWN_SPEECH_LINE,
  getWindDownDurationMs,
  readWindDownSetting,
} from '../../domain/caregiver/gentleWindDown';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import { CompanionAvatarSvg } from './CompanionIcons';

interface Props {
  onOpenCalm: () => void;
}

export const GentleWindDownLantern: React.FC<Props> = ({ onOpenCalm }) => {
  const { personalization, isMuted } = useApp();
  const companion = ANIMAL_COMPANIONS[personalization?.companionId ?? 'guoguo_squirrel'] || ANIMAL_COMPANIONS.guoguo_squirrel;
  const [isLanternLit, setIsLanternLit] = useState(false);
  const mutedRef = useRef(isMuted);
  const actionsRef = useRef<{ rest: () => void; snooze: () => void } | null>(null);
  const speechSessionRef = useRef<number | null>(null);

  // A mute or companion change must not restart the active-time clock.
  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined' ||
        typeof window.addEventListener !== 'function' || typeof document.addEventListener !== 'function') return;

    let setting = readWindDownSetting();
    let duration = getWindDownDurationMs(setting);
    let deadline = duration;
    let elapsed = 0;
    let startedAt: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lit = false;

    function stopLanternSpeech() {
      const ownedSession = speechSessionRef.current;
      if (ownedSession === null) return;
      speechSessionRef.current = null;
      const currentSession = speechNarrator.getPlaybackSessionId();
      // The first manifest load may restart this very line in a new session.
      // Never interrupt a newer, unrelated landmark's narration during cleanup.
      if (currentSession === ownedSession ||
          speechNarrator.getNarrationSession().text === WIND_DOWN_SPEECH_LINE) {
        speechNarrator.stopSession(currentSession);
      }
    }

    function pause() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (startedAt !== null) {
        elapsed += Math.max(0, Date.now() - startedAt);
        startedAt = null;
      }
    }

    function extinguish() {
      lit = false;
      setIsLanternLit(false);
      stopLanternSpeech();
    }

    function schedule() {
      if (document.hidden || deadline === null || lit || timer !== null) return;
      const remaining = deadline - elapsed;
      if (remaining <= 0) {
        lit = true;
        setIsLanternLit(true);
        if (!mutedRef.current) sounds.playLanternGlow();
        return;
      }
      startedAt = Date.now();
      timer = setTimeout(() => {
        pause();
        schedule();
      }, remaining);
    }

    function onVisibilityChange() {
      pause();
      if (document.hidden) stopLanternSpeech();
      else schedule();
    }

    function onConfigChange() {
      const next = readWindDownSetting();
      if (next === setting) return;
      pause();
      setting = next;
      duration = getWindDownDurationMs(setting);
      deadline = duration;
      if (duration === null) {
        elapsed = 0;
        extinguish();
      } else {
        if (lit && elapsed < duration) extinguish();
        schedule();
      }
    }

    function onWipe() {
      pause();
      setting = readWindDownSetting();
      duration = getWindDownDurationMs(setting);
      deadline = duration;
      elapsed = 0;
      extinguish();
      schedule();
    }

    actionsRef.current = {
      rest: () => {
        pause();
        extinguish();
        elapsed = 0;
        deadline = duration;
        schedule();
      },
      snooze: () => {
        pause();
        extinguish();
        deadline = duration === null ? null : elapsed + WIND_DOWN_SNOOZE_MS;
        schedule();
      },
    };

    window.addEventListener(WIND_DOWN_CHANGE_EVENT, onConfigChange);
    window.addEventListener(CAREGIVER_WIPE_EVENT, onWipe);
    document.addEventListener('visibilitychange', onVisibilityChange);
    schedule();
    return () => {
      pause();
      stopLanternSpeech();
      actionsRef.current = null;
      window.removeEventListener(WIND_DOWN_CHANGE_EVENT, onConfigChange);
      window.removeEventListener(CAREGIVER_WIPE_EVENT, onWipe);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  if (!isLanternLit) return null;

  return (
    <section
      data-testid="gentle-wind-down-lantern"
      role="region"
      aria-label="温柔收心护眼小夜灯"
      className="qy-storybook-parchment border-2 border-[var(--qy-ochre-border)] bg-[var(--qy-paper-cream-1)] rounded-3xl p-3 sm:p-4 shadow-sm space-y-3"
    >
      <div className="flex items-start gap-3">
        <div className="shrink-0 rounded-2xl p-1 bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)]" aria-hidden="true">
          <CompanionAvatarSvg companionId={companion.id} className="w-14 h-14" />
        </div>
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-base sm:text-lg font-black text-[var(--qy-ochre-ink)]">
            {companion.name}点亮了暖暖小夜灯：
          </p>
          <p className="text-sm sm:text-base text-[#2A2622] leading-relaxed mt-1">{WIND_DOWN_SPEECH_LINE}</p>
        </div>
        <button
          type="button"
          aria-label={`听${companion.name}说小夜灯的话`}
          data-testid="wind-down-speak-btn"
          disabled={isMuted}
          onClick={() => {
            if (isMuted) return;
            speechNarrator.speak(WIND_DOWN_SPEECH_LINE, undefined, undefined, {
              speakerId: companion.id,
              sceneId: 'calm_corner',
            });
            speechSessionRef.current = speechNarrator.getPlaybackSessionId();
          }}
          className="qy-tactile-press min-h-[56px] min-w-[56px] shrink-0 rounded-2xl qy-glass-wood hover:bg-[#F8F0DF] border-2 border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] flex items-center justify-center transition-all active:scale-[0.97] motion-reduce:active:scale-100 motion-reduce:transition-none focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none cursor-pointer disabled:opacity-60"
        >
          <Volume2 className="w-6 h-6" aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          data-testid="wind-down-rest-btn"
          onClick={() => {
            actionsRef.current?.rest();
            onOpenCalm();
          }}
          className="qy-tactile-press min-h-[56px] min-w-[56px] rounded-2xl p-3 bg-[var(--qy-moss-bg)] hover:bg-[#DCEBD9] border-2 border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] text-base font-black transition-all active:scale-[0.97] motion-reduce:active:scale-100 motion-reduce:transition-none focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none cursor-pointer"
        >
          去平静角伸懒腰歇一歇
        </button>
        <button
          type="button"
          data-testid="wind-down-snooze-btn"
          onClick={() => actionsRef.current?.snooze()}
          className="qy-tactile-press min-h-[56px] min-w-[56px] rounded-2xl p-3 qy-glass-wood hover:bg-[#F8F0DF] border-2 border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] text-base font-black transition-all active:scale-[0.97] motion-reduce:active:scale-100 motion-reduce:transition-none focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none cursor-pointer"
        >
          把这页玩完再歇
        </button>
      </div>
    </section>
  );
};
