import React from 'react';
import { Volume2 } from 'lucide-react';
import { useOptionalApp } from '../../context/AppContext';
import { speechNarrator } from '../../utils/speech';
import { sounds } from '../../utils/sound';
import { LocationBadgeIllustration } from './StoryGrove/StoryIllustrations';
import { Interactive3DCard } from '../common/Interactive3DCard';

export interface LocationCardProps {
  id: string;
  title: string;
  shortCopy: string;
  icon: string;
  locationType?: 'weather' | 'story' | 'detective' | 'courage' | 'bridge' | 'starlight' | 'calm';
  accentBg: string;
  accentColor: string;
  borderColor: string;
  hoverBorderColor: string;
  onOpen: () => void;
  badge?: string;
}

/**
 * 孩子端地点卡片规范 (Phase D + 3D 触感交互升级):
 * - title 为主 (大标题，清晰易读)
 * - 3D 物理倾角与高光反射 (Interactive3DCard)
 * - 徽章与图标立体浮层 (translateZ parallax depth)
 * - narrator/audio affordance (喇叭图标点击即朗读)
 * - 不依赖阅读才能理解 (大矢量插画徽章、明确视觉风格)
 * - 最小触控区域与无障碍支持 (role="button", >=56px targets)
 * - 严格遵循 prefers-reduced-motion
 */
export const LocationCard: React.FC<LocationCardProps> = ({
  id: _id,
  title,
  shortCopy,
  icon,
  locationType,
  accentBg,
  accentColor,
  borderColor,
  hoverBorderColor,
  onOpen,
  badge
}) => {
  const app = useOptionalApp();
  const activeCompanionId =
    app?.personalization?.companionId ??
    speechNarrator.getCommittedCompanionId?.() ??
    'guoguo_squirrel';

  const handleAudioClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    sounds.playClick();
    speechNarrator.speak(`${title}。${shortCopy}`, undefined, undefined, {
      speakerId: activeCompanionId,
      sceneId: 'island_landmarks',
    });
  };

  return (
    <Interactive3DCard
      maxTilt={9}
      perspective={1000}
      glareOpacity={0.22}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`qy-paper-fiber group relative p-4 sm:p-5 rounded-3xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-1)] border-3 ${borderColor} ${hoverBorderColor} shadow-md hover:shadow-2xl transition-all duration-200 motion-reduce:transition-none cursor-pointer flex flex-col justify-between min-h-[190px] sm:min-h-[210px] select-none focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none`}
      aria-label={`进入${title}：${shortCopy}`}
    >
      <div className="flex flex-col justify-between h-full">
        <div>
          {/* Top: Icon + Audio Narrator Button + Optional child-friendly badge */}
          <div className="flex items-start justify-between gap-2 mb-2 sm:mb-3">
            {/* 3D Floating Badge (translateZ: 30px) */}
            <div
              style={{ transform: 'translateZ(30px)' }}
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl ${accentBg} ${accentColor} flex items-center justify-center p-1.5 shadow-md group-hover:scale-105 motion-reduce:group-hover:scale-100 transition-transform shrink-0`}
            >
              {locationType ? (
                <LocationBadgeIllustration type={locationType} className="w-full h-full" />
              ) : (
                <span className="text-3xl sm:text-4xl">{icon}</span>
              )}
            </div>

            <div
              style={{ transform: 'translateZ(24px)' }}
              className="flex items-center gap-1.5 shrink-0"
            >
              {badge && (
                <span className="text-xs font-bold text-[var(--qy-pebble-ink)] bg-[var(--qy-pebble-bg)] px-2.5 py-1 rounded-full border border-[var(--qy-pebble-border)]">
                  {badge}
                </span>
              )}
              {/* 触控目标满足 >= 56x56px 标准 */}
              <button
                type="button"
                onClick={handleAudioClick}
                className="qy-pressable w-14 h-14 min-w-[56px] min-h-[56px] rounded-2xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] flex items-center justify-center transition-colors cursor-pointer shadow-2xs border border-[var(--qy-pebble-border)] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none"
                title={`听一听${title}`}
                aria-label={`听一听${title}的介绍`}
              >
                <Volume2 className="w-6 h-6 text-[var(--qy-ink)]" />
              </button>
            </div>
          </div>

          {/* Title为主 (translateZ: 18px) */}
          <h3
            style={{ transform: 'translateZ(18px)' }}
            className="text-xl sm:text-2xl font-black text-[var(--qy-ink)] tracking-tight group-hover:text-[var(--qy-ochre-ink)] transition-colors"
          >
            {title}
          </h3>

          {/* 一句非常短的儿童文案 (translateZ: 12px) */}
          <p
            style={{ transform: 'translateZ(12px)' }}
            className="text-base sm:text-lg text-[var(--qy-pebble-ink)] mt-1.5 leading-snug font-medium"
          >
            {shortCopy}
          </p>
        </div>

        {/* Visual bottom indicator for open (translateZ: 15px) - 核心操作条 >= 48-56px */}
        <div
          style={{ transform: 'translateZ(15px)' }}
          className="mt-4 pt-3 border-t border-[var(--qy-pebble-border)]/45 flex items-center justify-between text-base font-bold text-[var(--qy-ink)]"
        >
          <span className="text-base font-extrabold text-[var(--qy-ink)]">进去玩</span>
          <span className="w-10 h-10 rounded-xl bg-[var(--qy-pebble-bg)] group-hover:bg-[var(--qy-ochre-bg)] text-[var(--qy-ink)] flex items-center justify-center text-lg font-black group-hover:translate-x-1.5 motion-reduce:group-hover:translate-x-0 transition-transform">
            👉
          </span>
        </div>
      </div>
    </Interactive3DCard>
  );
};
