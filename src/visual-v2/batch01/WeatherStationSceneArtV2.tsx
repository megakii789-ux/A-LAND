import React from 'react';
import { WeatherType } from '../../types';
import { LivingStorybookStageOverlay } from '../LivingStorybookStageOverlay';

interface WeatherStationSceneArtV2Props {
  step: 'camera' | 'select' | 'heavyHolding';
  selectedPrimary: WeatherType;
  selectedSecondary: WeatherType | null;
  allowDualWeather: boolean;
  intensity: number;
  bodySensations: string[];
  onSelectPrimary: (weather: WeatherType) => void;
  onToggleBodySensation: (label: string) => void;
  showHotspots?: boolean;
}

export const V2_HOTSPOTS: Array<{
  type: WeatherType;
  label: string;
  emoji: string;
  shortDesc: string;
  cropPos: string;
  activeClass: string;
}> = [
  {
    type: 'sunny',
    label: '晴天',
    emoji: '☀️',
    shortDesc: '暖洋洋',
    cropPos: '40% 47%',
    activeClass:
      'bg-[#F8F0DF] border-[#CFA66B] text-[#5A3F1B] ring-3 ring-[#CFA66B]/60 shadow-md -translate-y-0.5',
  },
  {
    type: 'cloudy',
    label: '阴天',
    emoji: '☁️',
    shortDesc: '小心事',
    cropPos: '32% 58%',
    activeClass:
      'bg-[#EAF1F5] border-[#8AAEC3] text-[#234358] ring-3 ring-[#8AAEC3]/60 shadow-md -translate-y-0.5',
  },
  {
    type: 'rainy',
    label: '雨天',
    emoji: '🌧️',
    shortDesc: '湿漉漉',
    cropPos: '40% 62%',
    activeClass:
      'bg-[#EAF1F5] border-[#5D8CA8] text-[#1E3B4D] ring-3 ring-[#8AAEC3]/70 shadow-md -translate-y-0.5',
  },
  {
    type: 'stormy',
    label: '雷雨',
    emoji: '⛈️',
    shortDesc: '轰隆隆',
    cropPos: '76% 56%',
    activeClass:
      'bg-[#ECEFF6] border-[#96A1C7] text-[#2C365C] ring-3 ring-[#96A1C7]/70 shadow-md -translate-y-0.5',
  },
  {
    type: 'foggy',
    label: '雾天',
    emoji: '🌫️',
    shortDesc: '白茫茫',
    cropPos: '67% 61%',
    activeClass:
      'bg-[#EBF2EA] border-[#8EB296] text-[#254A33] ring-3 ring-[#8EB296]/70 shadow-md -translate-y-0.5',
  },
  {
    type: 'opt_out',
    label: '我不想选',
    emoji: '🤫',
    shortDesc: '安静待会',
    cropPos: '60% 49%',
    activeClass:
      'bg-[#F6ECE8] border-[#C98E80] text-[#6D342B] ring-3 ring-[#C98E80]/70 shadow-md -translate-y-0.5',
  },
];

function weatherBackplateUrl(weather: WeatherType, size: 'desktop' | 'mobile' = 'desktop'): string {
  return `/visual-v2/batch01r-art/scenes/weather_${weather}_backplate_${size}.webp`;
}

function weatherActorUrl(weather: WeatherType, mobile = false): string {
  return mobile
    ? `/visual-v2/batch01r-art/layers/weather_actor_${weather}_mobile_rgba.png`
    : `/visual-v2/batch01r-art/layers/weather_actor_${weather}_rgba.png`;
}

function weatherFrontUrl(weather: WeatherType): string {
  return `/visual-v2/batch01r-art/layers/weather_front_${weather}_desktop.webp`;
}

const SKY_BACKDROP_BY_WEATHER: Record<
  WeatherType,
  {
    tint: string;
    caption: string;
  }
> = {
  sunny: {
    tint: 'radial-gradient(circle at 42% 45%, rgba(250, 232, 178, 0.28) 0%, transparent 65%)',
    caption: '☀️ 暖洋洋的太阳光球亮起，树屋观象台洒满金光，心里亮堂堂的',
  },
  cloudy: {
    tint: 'radial-gradient(circle at 33% 56%, rgba(198, 222, 236, 0.28) 0%, transparent 65%)',
    caption: '☁️ 软绵绵的云朵光球轻轻飘，有一点小心事也没关系',
  },
  rainy: {
    tint: 'radial-gradient(circle at 40% 60%, rgba(138, 174, 195, 0.28) 0%, transparent 65%)',
    caption: '🌧️ 雨滴光球淅沥沥，想哭或者难过的时候，观象台为你遮风挡雨',
  },
  stormy: {
    tint: 'radial-gradient(circle at 75% 55%, rgba(150, 161, 199, 0.30) 0%, transparent 65%)',
    caption: '⛈️ 雷云光球轰隆隆，生气或害怕时，我们先在安全的木屋里抱抱自己',
  },
  foggy: {
    tint: 'radial-gradient(circle at 67% 60%, rgba(142, 178, 150, 0.28) 0%, transparent 65%)',
    caption: '🌫️ 雾霭光球白茫茫，拿不定主意的时候，等云雾慢慢散开就好',
  },
  opt_out: {
    tint: 'radial-gradient(circle at 60% 48%, rgba(201, 142, 128, 0.26) 0%, transparent 65%)',
    caption: '🌈 今天不想选天气也完全没关系，彩虹玻璃球安静陪着你',
  },
};

