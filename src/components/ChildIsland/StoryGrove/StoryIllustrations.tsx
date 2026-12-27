import React from 'react';
import { LivingStorybookStageOverlay } from '../../../visual-v2/LivingStorybookStageOverlay';
import { CompanionStagePresence, useReducedMotionFlag } from '../../common/StorybookStageShell';

/**
 * 晴雨小岛 · Wave 18/24 全场景 2.5D 水彩绘本立体舞台与伙伴连续陪伴插画板
 * 全部装饰层默认启用 mode="ambient-only"（清零顶栏无字浮动胶囊），
 * 外层 .qy-3d-diorama-stage + .qy-3d-book-stack 与内层未裁切 .qy-3d-diorama-plane 物理分离，
 * 底部说明统一采用流式 flex-wrap 棉纸图注栏 + <CompanionStagePresence />，零 SVG 文字节点。
 */

export const IslandPanoramaIllustration: React.FC<{
  className?: string;
  showCompanion?: boolean;
}> = ({ className = 'w-full h-auto', showCompanion = true }) => {
  const reducedMotion = useReducedMotionFlag();
  return (
    <div
      data-testid="v2-panorama-scene-plate"
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-paper-fiber qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[24px] overflow-hidden border-2 border-[var(--qy-ochre-border)] bg-[#FAF7F0] shadow-lg"
    >
      <div className={`qy-3d-diorama-plane relative aspect-[16/9] min-h-[170px] ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div
            aria-hidden="true"
            style={{
              backgroundImage: "url('/visual-v2/scene-stage/island_map_desktop_16_9.webp')",
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
            }}
            className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
          />
          <div aria-hidden="true" className="qy-stage-vignette pointer-events-none absolute inset-0 z-5" />
          <LivingStorybookStageOverlay theme="island_panoramic" compact={true} mode="ambient-only" />
        </div>
      </div>
      <div className="qy-3d-foreground flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--qy-ochre-border)]/55 bg-[#FAF7F0] px-3 py-2 text-xs font-black text-[#3D2C1E] min-w-0">
        <span className="px-2.5 py-0.5 rounded-full bg-[#F5EFE4] border border-[var(--qy-ochre-border)]/75 text-[#5A3F1B]">
          🏝️ 晴雨小岛全景绘本海湾
        </span>
        <span className="px-2.5 py-0.5 rounded-full bg-[#EBF2EA] border border-[var(--qy-moss-border)]/75 text-[#254A33]">
          🌿 按自己的节奏逛逛每座树屋与小桥
        </span>
      </div>
      {showCompanion && (
        <div className="px-2.5 pb-2.5 pt-1 bg-[#FAF7F0]">
          <CompanionStagePresence
            sceneKey="plate-island-panorama"
            mood="idle"
            compact={true}
            bubbleText="小岛上的每一处角落都为你敞开，想先去哪里看看都可以。"
          />
        </div>
      )}
    </div>
  );
};

export const OwlCompanionIllustration: React.FC<{ className?: string }> = ({
  className = 'w-16 h-16',
}) => (
  <div
    aria-hidden="true"
    style={{
      backgroundImage: "url('/visual-v2/scene-stage/scene_four_companions.webp')",
      backgroundSize: '320%',
      backgroundPosition: '28% 58%',
    }}
    className={`rounded-full border-2 border-[var(--qy-ochre-border)] shadow-md overflow-hidden shrink-0 ${className}`}
  />
);

/**
 * 故事林 ·《一只水杯》专属 2.5D 古树洞书屋与高低木凳多视角动态绘本剧场
 */
export const CupScaleInteractiveIllustration: React.FC<{
  perspective?: 'neutral' | 'squirrel' | 'elephant';
  className?: string;
  showCompanion?: boolean;
}> = ({ perspective = 'neutral', className = 'w-full h-auto', showCompanion = true }) => {
  const reducedMotion = useReducedMotionFlag();
  return (
    <div
      data-testid="v2-story-grove-scene-plate"
      data-perspective={perspective}
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-paper-fiber qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[26px] overflow-hidden border-2 border-[var(--qy-ochre-border)] bg-[#FAF7F0] shadow-lg"
    >
      <div className={`qy-3d-diorama-plane relative aspect-[16/9] min-h-[168px] ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div
            aria-hidden="true"
            style={{
              backgroundImage: "url('/visual-v2/scene-stage/scene_story_grove.webp')",
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
            }}
            className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
          />
          <div aria-hidden="true" className="qy-stage-vignette pointer-events-none absolute inset-0 z-5" />
          <LivingStorybookStageOverlay theme="story_grove" compact={true} mode="ambient-only" />
        </div>
      </div>

      {/* 流式双视角纸签栏：移出画框避免窄屏遮挡主体 */}
      <div className="qy-3d-foreground flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--qy-ochre-border)]/60 bg-[#FAF7F0] px-3 py-2 text-xs font-black min-w-0">
        <span
          className={`px-2.5 py-1 rounded-full border-2 transition-colors motion-reduce:transition-none ${
            perspective === 'squirrel'
              ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)] shadow-2xs'
              : 'bg-[#F5EFE4] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]/70'
          }`}
        >
          🐿️ 小松鼠矮木凳视角：比小积木高得多
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#F5EFE4] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)]/75">
          ☕ 桌心蓝水杯：高 10 厘米（2格高不变）
        </span>
        <span
          className={`px-2.5 py-1 rounded-full border-2 transition-colors motion-reduce:transition-none ${
            perspective === 'elephant'
              ? 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)] shadow-2xs'
              : 'bg-[#F5EFE4] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]/70'
          }`}
        >
          🐘 小象高木凳视角：比大水桶矮得多
        </span>
      </div>

      {showCompanion && (
        <div className="px-2.5 pb-2.5 pt-1 bg-[#FAF7F0]">
          <CompanionStagePresence
            sceneKey="plate-story-cup-scale"
            mood={perspective === 'neutral' ? 'listening' : 'thinking'}
            compact={true}
            bubbleText="同一只蓝水杯一点没变，站到小积木和大水桶旁边看看有什么不同吧。"
          />
        </div>
      )}
    </div>
  );
};

export const RainWeatherIllustration: React.FC<{
  focusSide?: 'both' | 'frog' | 'rabbit';
  className?: string;
  showCompanion?: boolean;
}> = ({ focusSide = 'both', className = 'w-full h-auto', showCompanion = true }) => {
  const reducedMotion = useReducedMotionFlag();
  return (
    <div
      data-testid="v2-story-rain-scene-plate"
      data-focus-side={focusSide}
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-paper-fiber qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[26px] overflow-hidden border-2 border-[var(--qy-moss-border)] bg-[#FAF7F0] shadow-lg"
    >
      <div className={`qy-3d-diorama-plane relative aspect-[16/9] min-h-[164px] ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div
            aria-hidden="true"
            style={{
              backgroundImage: "url('/visual-v2/scene-stage/scene_story_grove.webp')",
              backgroundSize: 'cover',
              backgroundPosition: 'center 38%',
            }}
            className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
          />
          <div aria-hidden="true" className="qy-stage-vignette pointer-events-none absolute inset-0 z-5" />
          <LivingStorybookStageOverlay theme="story_grove" compact={true} mode="ambient-only" />
        </div>
      </div>

      <div className="qy-3d-foreground flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--qy-moss-border)]/60 bg-[#FAF7F0] px-3 py-2 text-xs font-black min-w-0">
        <span
          className={`px-2.5 py-1 rounded-full border-2 transition-colors motion-reduce:transition-none ${
            focusSide === 'frog'
              ? 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)] shadow-2xs'
              : 'bg-[#F5EFE4] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)]/70'
          }`}
        >
          🐸 小青蛙呱呱：池塘接满雨水真欢喜
        </span>
        <span
          className={`px-2.5 py-1 rounded-full border-2 transition-colors motion-reduce:transition-none ${
            focusSide === 'rabbit'
              ? 'bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border-[var(--qy-hibiscus-border)] shadow-2xs'
              : 'bg-[#F5EFE4] text-[var(--qy-hibiscus-ink)] border-[var(--qy-hibiscus-border)]/70'
          }`}
        >
          🐰 小兔提莫：纸风筝怕湿收在木廊下
        </span>
      </div>

      {showCompanion && (
        <div className="px-2.5 pb-2.5 pt-1 bg-[#FAF7F0]">
          <CompanionStagePresence
            sceneKey="plate-story-rain-weather"
            mood="listening"
            compact={true}
            bubbleText="同一场雨落下，荷塘边和木廊檐下有着不一样的心情，两边的感受都很真实。"
          />
        </div>
      )}
    </div>
  );
};

const BADGE_SCENE_BY_TYPE: Record<
  'weather' | 'story' | 'detective' | 'courage' | 'bridge' | 'starlight' | 'calm' | 'cabin' | 'breaker',
  string
> = {
  weather: '/visual-v2/scene-stage/scene_weather_station.webp',
  story: '/visual-v2/scene-stage/scene_story_grove.webp',
  detective: '/visual-v2/scene-stage/scene_thought_detective.webp',
  courage: '/visual-v2/scene-stage/scene_courage_house.webp',
  bridge: '/visual-v2/scene-stage/scene_two_homes_bridge.webp',
  breaker: '/visual-v2/scene-stage/scene_difficulty_breaker.webp',
  starlight: '/visual-v2/scene-stage/scene_starlight_cabin.webp',
  cabin: '/visual-v2/scene-stage/scene_starlight_cabin.webp',
  calm: '/visual-v2/scene-stage/scene_calm_corner.webp',
};

export const LocationBadgeIllustration: React.FC<{
  type:
    | 'weather'
    | 'story'
    | 'detective'
    | 'courage'
    | 'bridge'
    | 'starlight'
    | 'calm'
    | 'cabin'
    | 'breaker';
  className?: string;
}> = ({ type, className = 'w-12 h-12' }) => {
  const sceneUrl = BADGE_SCENE_BY_TYPE[type] || BADGE_SCENE_BY_TYPE.calm;
  return (
    <div
      data-testid={`v2-location-badge-${type}`}
      aria-hidden="true"
      style={{
        backgroundImage: `url('${sceneUrl}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center center',
      }}
      className={`rounded-2xl border-2 border-[var(--qy-ochre-border)] shadow-sm overflow-hidden ${className}`}
    />
  );
};

/**
 * 勇气小屋 · 专属 2.5D 玫瑰彩窗壁炉木屋、三块发光表达积木与秘密信件木邮筒动态剧场
 */
export const CourageShieldIllustration: React.FC<{
  className?: string;
  showCompanion?: boolean;
}> = ({ className = 'w-full h-auto', showCompanion = true }) => {
  const reducedMotion = useReducedMotionFlag();
  return (
    <div
      data-testid="v2-courage-house-scene-plate"
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-paper-fiber qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[26px] overflow-hidden border-1.5 border-[#C98E80]/85 bg-[#FAF7F0] shadow-md"
    >
      <div className={`qy-3d-diorama-plane relative aspect-[16/9] min-h-[168px] ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div
            aria-hidden="true"
            style={{
              backgroundImage: "url('/visual-v2/scene-stage/scene_courage_house.webp')",
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
            }}
            className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
          />
          <div aria-hidden="true" className="qy-stage-vignette pointer-events-none absolute inset-0 z-5" />
          <LivingStorybookStageOverlay theme="courage_house" compact={true} mode="ambient-only" />
        </div>
      </div>
      <div className="qy-3d-foreground flex flex-wrap items-center justify-between gap-1.5 border-t border-[#C98E80]/55 bg-[#FAF7F0] px-3 py-2 text-xs font-black text-[#6D342B] min-w-0">
        <span className="px-2.5 py-1 rounded-full bg-[#F6ECE8] border border-[#C98E80]/80 text-[#6D342B]">
          🛡️ 我有权温和说“不” · 保护自己的身体与心
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#F5EFE4] border border-[#CFA66B]/80 text-[#5A3F1B]">
          💌 感受积木 + 事实积木 + 需要积木
        </span>
      </div>
      {showCompanion && (
        <div className="px-2.5 pb-2.5 pt-1 bg-[#FAF7F0]">
          <CompanionStagePresence
            sceneKey="plate-courage-house"
            mood="comforting"
            compact={true}
            bubbleText="有不舒服或想说的话都可以慢慢拼出来，不想说的时候也可以先休息。"
          />
        </div>
      )}
    </div>
  );
};

/**
 * 星光木屋 · 专属 2.5D 树顶星夜阁楼、发光许愿星瓶、星光脚印与强项花园嫩芽动态剧场
 */
export const StarlightPuzzleIllustration: React.FC<{
  className?: string;
  showCompanion?: boolean;
}> = ({ className = 'w-full h-auto', showCompanion = true }) => {
  const reducedMotion = useReducedMotionFlag();
  return (
    <div
      data-testid="v2-starlight-cabin-scene-plate"
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-paper-fiber qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[26px] overflow-hidden border-1.5 border-[#96A1C7]/85 bg-[#FAF7F0] shadow-md"
    >
      <div className={`qy-3d-diorama-plane relative aspect-[16/9] min-h-[168px] ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div
            aria-hidden="true"
            style={{
              backgroundImage: "url('/visual-v2/scene-stage/scene_starlight_cabin.webp')",
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
            }}
            className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
          />
          <div aria-hidden="true" className="qy-stage-vignette pointer-events-none absolute inset-0 z-5" />
          <LivingStorybookStageOverlay theme="starlight_loft" compact={true} mode="ambient-only" />
        </div>
      </div>
      <div className="qy-3d-foreground flex flex-wrap items-center justify-between gap-1.5 border-t border-[#96A1C7]/55 bg-[#FAF7F0] px-3 py-2 text-xs font-black text-[#2C365C] min-w-0">
        <span className="px-2.5 py-1 rounded-full bg-[#F5EFE4] border border-[#CFA66B]/80 text-[#5A3F1B]">
          ⭐ 我的爱好 · 我的强项 · 温暖陪伴 · 正在长大
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#ECEFF6] border border-[#96A1C7]/80 text-[#2C365C]">
          爱好、善良与勇气 · 每一块都在点亮闪闪发光的你
        </span>
      </div>
      {showCompanion && (
        <div className="px-2.5 pb-2.5 pt-1 bg-[#FAF7F0]">
          <CompanionStagePresence
            sceneKey="plate-starlight-cabin"
            mood="cheering"
            compact={true}
            bubbleText="每一颗小星光都记录着你身上独一无二的闪光点，我们一起点亮它吧。"
          />
        </div>
      )}
    </div>
  );
};

/**
 * 双向小桥 · 专属 2.5D 溪流鲜花木拱桥、双岸温暖小屋与儿童安心小背包动态剧场
 */
export const TwoHomesBridgeCardIllustration: React.FC<{
  className?: string;
  showCompanion?: boolean;
}> = ({ className = 'w-full h-auto', showCompanion = true }) => {
  const reducedMotion = useReducedMotionFlag();
  return (
    <div
      data-testid="v2-two-homes-bridge-scene-plate"
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-paper-fiber qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[26px] overflow-hidden border-1.5 border-[#8AAEC3]/85 bg-[#FAF7F0] shadow-md"
    >
      <div className={`qy-3d-diorama-plane relative aspect-[16/9] min-h-[164px] ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div
            aria-hidden="true"
            style={{
              backgroundImage: "url('/visual-v2/scene-stage/scene_two_homes_bridge.webp')",
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
            }}
            className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
          />
          <div aria-hidden="true" className="qy-stage-vignette pointer-events-none absolute inset-0 z-5" />
          <LivingStorybookStageOverlay theme="empathy_bridge" compact={true} mode="ambient-only" />
        </div>
      </div>
      <div className="qy-3d-foreground flex flex-wrap items-center justify-between gap-1.5 border-t border-[#8AAEC3]/55 bg-[#FAF7F0] px-3 py-2 text-xs font-black text-[#2A2622] min-w-0">
        <span className="px-2.5 py-1 rounded-full bg-[#F6ECE8] border border-[#C98E80]/80 text-[#6D342B]">
          🏡 左岸花园暖屋
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#F5EFE4] border border-[#CFA66B]/80 text-[#5A3F1B]">
          🌉 牵挂与温暖 · 安心往来
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#EAF1F5] border border-[#8AAEC3]/80 text-[#234358]">
          ⛵ 右岸海湾暖屋
        </span>
      </div>
      {showCompanion && (
        <div className="px-2.5 pb-2.5 pt-1 bg-[#FAF7F0]">
          <CompanionStagePresence
            sceneKey="plate-two-homes-bridge"
            mood="comforting"
            compact={true}
            bubbleText="不管去哪里小住还是在家里，小背包里的安心陪伴都会一直跟着你。"
          />
        </div>
      )}
    </div>
  );
};

export const WeatherSunCloudIllustration: React.FC<{
  className?: string;
  showCompanion?: boolean;
}> = ({ className = 'w-full h-auto', showCompanion = true }) => {
  const reducedMotion = useReducedMotionFlag();
  return (
    <div
      data-testid="v2-weather-sun-cloud-plate"
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-paper-fiber qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[26px] overflow-hidden border-1.5 border-[#8AAEC3]/85 bg-[#FAF7F0] shadow-md"
    >
      <div className={`qy-3d-diorama-plane relative aspect-[16/9] min-h-[156px] ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div
            aria-hidden="true"
            style={{
              backgroundImage: "url('/visual-v2/scene-stage/scene_weather_station.webp')",
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
            }}
            className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
          />
          <div aria-hidden="true" className="qy-stage-vignette pointer-events-none absolute inset-0 z-5" />
          <LivingStorybookStageOverlay theme="weather_observatory" compact={true} mode="ambient-only" />
        </div>
      </div>
      <div className="qy-3d-foreground flex flex-wrap items-center justify-center gap-1.5 border-t border-[#8AAEC3]/55 bg-[#FAF7F0] px-3 py-2 text-xs font-black text-[#2A2622] min-w-0">
        <span className="px-3 py-1 rounded-full bg-[#F5EFE4] border border-[#CFA66B]/80 text-[#5A3F1B]">
          ☀️ 无论晴天还是雨天，每种心情天气都可以被温柔看见
        </span>
      </div>
      {showCompanion && (
        <div className="px-2.5 pb-2.5 pt-1 bg-[#FAF7F0]">
          <CompanionStagePresence
            sceneKey="plate-weather-station"
            mood="listening"
            compact={true}
            bubbleText="今天心里是暖阳还是小雨滴？不想选的时候，静静待一会儿也可以。"
          />
        </div>
      )}
    </div>
  );
};

export const DetectiveMagnifierIllustration: React.FC<{
  className?: string;
  showCompanion?: boolean;
}> = ({ className = 'w-full h-auto', showCompanion = true }) => {
  const reducedMotion = useReducedMotionFlag();
  return (
    <div
      data-testid="v2-detective-magnifier-plate"
      data-3d-stage="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-paper-fiber qy-3d-book-stack qy-3d-diorama-stage touch-pan-y flex flex-col w-full min-w-0 rounded-[26px] overflow-hidden border-1.5 border-[#CFA66B]/85 bg-[#FAF7F0] shadow-md"
    >
      <div className={`qy-3d-diorama-plane relative aspect-[16/9] min-h-[164px] ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div
            aria-hidden="true"
            style={{
              backgroundImage: "url('/visual-v2/scene-stage/scene_thought_detective.webp')",
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
            }}
            className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
          />
          <div aria-hidden="true" className="qy-stage-vignette pointer-events-none absolute inset-0 z-5" />
          <LivingStorybookStageOverlay theme="detective_telescope" compact={true} mode="ambient-only" />
        </div>
      </div>
      <div className="qy-3d-foreground flex flex-wrap items-center justify-center gap-1.5 border-t border-[#CFA66B]/55 bg-[#FAF7F0] px-3 py-2 text-xs font-black text-[#5A3F1B] min-w-0">
        <span className="px-3 py-1 rounded-full bg-[#F5EFE4] border border-[#CFA66B]/80 text-[#5A3F1B]">
          🔍 动动手找线索 · 脑海里的猜测不等于眼睛看到的事实
        </span>
      </div>
      {showCompanion && (
        <div className="px-2.5 pb-2.5 pt-1 bg-[#FAF7F0]">
          <CompanionStagePresence
            sceneKey="plate-thought-detective"
            mood="thinking"
            compact={true}
            bubbleText="拿起小放大镜慢慢看，我们一起把真正的线索和猜测分开。"
          />
        </div>
      )}
    </div>
  );
};
