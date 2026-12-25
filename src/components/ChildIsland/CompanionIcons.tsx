import React, { useState } from 'react';
import { AnimalCompanionId, InterestActivityId } from '../../domain/personalization';

export type CompanionKey =
  | AnimalCompanionId
  | 'squirrel'
  | 'otter'
  | 'raccoon'
  | 'deer'
  | 'guoguo'
  | 'beibei'
  | 'tiantian'
  | 'qiqi';

export type CompanionSize = 'sm' | 'md' | 'lg' | 'xl';
export type CompanionPose = 'standing' | 'cheering' | 'listening' | 'thinking' | 'comforting';

export const COMPANION_SIZE_CLASSES: Record<CompanionSize, string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-16 h-16',
  xl: 'w-24 h-24',
};

export const CHARACTER_SIZE_CLASSES: Record<CompanionSize, string> = {
  sm: 'w-20 h-20',
  md: 'w-32 h-32',
  lg: 'w-48 h-48',
  xl: 'w-64 h-64',
};

export interface CompanionAvatarSvgProps {
  companionId: CompanionKey;
  className?: string;
  size?: CompanionSize;
}

export interface CompanionCharacterSvgProps {
  companionId: CompanionKey;
  pose?: CompanionPose;
  className?: string;
  size?: CompanionSize;
  title?: string;
}

export type NormalizedCompanion = 'guoguo' | 'beibei' | 'tiantian' | 'qiqi';

export function normalizeCompanionKey(key: CompanionKey): NormalizedCompanion {
  switch (key) {
    case 'guoguo_squirrel':
    case 'squirrel':
    case 'guoguo':
      return 'guoguo';
    case 'beibei_otter':
    case 'otter':
    case 'beibei':
      return 'beibei';
    case 'tiantian_raccoon':
    case 'raccoon':
    case 'tiantian':
      return 'tiantian';
    case 'qiqi_deer':
    case 'deer':
    case 'qiqi':
    default:
      return 'qiqi';
  }
}

const COMPANION_ART_META: Record<
  NormalizedCompanion,
  {
    id: AnimalCompanionId;
    label: string;
    avatarUrl: string;
    portraitUrl: string;
    ringBorder: string;
    cameoBg: string;
  }
> = {
  guoguo: {
    id: 'guoguo_squirrel',
    label: '小松鼠果果头像',
    avatarUrl: '/visual-v2/storybook-v3/companions/avatar_guoguo_squirrel.webp',
    portraitUrl: '/visual-v2/storybook-v3/companions/guoguo_squirrel.webp',
    ringBorder: 'border-[#5D8A66]/55',
    cameoBg: 'bg-linear-to-b from-[#FAF3E4] to-[#E6EFE2]',
  },
  beibei: {
    id: 'beibei_otter',
    label: '小海獭贝贝头像',
    avatarUrl: '/visual-v2/storybook-v3/companions/avatar_beibei_otter.webp',
    portraitUrl: '/visual-v2/storybook-v3/companions/beibei_otter.webp',
    ringBorder: 'border-[#4D88A8]/55',
    cameoBg: 'bg-linear-to-b from-[#F4F8FB] to-[#DCEBF2]',
  },
  tiantian: {
    id: 'tiantian_raccoon',
    label: '小浣熊天天头像',
    avatarUrl: '/visual-v2/storybook-v3/companions/avatar_tiantian_raccoon.webp',
    portraitUrl: '/visual-v2/storybook-v3/companions/tiantian_raccoon.webp',
    ringBorder: 'border-[#C98B3A]/55',
    cameoBg: 'bg-linear-to-b from-[#FCF7E8] to-[#F3E5C3]',
  },
  qiqi: {
    id: 'qiqi_deer',
    label: '小鹿奇奇头像',
    avatarUrl: '/visual-v2/storybook-v3/companions/avatar_qiqi_deer.webp',
    portraitUrl: '/visual-v2/storybook-v3/companions/qiqi_deer.webp',
    ringBorder: 'border-[#C9716E]/55',
    cameoBg: 'bg-linear-to-b from-[#FCF4F2] to-[#F4E1DC]',
  },
};

/**
 * 物种严格校准的高精绘本矢量回退（仅在离线图像未加载时作零闪烁保底）：
 * - guoguo = 红棕小松鼠（四叶草绿领巾）
 * - beibei = 暖棕小海獭（海蓝贝壳领巾，无海狸门牙）
 * - tiantian = 暖灰小浣熊（侦探软帽 + 眼罩 + 太阳黄领巾）
 * - qiqi = 暖杏斑点小梅花鹿（小鹿茸角 + 珊瑚花朵丝带）
 */
