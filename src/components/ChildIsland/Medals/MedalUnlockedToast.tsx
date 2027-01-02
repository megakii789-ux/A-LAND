import '../../InteractiveGames/StorybookPanels.css';
import React, { useEffect } from 'react';
import { Sparkles, X, ArrowRight } from 'lucide-react';
import { useOptionalApp } from '../../../context/AppContext';
import { sounds } from '../../../utils/sound';

interface Props {
  onOpenMedals: () => void;
}

export const MedalUnlockedToast: React.FC<Props> = ({ onOpenMedals }) => {
  const app = useOptionalApp();
  const recentUnlockedMedal = app?.recentUnlockedMedal ?? null;
  const dismissUnlockedMedal = app?.dismissUnlockedMedal;

  useEffect(() => {
    if (!recentUnlockedMedal || !dismissUnlockedMedal) return;
    const timerId = setTimeout(() => {
      dismissUnlockedMedal();
    }, 6000);
    return () => clearTimeout(timerId);
  }, [recentUnlockedMedal, dismissUnlockedMedal]);

  if (!app || !recentUnlockedMedal) return null;

  const isSun = recentUnlockedMedal.type === 'sun';

  return (
    <div className="qy-medal-toast-wrap qy-book-surface fixed bottom-24 left-3 right-3 sm:bottom-6 sm:top-auto sm:left-auto sm:right-6 z-40 sm:max-w-sm sm:w-full transition-all duration-300 motion-reduce:transition-none">
      <div className={`qy-medal-toast qy-book-cover qy-storybook-parchment p-4 rounded-3xl shadow-[var(--qy-shadow-lift-3)] border-2 flex items-start gap-3 relative ${
        isSun
          ? 'bg-[var(--qy-ochre-bg)]/95 border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] shadow-[var(--qy-shadow-lift-1)]'
          : 'bg-[var(--qy-twilight-bg)]/95 border-[var(--qy-twilight-border)] text-[var(--qy-twilight-ink)] shadow-[var(--qy-shadow-lift-1)]'
      }`}>
        <button
          type="button"
          onClick={app.dismissUnlockedMedal}
          className="min-h-[56px] min-w-[56px] focus-visible:ring-4 absolute top-3 right-3 text-[var(--qy-pebble-ink)] hover:text-[var(--qy-pebble-ink)] p-2 rounded-full transition-colors motion-reduce:transition-none cursor-pointer flex items-center justify-center"
          aria-label="关闭提示"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="qy-wax-seal w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0">
          {recentUnlockedMedal.emoji}
        </div>

        <div className="flex-1 pr-4">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--qy-paper-cream-0)]/85 border border-[var(--qy-pebble-border)]">
              {isSun ? '☀️ 点亮阳光勋章' : '💧 点亮雨滴勋章'}
            </span>
            <Sparkles className="w-3.5 h-3.5 text-[var(--qy-ochre-ink)]" />
          </div>

          <h4 className="text-sm font-black text-[var(--qy-pebble-ink)]">
            {recentUnlockedMedal.title}
          </h4>

          <p className="text-xs text-[var(--qy-pebble-ink)] mt-1 leading-snug">
            {recentUnlockedMedal.description}
          </p>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              app.dismissUnlockedMedal();
              onOpenMedals();
            }}
            className="min-w-[56px] min-h-[56px] focus-visible:ring-4 mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[var(--qy-ochre-ink)] hover:text-[var(--qy-ochre-ink)] underline underline-offset-2 cursor-pointer"
          >
            <span>打开晴雨勋章馆查看</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