export function renderWeatherHotspotGrid(
  selectedPrimary: WeatherType,
  onSelectPrimary: (weather: WeatherType) => void,
  compactCardHeightClass = 'h-16'
): React.ReactElement {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-2.5">
      {V2_HOTSPOTS.map((w) => {
        const isSelected = selectedPrimary === w.type;
        return (
          <button
            key={w.type}
            type="button"
            data-testid={`v2-weather-hotspot-${w.type}`}
            aria-pressed={isSelected}
            aria-label={`天气选择：${w.label}`}
            onClick={() => onSelectPrimary(w.type)}
            className={`group overflow-hidden rounded-[22px] border-1.5 min-h-[82px] flex flex-col items-center justify-between transition-all cursor-pointer qy-spring-bounce ${
              isSelected
                ? w.activeClass
                : 'qy-glass-wood hover:border-[#9A7B5C] text-[#2A2622] hover:-translate-y-0.5'
            }`}
          >
            <div
              aria-hidden="true"
              style={{
                backgroundImage: `url('${weatherBackplateUrl(w.type, 'mobile')}')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center center',
              }}
              className={`relative w-full ${compactCardHeightClass} border-b border-[#CBBBA0]/60 flex items-center justify-center overflow-hidden`}
            >
              <img
                src={weatherActorUrl(w.type, true)}
                alt=""
                className="w-11 h-11 object-contain drop-shadow-[0_3px_6px_rgba(42,38,34,0.22)] transition-transform duration-300 group-hover:scale-110"
              />
            </div>
            <div className="px-1.5 py-1.5 text-center w-full">
              <span className="text-xs sm:text-sm font-black block leading-tight text-[#2A2622] whitespace-nowrap">
                {w.emoji} {w.label}
              </span>
              <span className="text-xs font-bold text-[#6C6359] block mt-0.5">
                {w.shortDesc}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

/**
 * WeatherStationSceneArtV2 — Stage 11.3 / Wave 11 情绪天气站专属 2.5D 实景动态观象台
 * 真实切换 6 态窗外天气背板 (batch01r-art/scenes) + 前景木廊 + 天气精灵立绘
 */
export const WeatherStationSceneArtV2: React.FC<WeatherStationSceneArtV2Props> = ({
  step,
  selectedPrimary,
  onSelectPrimary,
  showHotspots = true,
}) => {
  const sky = SKY_BACKDROP_BY_WEATHER[selectedPrimary] || SKY_BACKDROP_BY_WEATHER.sunny;

  return (
    <div
      data-testid="v2-weather-scene-art"
      data-step={step}
      data-weather={selectedPrimary}
      className="qy-storybook-parchment qy-glass-wood rounded-[28px] p-3 sm:p-4 space-y-3 text-[#2A2622]"
    >
      {/* 2.5D 树屋琉璃观象台：动态窗景背板 + 气象精灵 + 木廊画框 */}
      <div className="relative aspect-[16/9] max-h-60 w-full rounded-[22px] overflow-hidden border-1.5 border-[#CBBBA0]/85 shadow-md bg-[#EAF1F5]">
        <div
          data-testid="v2-weather-dynamic-backplate"
          aria-hidden="true"
          style={{
            backgroundImage: `url('${weatherBackplateUrl(selectedPrimary, 'desktop')}')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center center',
          }}
          className="absolute inset-0 qy-scene-breathe transition-all duration-500"
        />
        <div
          aria-hidden="true"
          style={{
            backgroundImage: `url('${weatherFrontUrl(selectedPrimary)}')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center bottom',
            opacity: 0.72,
          }}
          className="absolute inset-0 pointer-events-none"
        />
        <img
          src={weatherActorUrl(selectedPrimary)}
          alt=""
          aria-hidden="true"
          data-testid="v2-weather-actor-sprite"
          className="pointer-events-none select-none absolute right-4 sm:right-6 bottom-9 sm:bottom-10 w-16 h-16 sm:w-24 sm:h-24 md:w-28 md:h-28 object-contain drop-shadow-[0_10px_18px_rgba(42,38,34,0.22)] z-15 transition-all duration-500"
        />
        <div
          aria-hidden="true"
          style={{ background: sky.tint }}
          className="absolute inset-0 pointer-events-none transition-all duration-500 z-10"
        />
        <LivingStorybookStageOverlay theme="weather_observatory" mode="ambient-only" />
        <div className="absolute bottom-2.5 left-3.5 right-3.5 z-25 px-4 py-1.5 rounded-full qy-glass-wood border border-[#CFA66B]/80 text-xs sm:text-sm font-black text-[#2A2622] text-center truncate shadow-sm">
          {sky.caption}
        </div>
      </div>

      {showHotspots && renderWeatherHotspotGrid(selectedPrimary, onSelectPrimary)}
    </div>
  );
};