const FallbackSpeciesVectorSvg: React.FC<{
  norm: NormalizedCompanion;
  ariaLabel?: string;
  className?: string;
}> = ({ norm, ariaLabel, className = 'w-full h-full' }) => {
  switch (norm) {
    case 'guoguo':
      return (
        <svg viewBox="0 0 64 64" className={className} role="img" aria-label={ariaLabel} fill="none">
          <circle cx="32" cy="32" r="30" fill="#F4EDE0" stroke="#5D8A66" strokeWidth="2.2" />
          <path d="M44 48 C56 42 58 22 46 18 C39 16 37 25 41 31" fill="#C46B38" stroke="#6E3B1D" strokeWidth="1.4" />
          <path d="M18 22 L22 10 L26 21" fill="#C46B38" stroke="#6E3B1D" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M38 22 L42 10 L46 21" fill="#C46B38" stroke="#6E3B1D" strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="32" cy="35" rx="15" ry="14" fill="#CE7944" stroke="#6E3B1D" strokeWidth="1.5" />
          <ellipse cx="32" cy="39" rx="11" ry="8" fill="#FAF0DE" />
          <circle cx="26" cy="33" r="2.4" fill="#3D2C1E" />
          <circle cx="38" cy="33" r="2.4" fill="#3D2C1E" />
          <circle cx="26.8" cy="32.2" r="0.9" fill="#FFFFFF" />
          <circle cx="38.8" cy="32.2" r="0.9" fill="#FFFFFF" />
          <ellipse cx="32" cy="37" rx="2.4" ry="1.6" fill="#9E4A36" />
          <path d="M27.5 40 Q32 43.5 36.5 40" stroke="#6E3B1D" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M21 46 Q32 54 43 46 L40 53 Q32 58 24 53 Z" fill="#6F9A75" stroke="#456B4B" strokeWidth="1.3" />
        </svg>
      );
    case 'beibei':
      return (
        <svg viewBox="0 0 64 64" className={className} role="img" aria-label={ariaLabel} fill="none">
          <circle cx="32" cy="32" r="30" fill="#E6F1F6" stroke="#4D88A8" strokeWidth="2.2" />
          <circle cx="17" cy="24" r="5" fill="#9C6B43" stroke="#5A3921" strokeWidth="1.4" />
          <circle cx="47" cy="24" r="5" fill="#9C6B43" stroke="#5A3921" strokeWidth="1.4" />
          <ellipse cx="32" cy="35" rx="16.5" ry="15" fill="#A9784E" stroke="#5A3921" strokeWidth="1.5" />
          <ellipse cx="32" cy="39.5" rx="12.5" ry="9" fill="#F8EEDB" />
          <circle cx="25.5" cy="32.5" r="2.5" fill="#2E2016" />
          <circle cx="38.5" cy="32.5" r="2.5" fill="#2E2016" />
          <circle cx="26.3" cy="31.7" r="0.9" fill="#FFFFFF" />
          <circle cx="39.3" cy="31.7" r="0.9" fill="#FFFFFF" />
          <ellipse cx="32" cy="36" rx="3" ry="2" fill="#5A3921" />
          <path d="M27 40.5 Q32 43.5 37 40.5" stroke="#5A3921" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M20 47 Q32 54 44 47 L40 55 L32 53 L24 55 Z" fill="#69A7C9" stroke="#3D6E8A" strokeWidth="1.3" />
          <circle cx="32" cy="51.5" r="3.4" fill="#FAF0DE" stroke="#B68B59" strokeWidth="1.1" />
        </svg>
      );
    case 'tiantian':
      return (
        <svg viewBox="0 0 64 64" className={className} role="img" aria-label={ariaLabel} fill="none">
          <circle cx="32" cy="32" r="30" fill="#F9F1DC" stroke="#C98B3A" strokeWidth="2.2" />
          <polygon points="15,24 20,11 26,20" fill="#8C857B" stroke="#4A453E" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="49,24 44,11 38,20" fill="#8C857B" stroke="#4A453E" strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="32" cy="35" rx="16.5" ry="14" fill="#A69F94" stroke="#4A453E" strokeWidth="1.5" />
          <path d="M23 19 Q32 10 41 19 Z" fill="#C9A875" stroke="#6B5335" strokeWidth="1.4" />
          <ellipse cx="25" cy="34" rx="6.2" ry="4.5" fill="#46403A" />
          <ellipse cx="39" cy="34" rx="6.2" ry="4.5" fill="#46403A" />
          <ellipse cx="32" cy="40" rx="8.5" ry="6.5" fill="#FAF6EE" />
          <circle cx="25" cy="34" r="2.2" fill="#FFFFFF" />
          <circle cx="39" cy="34" r="2.2" fill="#FFFFFF" />
          <circle cx="25" cy="34" r="1.3" fill="#1F1915" />
          <circle cx="39" cy="34" r="1.3" fill="#1F1915" />
          <ellipse cx="32" cy="38.5" rx="2.3" ry="1.6" fill="#2B2622" />
          <path d="M28 41.5 Q32 44.2 36 41.5" stroke="#4A453E" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M21 47 Q32 54 43 47 L38 55 L32 52 L26 55 Z" fill="#E3AA43" stroke="#9D6C1D" strokeWidth="1.3" />
        </svg>
      );
    case 'qiqi':
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} role="img" aria-label={ariaLabel} fill="none">
          <circle cx="32" cy="32" r="30" fill="#FAF0ED" stroke="#C9716E" strokeWidth="2.2" />
          <path d="M25 20 L23 10 M24 15 L19 13" stroke="#8C5932" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M39 20 L41 10 M40 15 L45 13" stroke="#8C5932" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="17" cy="25" rx="6" ry="3.2" transform="rotate(-24 17 25)" fill="#E3A466" stroke="#7A4C2A" strokeWidth="1.3" />
          <ellipse cx="47" cy="25" rx="6" ry="3.2" transform="rotate(24 47 25)" fill="#E3A466" stroke="#7A4C2A" strokeWidth="1.3" />
          <ellipse cx="32" cy="35" rx="14" ry="14" fill="#EAA868" stroke="#7A4C2A" strokeWidth="1.5" />
          <circle cx="29" cy="26" r="1.3" fill="#FFF8EC" />
          <circle cx="35" cy="26" r="1.3" fill="#FFF8EC" />
          <ellipse cx="32" cy="40.5" rx="9" ry="7" fill="#FAF2E4" />
          <circle cx="26.5" cy="34" r="2.3" fill="#3D2C1E" />
          <circle cx="37.5" cy="34" r="2.3" fill="#3D2C1E" />
          <circle cx="27.2" cy="33.2" r="0.8" fill="#FFFFFF" />
          <circle cx="38.2" cy="33.2" r="0.8" fill="#FFFFFF" />
          <ellipse cx="32" cy="38.5" rx="2.4" ry="1.6" fill="#5A3921" />
          <path d="M28 41.5 Q32 44.2 36 41.5" stroke="#7A4C2A" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M22 47 Q32 52 42 47 L39 52 Q32 55 25 52 Z" fill="#DA7F7A" stroke="#9B4D49" strokeWidth="1.3" />
          <circle cx="32" cy="52" r="3" fill="#F8D2CD" stroke="#9B4D49" strokeWidth="1" />
        </svg>
      );
  }
};

