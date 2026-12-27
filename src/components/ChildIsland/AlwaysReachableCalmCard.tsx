import React from 'react';
import { Wind, Volume2 } from 'lucide-react';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import { IslandUiIconSvg } from './CompanionIcons';
import { tokens } from '../../design-system/tokens';
import { LANDMARK_PINYIN_LEXICON } from '../../domain/language/pinyinLexicon';
import { useOptionalApp } from '../../context/AppContext';
import { useReducedMotionFlag } from '../common/StorybookStageShell';

interface Props {
  onOpenCalm: () => void;
  onOpenBreaker?: () => void;
}

/**
 * 永远可达的平静角与困难拆解卡片/入口 (Always Reachable Calm Corner & Breaker)
 * - 位于首页上部高优先级区域
 * - 手机端 (360px/390px/430px) 始终可见“去呼吸”与“去拆解”核心操作，绝不使用 hidden 隐藏
 * - 所有主操作按钮符合 >= 56px 触控区域标准
 */
export const AlwaysReachableCalmCard: React.FC<Props> = ({ onOpenCalm, onOpenBreaker }) => {
  const app = useOptionalApp();
  const companionId = app?.personalization?.companionId || 'guoguo_squirrel';
  const reducedMotion = useReducedMotionFlag();

  const handleSpeak = (e: React.MouseEvent) => {
    e.stopPropagation();
    sounds.playClick();
    speechNarrator.speak('绿草平静角。跟随圆圈呼吸练习，放松身体平复情绪', undefined, undefined, {
      speakerId: companionId,
    });
  };

  return (
    <div
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-glass-wood qy-landmark-calm overflow-hidden px-2.5 py-1.5 sm:p-3.5 rounded-2xl sm:rounded-[26px] border-2 border-[#8EB296]/80 transition-all duration-200 motion-reduce:transition-none flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 sm:gap-3 h-full"
      role="region"
      aria-label="绿草平静角与大困难拆解常驻入口"
    >
      <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
        <div
          onClick={() => {
            sounds.playClick();
            onOpenCalm();
          }}
          className="qy-3d-wood-tile w-14 h-14 min-w-[56px] min-h-[56px] rounded-2xl bg-[#3B6E4C] text-[#FAF7F0] flex items-center justify-center shadow-xs border border-[#8EB296]/50 shrink-0 cursor-pointer"
          aria-hidden="true"
        >
          <Wind className="w-6 h-6 sm:w-7 sm:h-7" />
        </div>

        <div className="min-w-0 flex-1">
          <span
            data-testid="always-calm-pinyin"
            className="text-xs font-bold text-[#3B6E4C] tracking-wide block leading-none mb-0.5"
          >
            {LANDMARK_PINYIN_LEXICON.calm.pinyin}
            <span className="hidden xl:inline"> · gěi zì jǐ yí gè bào bao</span>
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <h3 className="text-base sm:text-xl font-black text-[#254A33] whitespace-nowrap">
              绿草平静角
            </h3>
            <span className="text-xs font-extrabold text-[#254A33] bg-[#FAF7F0]/85 border border-[#8EB296]/70 px-2 sm:px-2.5 py-0.5 rounded-full shrink-0 whitespace-nowrap">
              🪷 潮汐呼吸<span className="hidden sm:inline"> · 随时可达</span>
            </span>
          </div>
          <p className="hidden sm:block text-xs sm:text-sm text-[#355A42] mt-0.5 leading-snug font-medium">
            跟随荷池光球慢慢吸气呼气，或把大困难拆成容易迈出的小步子
          </p>
        </div>

        <button
          type="button"
          onClick={handleSpeak}
          className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] rounded-2xl bg-[#FAF7F0] hover:bg-[#EBF2EA] text-[#254A33] flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer shadow-2xs border-2 border-[#8EB296] shrink-0 focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
          title="听一听平静角介绍"
          aria-label="听一听平静角介绍"
        >
          <Volume2 className="w-5 h-5 sm:w-6 sm:h-6 text-[#254A33]" />
        </button>
      </div>

      {/* 手机端与全视口始终可见的核心操作按钮组 (>=56px) */}
      <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:gap-2.5 w-full lg:w-auto shrink-0">
        {onOpenBreaker ? (
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onOpenBreaker();
            }}
            className="qy-3d-wood-tile qy-tactile-press min-h-[56px] min-w-[56px] px-3 sm:px-3.5 xl:px-4 py-2.5 bg-[#E2B96F] hover:bg-[#D7AA5B] active:scale-[0.97] motion-reduce:active:scale-100 text-[#3A280F] border-2 border-[#B9893C] text-sm sm:text-base font-black rounded-2xl shadow-xs transition-all motion-reduce:transition-none flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
            aria-label="打开大困难拆解台：把大问题拆成三小步"
          >
            <IslandUiIconSvg name="detective_hammer" className="w-5 h-5 shrink-0" />
            <span>去拆解</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            onOpenCalm();
          }}
          className="qy-3d-wood-tile qy-tactile-press min-h-[56px] min-w-[56px] px-3 sm:px-3.5 xl:px-4 py-2.5 bg-[#3B6E4C] hover:bg-[#2E583C] active:scale-[0.97] motion-reduce:active:scale-100 text-[#FAF7F0] border-2 border-[#254A33] text-sm sm:text-base font-black rounded-2xl shadow-xs transition-all motion-reduce:transition-none flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:ring-4 focus-visible:ring-[#8EB296] focus-visible:outline-none"
          aria-label="进入绿草平静角呼吸练习：跟随圆圈节律呼吸，调节情绪与放松身体"
        >
          <IslandUiIconSvg name="calm_leaf" className="w-5 h-5 shrink-0" />
          <span>去呼吸</span>
        </button>
      </div>
    </div>
  );
};