/**
 * 晴雨小岛 · 绘本级四位伙伴头像 (Avatar Cameo System)
 * 使用 storybook-v3 全手绘水彩肖像（果果松鼠、贝贝海獭、天天浣熊、奇奇梅花鹿）
 * 彻底修复旧版物种穿帮与粗糙几何人脸。
 */
export const CompanionAvatarSvg: React.FC<CompanionAvatarSvgProps> = ({
  companionId,
  className,
  size,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const norm = normalizeCompanionKey(companionId);
  const meta = COMPANION_ART_META[norm];
  const sizeClass = size ? COMPANION_SIZE_CLASSES[size] : className ? '' : 'w-10 h-10';
  const finalClass = [sizeClass, className].filter(Boolean).join(' ');

  if (imgFailed) {
    return <FallbackSpeciesVectorSvg norm={norm} ariaLabel={meta.label} className={finalClass} />;
  }

  return (
    <span
      role="img"
      aria-label={meta.label}
      data-companion-species={norm}
      className={`inline-flex items-center justify-center rounded-full overflow-hidden border-2 ${meta.ringBorder} ${meta.cameoBg} shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.88),0_3px_8px_rgba(61,44,30,0.14)] transition-transform duration-200 motion-reduce:transition-none shrink-0 ${finalClass}`}
    >
      <img
        src={meta.avatarUrl}
        alt=""
        aria-hidden="true"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-contain scale-105 select-none pointer-events-none"
      />
    </span>
  );
};

/**
 * 晴雨小岛 · 四位伙伴绘本立绘全身像（支持立定 / 欢呼 / 倾听 / 思考 / 安抚神态氛围）
 */
export const CompanionCharacterSvg: React.FC<CompanionCharacterSvgProps> = ({
  companionId,
  pose = 'standing',
  className,
  size,
  title,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const norm = normalizeCompanionKey(companionId);
  const meta = COMPANION_ART_META[norm];
  const sizeClass = size ? CHARACTER_SIZE_CLASSES[size] : className ? '' : 'w-36 h-36';
  const finalClass = [sizeClass, className].filter(Boolean).join(' ');

  const shortName =
    norm === 'guoguo'
      ? '果果'
      : norm === 'beibei'
        ? '贝贝'
        : norm === 'tiantian'
          ? '天天'
          : '奇奇';
  const poseAction =
    pose === 'cheering'
      ? '欢呼'
      : pose === 'listening'
        ? '倾听'
        : pose === 'thinking'
          ? '思考'
          : pose === 'comforting'
            ? '安慰'
            : '站立';
  const ariaLabel = title || `${shortName}正在${poseAction}`;
  const motionClass =
    pose === 'cheering' || pose === 'comforting' ? 'qy-anim-companion-float' : '';

  if (imgFailed) {
    return <FallbackSpeciesVectorSvg norm={norm} ariaLabel={ariaLabel} className={finalClass} />;
  }

  return (
    <span
      role="img"
      aria-label={ariaLabel}
      data-companion-species={norm}
      data-pose={pose}
      className={`inline-flex items-center justify-center relative select-none transition-transform duration-200 motion-reduce:transition-none ${finalClass}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[18%] bottom-[4%] h-[12%] rounded-full bg-[#6E563B]/14 blur-[3px]"
      />
      <img
        src={meta.portraitUrl}
        alt=""
        aria-hidden="true"
        onError={() => setImgFailed(true)}
        className={`relative w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(61,44,30,0.16)] ${motionClass}`}
      />
    </span>
  );
};

export const CompanionPoseSvg = CompanionCharacterSvg;

/* -------------------------------------------------------------------------- */
/* 兴趣徽章 SVG 系统（温润水彩手绘色调）                                       */
/* -------------------------------------------------------------------------- */
export interface InterestBadgeSvgProps {
  interestId: InterestActivityId;
  className?: string;
}

export const InterestBadgeSvg: React.FC<InterestBadgeSvgProps> = ({
  interestId,
  className = 'w-6 h-6',
}) => {
  switch (interestId) {
    case 'drawing':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path
            d="M12 3.2C7.2 3.2 3.2 6.6 3.2 11C3.2 15.3 7.2 18.8 12 18.8C13.3 18.8 14.4 17.7 14.4 16.4C14.4 15.7 14.1 15.1 13.7 14.7C13.3 14.3 13.1 13.7 13.1 13.1C13.1 11.8 14.2 10.7 15.6 10.7H17.3C19.8 10.7 21.8 8.7 21.8 6.3C21.8 4.6 17.4 3.2 12 3.2Z"
            fill="#F6E6BA"
            stroke="#8B5E34"
            strokeWidth="1.5"
          />
          <circle cx="7.6" cy="10.6" r="1.5" fill="#C85A54" />
          <circle cx="11.2" cy="7.6" r="1.5" fill="#2E6F8E" />
          <circle cx="15.5" cy="7.6" r="1.5" fill="#2F6B58" />
          <circle cx="16.1" cy="14.2" r="1.3" fill="#B4692A" />
        </svg>
      );
    case 'sports':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="12" r="9.2" fill="#FAF6EE" stroke="#3D2C1E" strokeWidth="1.6" />
          <polygon points="12,7.6 15.4,10.2 14.1,14.4 9.9,14.4 8.6,10.2" fill="#5A4634" />
          <path d="M12 2.8V7.6M15.4 10.2L20.4 8.9M14.1 14.4L17.4 19.3M9.9 14.4L6.6 19.3M8.6 10.2L3.6 8.9" stroke="#7A624B" strokeWidth="1.3" />
        </svg>
      );
    case 'nature':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <polygon points="12,2.8 4.8,13 8.6,13 5.6,18.4 18.4,18.4 15.4,13 19.2,13" fill="#77A888" stroke="#2F6B58" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="10.6" y="18.4" width="2.8" height="3.2" rx="0.8" fill="#7A5130" />
        </svg>
      );
    case 'puzzle':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <rect x="3.5" y="11.5" width="8" height="8" rx="2" fill="#E3AA43" stroke="#9B6423" strokeWidth="1.4" />
          <rect x="12.5" y="11.5" width="8" height="8" rx="2" fill="#74A9C4" stroke="#2E6F8E" strokeWidth="1.4" />
          <polygon points="12,3.2 6.2,10.5 17.8,10.5" fill="#DF7E79" stroke="#A64D48" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
  }
};

/* -------------------------------------------------------------------------- */
/* 晴雨小岛 · 温暖水彩绘本原创微图标系统 (Storybook Botanical UI Icons)        */
/* -------------------------------------------------------------------------- */
export type IslandUiIconName =
  | 'island_brand'
  | 'map_compass'
  | 'card_grid'
  | 'interactive_games'
  | 'medals_star'
  | 'calm_leaf'
  | 'hug_heart'
  | 'detective_hammer'
  | 'waiting_lantern'
  | 'mom_home'
  | 'dad_home'
  | 'magnifier'
  | 'scales'
  | 'lightbulb'
  | 'sparkles'
  | 'star'
  | 'palette'
  | 'sprout'
  | 'heart'
  | 'balloon'
  | 'book'
  | 'music'
  | 'sun'
  | 'cloud_rain'
  | 'rainbow'
  | 'shield'
  | 'puzzle'
  | 'boat'
  | 'tree'
  | 'frog'
  | 'rabbit'
  | 'kite'
  | 'mountain'
  | 'water_drop'
  | 'cherry_blossom'
  | 'rocket'
  | 'acorn'
  | 'blocks'
  | 'antlers'
  | 'owl_feather';

export interface IslandUiIconSvgProps {
  name: IslandUiIconName;
  className?: string;
}

export const IslandUiIconSvg: React.FC<IslandUiIconSvgProps> = ({
  name,
  className = 'w-5 h-5',
}) => {
  switch (name) {
    case 'island_brand':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
          <circle cx="11.5" cy="11" r="5.5" fill="#F2C864" stroke="#B4692A" strokeWidth="1.4" />
          <path
            d="M11 21H23C25.4 21 27.2 19.1 27.2 16.7C27.2 14.3 25.5 12.5 23.2 12.2C22.3 9.1 19.5 6.9 16 6.9C12 6.9 8.7 10.1 8.7 14.1C8.7 14.4 8.7 14.7 8.8 15C6.8 15.5 5.4 17.2 5.4 19.2C5.4 20.2 6.2 21 7.2 21H11Z"
            fill="#FCF9F2"
            stroke="#4D88A8"
            strokeWidth="1.6"
          />
          <path d="M5 26.5C9.5 22.8 22.5 22.8 27 26.5Z" fill="#7FB493" stroke="#2F6B58" strokeWidth="1.5" />
        </svg>
      );
    case 'map_compass':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <polygon points="3,6 9,3.5 15,6 21,3.5 21,18 15,20.5 9,18 3,20.5" fill="#FAF2DF" stroke="#8B5E34" strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="9" y1="3.5" x2="9" y2="18" stroke="#8B5E34" strokeWidth="1.3" />
          <line x1="15" y1="6" x2="15" y2="20.5" stroke="#8B5E34" strokeWidth="1.3" />
          <circle cx="12" cy="12" r="2.2" fill="#2F6B58" />
        </svg>
      );
    case 'card_grid':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <rect x="3" y="3" width="8" height="8" rx="2.2" fill="#DCEBF2" stroke="#2E6F8E" strokeWidth="1.5" />
          <rect x="13" y="3" width="8" height="8" rx="2.2" fill="#F6E6BA" stroke="#B4692A" strokeWidth="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="2.2" fill="#DCEEDF" stroke="#2F6B58" strokeWidth="1.5" />
          <rect x="13" y="13" width="8" height="8" rx="2.2" fill="#F4DEDB" stroke="#C85A54" strokeWidth="1.5" />
        </svg>
      );
    case 'interactive_games':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <rect x="2.5" y="6" width="19" height="12" rx="6" fill="#FAF0DA" stroke="#8B5E34" strokeWidth="1.6" />
          <path d="M8.5 10V14M6.5 12H10.5" stroke="#5A3921" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="15.5" cy="10.8" r="1.4" fill="#C85A54" />
          <circle cx="17.8" cy="13.2" r="1.4" fill="#2E6F8E" />
        </svg>
      );
    case 'medals_star':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M8 14L6 21L12 18L18 21L16 14" fill="#D99B38" stroke="#8B5E34" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="12" cy="9.5" r="6.5" fill="#F6D87A" stroke="#B4692A" strokeWidth="1.6" />
          <polygon points="12,5.6 13.2,8.1 16,8.4 13.9,10.3 14.5,13 12,11.6 9.5,13 10.1,10.3 8,8.4 10.8,8.1" fill="#B4692A" />
        </svg>
      );
    case 'calm_leaf':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M17 4.2C10.5 4.2 5.2 8.7 5.2 15.5C5.2 17.4 5.9 18.8 6.9 19.8C13.5 19.8 18.8 14.8 18.8 7.5C18.8 5.6 18 4.2 17 4.2Z" fill="#9BC8AA" stroke="#2F6B58" strokeWidth="1.6" />
          <path d="M5.6 19.2C8.6 15.4 11.5 12.5 15.4 8.6" stroke="#1E4D3E" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'hug_heart':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path
            d="M12 20.5C12 20.5 4.2 15.2 4.2 9.2C4.2 6.4 6.4 4.2 9.1 4.2C10.7 4.2 12 5 12 5C12 5 13.3 4.2 14.9 4.2C17.6 4.2 19.8 6.4 19.8 9.2C19.8 15.2 12 20.5 12 20.5Z"
            fill="#F9DCD9"
            stroke="#FFFDF9"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'detective_hammer':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <rect x="4" y="4.5" width="11" height="5.8" rx="2" transform="rotate(-15 4 4.5)" fill="#F6E6BA" stroke="#7A5130" strokeWidth="1.6" />
          <path d="M11 10.5L18 19" stroke="#6E4427" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'waiting_lantern':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
          <circle cx="16" cy="17" r="9.5" fill="#FAF0D7" stroke="#C98B3A" strokeWidth="1.8" />
          <circle cx="16" cy="17" r="4.8" fill="#E8B954" />
          <path d="M12 7.5H20M16 4.5V7.5" stroke="#8B5E34" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'mom_home':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <polygon points="3,11 12,3.5 21,11" fill="#E8A4A0" stroke="#A64D48" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="5.5" y="11" width="13" height="9.2" rx="1.6" fill="#FCF5F4" stroke="#A64D48" strokeWidth="1.5" />
          <path d="M12 17.5C12 17.5 9.6 15.6 9.6 13.8C9.6 12.8 10.3 12 11.2 12C11.7 12 12 12.3 12 12.3C12 12.3 12.3 12 12.8 12C13.7 12 14.4 12.8 14.4 13.8C14.4 15.6 12 17.5 12 17.5Z" fill="#C85A54" />
        </svg>
      );
    case 'dad_home':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <polygon points="3,11 12,3.5 21,11" fill="#8DBCD4" stroke="#2E6F8E" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="5.5" y="11" width="13" height="9.2" rx="1.6" fill="#F4F9FC" stroke="#2E6F8E" strokeWidth="1.5" />
          <polygon points="12,12 13,14.2 15.4,14.5 13.6,16.1 14.1,18.4 12,17.2 9.9,18.4 10.4,16.1 8.6,14.5 11,14.2" fill="#2E6F8E" />
        </svg>
      );
    case 'magnifier':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="10.5" cy="10.5" r="6.2" fill="#E3F0F6" stroke="#2E6F8E" strokeWidth="1.8" />
          <path d="M7.5 7.5 A 4 4 0 0 1 11.5 6.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="15.4" y1="15.4" x2="20.2" y2="20.2" stroke="#7A5130" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'scales':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <line x1="12" y1="3" x2="12" y2="21" stroke="#6E4427" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="4" y1="7" x2="20" y2="7" stroke="#6E4427" strokeWidth="1.8" strokeLinecap="round" />
          <polygon points="12,3 10,6 14,6" fill="#D99B38" />
          <path d="M4 7 L2 14 Q6 16 10 14 Z" fill="#F6E6BA" stroke="#9B6423" strokeWidth="1.2" />
          <path d="M20 7 L14 14 Q18 16 22 14 Z" fill="#F6E6BA" stroke="#9B6423" strokeWidth="1.2" />
          <line x1="8" y1="21" x2="16" y2="21" stroke="#6E4427" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'lightbulb':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path
            d="M9 18H15M10 21H14M12 2.4A6.8 6.8 0 0 0 5.2 9.2C5.2 12.5 7.4 14.5 8.1 16H15.9C16.6 14.5 18.8 12.5 18.8 9.2A6.8 6.8 0 0 0 12 2.4Z"
            fill="#FAF0B8"
            stroke="#C98B3A"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'sparkles':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M12 2.4L13.8 8.2L19.6 10L13.8 11.8L12 17.6L10.2 11.8L4.4 10L10.2 8.2Z" fill="#F5D76E" stroke="#C98B3A" strokeWidth="1.2" />
          <circle cx="18" cy="18" r="1.8" fill="#C98B3A" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <polygon points="12,2.5 14.9,8.9 21.6,9.5 16.6,14.2 18.1,21 12,17.6 5.9,21 7.4,14.2 2.4,9.5 9.1,8.9" fill="#F5D76E" stroke="#C98B3A" strokeWidth="1.4" />
        </svg>
      );
    case 'palette':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path
            d="M12 3.2C7.2 3.2 3.2 6.6 3.2 11C3.2 15.3 7.2 18.8 12 18.8C13.3 18.8 14.4 17.7 14.4 16.4C14.4 15.7 14.1 15.1 13.7 14.7C13.3 14.3 13.1 13.7 13.1 13.1C13.1 11.8 14.2 10.7 15.6 10.7H17.3C19.8 10.7 21.8 8.7 21.8 6.3C21.8 4.6 17.4 3.2 12 3.2Z"
            fill="#F6E6BA"
            stroke="#8B5E34"
            strokeWidth="1.5"
          />
          <circle cx="7.5" cy="10.2" r="1.4" fill="#C85A54" />
          <circle cx="11.2" cy="7.4" r="1.4" fill="#2E6F8E" />
          <circle cx="15.5" cy="7.4" r="1.4" fill="#2F6B58" />
        </svg>
      );
    case 'sprout':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M12 21V11" stroke="#6E4427" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 13C8 13 5 10 5 6C9 6 12 9 12 13Z" fill="#A5D1B3" stroke="#2F6B58" strokeWidth="1.4" />
          <path d="M12 11C15 11 19 8 19 4C15 4 12 7 12 11Z" fill="#77B18C" stroke="#2F6B58" strokeWidth="1.4" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path
            d="M12 20.8L10.6 19.5C5.6 15 2.4 12 2.4 8.5C2.4 5.6 4.7 3.4 7.6 3.4C9.2 3.4 10.8 4.2 12 5.4C13.2 4.2 14.8 3.4 16.4 3.4C19.3 3.4 21.6 5.6 21.6 8.5C21.6 12 18.4 15 13.4 19.5L12 20.8Z"
            fill="#D96B66"
            stroke="#9E423E"
            strokeWidth="1.2"
          />
        </svg>
      );
    case 'balloon':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <ellipse cx="12" cy="9.5" rx="6.2" ry="7.2" fill="#E3978E" stroke="#9E423E" strokeWidth="1.5" />
          <path d="M12 16.8 Q13.5 19.5 11 22" stroke="#7A5130" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 5.5C7 4.5 10 5 12 6.5V19C10 17.8 7 17.5 4 18.5V5.5Z" fill="#FAF2DF" stroke="#7A5130" strokeWidth="1.5" />
          <path d="M20 5.5C17 4.5 14 5 12 6.5V19C14 17.8 17 17.5 20 18.5V5.5Z" fill="#F2E4C8" stroke="#7A5130" strokeWidth="1.5" />
        </svg>
      );
    case 'music':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M9 17V6L19 4.5V15.5" stroke="#3F4778" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="7" cy="17.5" r="2.5" fill="#74A9C4" stroke="#3F4778" strokeWidth="1.4" />
          <circle cx="17" cy="16" r="2.5" fill="#74A9C4" stroke="#3F4778" strokeWidth="1.4" />
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="12" r="5" fill="#F2C864" stroke="#B4692A" strokeWidth="1.5" />
          <path d="M12 2.5V4.5M12 19.5V21.5M2.5 12H4.5M19.5 12H21.5M5.2 5.2L6.6 6.6M17.4 17.4L18.8 18.8M18.8 5.2L17.4 6.6M6.6 17.4L5.2 18.8" stroke="#B4692A" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'cloud_rain':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M6.5 14.5H17.5C19.4 14.5 20.8 13 20.8 11.2C20.8 9.5 19.5 8 17.8 7.8C17 5.5 14.7 4 12.2 4C9.2 4 6.8 6.3 6.5 9.2C4.7 9.6 3.5 11.1 3.5 12.8C3.5 13.8 4.4 14.5 6.5 14.5Z" fill="#E3EDF2" stroke="#4D88A8" strokeWidth="1.5" />
          <path d="M8.5 17.2L7.5 19.8M12.5 17.2L11.5 19.8M16.5 17.2L15.5 19.8" stroke="#2E6F8E" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'rainbow':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 17A8 8 0 0 1 20 17" stroke="#D96B66" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M6.5 17A5.5 5.5 0 0 1 17.5 17" stroke="#E3AA43" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M9 17A3 3 0 0 1 15 17" stroke="#77B18C" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M12 2.4L4.2 5.3V11.2C4.2 16.5 7.6 21.2 12 22.7C16.4 21.2 19.8 16.5 19.8 11.2V5.3L12 2.4Z" fill="#F5DCD9" stroke="#C85A54" strokeWidth="1.6" />
          <path d="M12 7.2C12 7.2 9.2 9.6 9.2 12C9.2 13.9 10.6 15.3 12 16.8C13.4 15.3 14.8 13.9 14.8 12C14.8 9.6 12 7.2 12 7.2Z" fill="#C85A54" />
        </svg>
      );
    case 'puzzle':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 11H7C7 9.5 8.5 8 10 8C11.5 8 13 9.5 13 11H16V14C14.5 14 13 15.5 13 17C13 18.5 14.5 20 16 20H4V11Z" fill="#B8D4E3" stroke="#2E6F8E" strokeWidth="1.4" />
          <path d="M16 11V4H9C9 5.5 7.5 7 6 7C4.5 7 3 5.5 3 4H20V11H16Z" fill="#F6D87A" stroke="#B4692A" strokeWidth="1.4" />
        </svg>
      );
    case 'boat':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M3 16L5 20H19L21 16H3Z" fill="#9B643D" stroke="#5A3921" strokeWidth="1.4" />
          <line x1="12" y1="16" x2="12" y2="4" stroke="#5A3921" strokeWidth="1.8" />
          <polygon points="12,5 19,13 12,13" fill="#F5D76E" stroke="#B4692A" strokeWidth="1.2" />
          <polygon points="11,6 5,13 11,13" fill="#FCF9F2" stroke="#2E6F8E" strokeWidth="1.2" />
        </svg>
      );
    case 'tree':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="9" r="5.8" fill="#5D9975" stroke="#2F6B58" strokeWidth="1.4" />
          <circle cx="8" cy="11" r="4.2" fill="#77B18C" />
          <circle cx="16" cy="11" r="4.2" fill="#77B18C" />
          <rect x="10.6" y="14" width="2.8" height="7" rx="1" fill="#7A5130" />
        </svg>
      );
    case 'frog':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <ellipse cx="12" cy="14" rx="8" ry="6" fill="#82BA91" stroke="#2F6B58" strokeWidth="1.4" />
          <circle cx="8" cy="8" r="3.4" fill="#82BA91" stroke="#2F6B58" strokeWidth="1.2" />
          <circle cx="16" cy="8" r="3.4" fill="#82BA91" stroke="#2F6B58" strokeWidth="1.2" />
          <circle cx="8" cy="8" r="1.3" fill="#2B2118" />
          <circle cx="16" cy="8" r="1.3" fill="#2B2118" />
          <path d="M8.5 14 Q12 16.8 15.5 14" stroke="#1E4D3E" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'rabbit':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <ellipse cx="12" cy="15" rx="6.8" ry="5.8" fill="#FAF6EE" stroke="#9D8D7B" strokeWidth="1.4" />
          <ellipse cx="9" cy="6.2" rx="2" ry="4.8" fill="#FAF6EE" stroke="#9D8D7B" strokeWidth="1.2" />
          <ellipse cx="15" cy="6.2" rx="2" ry="4.8" fill="#FAF6EE" stroke="#9D8D7B" strokeWidth="1.2" />
          <circle cx="10" cy="14" r="1" fill="#3D2C1E" />
          <circle cx="14" cy="14" r="1" fill="#3D2C1E" />
          <circle cx="12" cy="16" r="1" fill="#DF7E79" />
        </svg>
      );
    case 'kite':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <polygon points="12,2.2 18,10 12,17.8 6,10" fill="#F2C864" stroke="#B4692A" strokeWidth="1.4" />
          <line x1="12" y1="2.2" x2="12" y2="17.8" stroke="#B4692A" strokeWidth="1.2" />
          <line x1="6" y1="10" x2="18" y2="10" stroke="#B4692A" strokeWidth="1.2" />
          <path d="M12 17.8 Q14 20.5 16 22" stroke="#C85A54" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'mountain':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <polygon points="12,4 2,20 22,20" fill="#9AAEB8" stroke="#4D6673" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="12,4 9,9 12,8 15,9" fill="#FCF9F2" />
        </svg>
      );
    case 'water_drop':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M12 3.2 C12 3.2 6.2 10.5 6.2 15 A 5.8 5.8 0 0 0 17.8 15 C17.8 10.5 12 3.2 12 3.2 Z" fill="#88BDD6" stroke="#2E6F8E" strokeWidth="1.4" />
          <circle cx="9.6" cy="15" r="1.4" fill="#FCF9F2" opacity="0.85" />
        </svg>
      );
    case 'cherry_blossom':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="12" r="2.4" fill="#F5D76E" stroke="#B4692A" strokeWidth="1" />
          <path d="M12 9.5 C11 6 13 6 12 9.5 M14.5 12 C18 11 18 13 14.5 12 M12 14.5 C13 18 11 18 12 14.5 M9.5 12 C6 13 6 11 9.5 12" stroke="#DF7E79" strokeWidth="4.2" strokeLinecap="round" />
        </svg>
      );
    case 'rocket':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M12 2.4C8.2 6.2 8.2 13 8.2 16.8L12 15L15.8 16.8C15.8 13 15.8 6.2 12 2.4Z" fill="#88BDD6" stroke="#2E6F8E" strokeWidth="1.4" />
          <circle cx="12" cy="8.2" r="1.9" fill="#FAF0B8" />
          <polygon points="8.2,14 4.4,17 8.2,17" fill="#DF7E79" />
          <polygon points="15.8,14 19.6,17 15.8,17" fill="#DF7E79" />
          <polygon points="12,16.8 10.2,20.8 12,19.8 13.8,20.8" fill="#D99B38" />
        </svg>
      );
    case 'acorn':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M6.2 10.2 C6.2 16 12 20.8 12 20.8 C12 20.8 17.8 16 17.8 10.2 Z" fill="#C98B3A" stroke="#7A5130" strokeWidth="1.4" />
          <path d="M4.2 10.2 Q12 5.4 19.8 10.2 Z" fill="#7A5130" stroke="#4F331E" strokeWidth="1.4" />
          <line x1="12" y1="5.4" x2="12" y2="2.4" stroke="#4F331E" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'blocks':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <rect x="3" y="13" width="8" height="8" rx="2" fill="#88BDD6" stroke="#2E6F8E" strokeWidth="1.4" />
          <rect x="13" y="13" width="8" height="8" rx="2" fill="#E3AA43" stroke="#9B6423" strokeWidth="1.4" />
          <rect x="8" y="4" width="8" height="8" rx="2" fill="#82BA91" stroke="#2F6B58" strokeWidth="1.4" />
        </svg>
      );
    case 'antlers':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M7.2 19 L6.2 7.2 M6.2 13 L2.4 10 M6.2 9 L4.2 6" stroke="#7A5130" strokeWidth="2" strokeLinecap="round" />
          <path d="M16.8 19 L17.8 7.2 M17.8 13 L21.6 10 M17.8 9 L19.8 6" stroke="#7A5130" strokeWidth="2" strokeLinecap="round" />
          <circle cx="2.4" cy="10" r="1.5" fill="#DF7E79" />
          <circle cx="21.6" cy="10" r="1.5" fill="#DF7E79" />
        </svg>
      );
    case 'owl_feather':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M19 3C10 5 4 13 4 21C7 20 15 16 19 3Z" fill="#9DA3C7" stroke="#3F4778" strokeWidth="1.4" />
          <line x1="4" y1="21" x2="15" y2="10" stroke="#2B3157" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
};

/**
 * 消除全系统跨平台 Unicode 缺失导致豆腐块的通用绘本微图标替换器
 */
export const ZeroTofuIcon: React.FC<{
  glyphOrName: string;
  className?: string;
}> = ({ glyphOrName, className = 'w-4 h-4 inline-block align-middle' }) => {
  const map: Record<string, IslandUiIconName> = {
    '🎨': 'palette',
    '⚽': 'interactive_games',
    '🌲': 'tree',
    '🧩': 'puzzle',
    '⭐': 'star',
    '✨': 'sparkles',
    '🏡': 'mom_home',
    '🌱': 'sprout',
    '🌸': 'cherry_blossom',
    '🚀': 'rocket',
    '💡': 'lightbulb',
    '🔎': 'magnifier',
    '🔍': 'magnifier',
    '⚖️': 'scales',
    '🐸': 'frog',
    '🐰': 'rabbit',
    '⛰️': 'mountain',
    '💧': 'water_drop',
    '❤️': 'heart',
    '🛡️': 'shield',
    '⛵': 'boat',
    '🪁': 'kite',
    '🐿️': 'acorn',
    '🦦': 'blocks',
    '🦝': 'magnifier',
    '🦌': 'antlers',
  };

  const matched = map[glyphOrName] || (glyphOrName as IslandUiIconName);
  return <IslandUiIconSvg name={matched} className={className} />;
};
