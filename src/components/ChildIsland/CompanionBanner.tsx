import React, { useEffect, useState } from 'react';
import { Volume2, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ANIMAL_COMPANIONS, INTEREST_ACTIVITIES } from '../../domain/personalization';
import { speechNarrator, KaraokeSyncState, normalizeTextForTtsKey } from '../../utils/speech';
import { sounds } from '../../utils/sound';
import { CompanionAvatarSvg, InterestBadgeSvg } from './CompanionIcons';
import { tokens } from '../../design-system/tokens';
import { useReducedMotionFlag } from '../common/StorybookStageShell';
import {
  COMPANION_AURA_CLASS_MAP,
  COMPANION_SPECIES_MAP,
} from '../../domain/companions/CompanionIdentity';
import { COMPANION_PINYIN_LEXICON } from '../../domain/language/pinyinLexicon';
import {
  getProductExperienceMetrics,
  subscribeProductExperienceMetrics,
  CompanionSessionMemory,
} from '../../domain/cognitive/productExperienceMetrics';

import { getLatestLandmarkCompanionEcho, subscribeLandmarkCompanionEcho, type LandmarkCompanionEcho } from '../../domain/companions/companionEchoHelper';

type SessionMemory = CompanionSessionMemory | LandmarkCompanionEcho;

function latestSessionMemory(game: CompanionSessionMemory | null, landmark: LandmarkCompanionEcho | null): SessionMemory | null {
  if (!game) return landmark;
  if (!landmark) return game;
  return Date.parse(landmark.updatedAt) >= Date.parse(game.updatedAt) ? landmark : game;
}

interface Props {
  onSpeakGreeting?: () => void;
  onOpenSettings?: () => void;
}

const COMPANION_TONE_CLASSES: Record<string, { border: string; badge: string }> = {
  guoguo_squirrel: {
    border: 'border-[var(--qy-moss-border)]',
    badge: 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)]',
  },
  beibei_otter: {
    border: 'border-[var(--qy-twilight-border)]',
    badge: 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border border-[var(--qy-twilight-border)]',
  },
  tiantian_raccoon: {
    border: 'border-[var(--qy-ochre-border)]',
    badge: 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)]',
  },
  qiqi_deer: {
    border: 'border-[var(--qy-hibiscus-border)]',
    badge: 'bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border border-[var(--qy-hibiscus-border)]',
  },
};

/**
 * 伙伴问候与个性化伙伴横幅 (AG-04B / 声文并茂伴读增强版):
 * - 展示儿童自选的中性动物伙伴原创 SVG 形象 (果果/贝贝/天天/奇奇)
 * - 自动联动切换该伙伴专属的真实神经语音音色与 Web Audio 乐器调式
 * - 朗读问候语时支持毫秒级逐词高亮伴读 (Karaoke Highlighting) 与伙伴姿态切换
 * - Sprint 2: 记住孩子在当前会话中的具体选择（如社交边界表达或小船协商方案）
 * - 核心操作按钮符合 >= 56x56px 触控标准
 */
const WEATHER_WHISPER_MAP: Record<string, string> = {
  sunny: '☀️ 今天小岛阳光暖暖的，我们一起慢慢逛',
  cloudy: '☁️ 多云的时候也能慢慢看，不着急',
  rainy: '🌧️ 下雨天我也撑着伞陪着你',
  stormy: '⛈️ 打雷时先去平静角歇一会儿也可以',
  foggy: '🌫️ 起雾时我们一起拿放大镜慢慢看清',
  opt_out: '🌿 不想选天气也没关系，我一直在这里',
};

export const CompanionBanner: React.FC<Props> = ({ onOpenSettings }) => {
  const { personalization, isMuted, todayWeather } = useApp();
  const companion = ANIMAL_COMPANIONS[personalization.companionId] || ANIMAL_COMPANIONS.guoguo_squirrel;
  const companionPinyin = COMPANION_PINYIN_LEXICON[companion.id];
  const companionSpecies = COMPANION_SPECIES_MAP[companion.id] || companion.animal;
  const companionTone = COMPANION_TONE_CLASSES[companion.id] || COMPANION_TONE_CLASSES.guoguo_squirrel;
  const companionAuraClass = COMPANION_AURA_CLASS_MAP[companion.id] || COMPANION_AURA_CLASS_MAP.guoguo_squirrel;
  const interest = INTEREST_ACTIVITIES[personalization.primaryInterest] || INTEREST_ACTIVITIES.drawing;
  const hookReducedMotion = useReducedMotionFlag();
  const reducedMotion = Boolean(personalization?.accessibility?.reducedMotion || hookReducedMotion);
  const [sessionMemory, setSessionMemory] = useState<SessionMemory | null>(
    () => latestSessionMemory(getProductExperienceMetrics().latestCompanionMemory, getLatestLandmarkCompanionEcho())
  );

  useEffect(() => {
    let game = getProductExperienceMetrics().latestCompanionMemory;
    let landmark = getLatestLandmarkCompanionEcho();
    const refresh = () => setSessionMemory(latestSessionMemory(game, landmark));
    const unsubscribeGame = subscribeProductExperienceMetrics((m) => {
      game = m.latestCompanionMemory;
      refresh();
    });
    const unsubscribeLandmark = subscribeLandmarkCompanionEcho((echo) => {
      landmark = echo;
      refresh();
    });
    const wipe = () => { game = null; landmark = null; refresh(); };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('qy:caregiver-storage-wiped', wipe);
    refresh();
    return () => {
      unsubscribeGame();
      unsubscribeLandmark();
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('qy:caregiver-storage-wiped', wipe);
    };
  }, []);

  const greetingText = sessionMemory
    ? `你好呀！我是${companion.name}。${sessionMemory.companionReactionText}`
    : `你好呀！我是${companion.name}。${companion.greetingText}`;

  const [isSpeaking, setIsSpeaking] = useState<boolean>(speechNarrator.getSpeaking());
  const [karaoke, setKaraoke] = useState<KaraokeSyncState>(speechNarrator.getKaraokeState());

  // 自动将伙伴人设与静音状态同步至语音与声学引擎
  useEffect(() => {
    speechNarrator.syncWithCompanion(companion.id);
    speechNarrator.setVoiceEnabled(!isMuted && personalization.accessibility.voiceEnabled);
  }, [companion.id, isMuted, personalization.accessibility.voiceEnabled]);

  useEffect(() => {
    const unsubscribe = speechNarrator.subscribe(() => {
      setIsSpeaking(speechNarrator.getSpeaking());
      setKaraoke(speechNarrator.getKaraokeState());
    });
    return unsubscribe;
  }, []);

  const handleSpeak = (e?: React.MouseEvent) => {
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    if (isMuted) {
      return;
    }
    speechNarrator.speak(greetingText, undefined, undefined, {
      speakerId: companion.id,
      sceneId: 'island_home_companion',
    });
  };

  const isSpeakingThisGreeting =
    isSpeaking &&
    karaoke.tokens.length > 0 &&
    normalizeTextForTtsKey(karaoke.fullText) === normalizeTextForTtsKey(greetingText);

  const weatherWhisper = todayWeather?.calmingMethod
    ? `🫧 刚一起轻轻平复了呼吸，${companion.name}一直陪着你`
    : todayWeather?.primary
      ? WEATHER_WHISPER_MAP[todayWeather.primary] || null
      : null;

  return (
    <div
      data-testid="companion-banner"
      data-companion-id={companion.id}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className={`qy-storybook-parchment qy-3d-book-stack p-2 sm:p-3.5 md:p-4 rounded-2xl sm:rounded-3xl border-2 shadow-sm sm:shadow-md flex flex-col min-[560px]:flex-row min-[560px]:items-center justify-between gap-1 min-[560px]:gap-3 ${companionTone.border}`}
    >
      <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
        <button
          type="button"
          data-testid="companion-banner-avatar-btn"
          data-companion-id={companion.id}
          onClick={handleSpeak}
          className={`qy-3d-standee qy-3d-clay-pill relative w-14 h-14 sm:w-16 sm:h-16 min-w-[56px] min-h-[56px] rounded-2xl flex items-center justify-center border-2 cursor-pointer motion-reduce:transition-none shrink-0 p-1 focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none ${companionAuraClass} ${companionTone.border} ${
            isSpeaking
              ? reducedMotion
                ? 'ring-2 ring-[#CFA66B]'
                : 'ring-4 ring-[#E2B96F]/55'
              : ''
          }`}
          title={`点我听${companion.name}说话`}
          aria-label={`${companion.name}伙伴：点击朗读问候语`}
        >
          {isSpeaking && !reducedMotion && (
            <span
              data-testid="companion-speaking-breathing-ring"
              aria-hidden="true"
              className="absolute -inset-1 rounded-2xl border-2 border-[#CFA66B]/60 animate-pulse motion-reduce:animate-none pointer-events-none"
            />
          )}
          <CompanionAvatarSvg
            companionId={companion.id}
            className={`w-11 h-11 sm:w-14 sm:h-14 transition-transform duration-300 motion-reduce:transition-none ${
              isSpeakingThisGreeting && !reducedMotion
                ? 'scale-110 -rotate-3 motion-reduce:scale-100 motion-reduce:rotate-0'
                : ''
            }`}
          />
          <span
            className={`absolute -bottom-1 -right-1 w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[#FAF7F0] text-xs shadow-xs border-2 border-[#FAF7F0] transition-colors motion-reduce:transition-none ${
              isSpeakingThisGreeting
                ? reducedMotion
                  ? 'bg-[#B9893C]'
                  : 'bg-[#B9893C] animate-pulse motion-reduce:animate-none'
                : 'bg-[#3A6D8C]'
            }`}
          >
            <Volume2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </span>
        </button>

        <div className="min-w-0 flex-1">
          {companionPinyin ? (
            <span
              data-testid="companion-banner-pinyin"
              className="text-xs font-bold text-[var(--qy-ochre-ink)] tracking-wide block leading-none mb-0.5"
            >
              {companionPinyin.fullPinyin}
            </span>
          ) : null}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <h2
              data-testid="companion-banner-name"
              className="text-base sm:text-xl lg:text-2xl font-black text-[var(--qy-ink)] tracking-wide whitespace-nowrap"
            >
              {companion.name}在身边
            </h2>
            <span className={`text-xs font-bold px-2 sm:px-2.5 py-0.5 rounded-full shrink-0 ${companionTone.badge}`}>
              {companionSpecies} · 一直陪你
            </span>
            <span className="hidden min-[400px]:inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-[#F6F3EC] text-[var(--qy-pebble-ink)] border border-[var(--qy-pebble-border)] shrink-0">
              <InterestBadgeSvg interestId={interest.id} className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>{interest.label}</span>
            </span>
            {weatherWhisper ? (
              <span
                data-testid="companion-cross-scene-whisper"
                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--qy-paper-cream-0)] text-[var(--qy-pebble-ink)] border border-[var(--qy-pebble-border)] min-w-0 max-w-full break-words"
              >
                {weatherWhisper}
              </span>
            ) : null}
            {sessionMemory ? (
              <span
                data-testid="companion-session-memory"
                data-event-stage={sessionMemory.eventStage || 'COMPLETED_OBSERVED'}
                className={`inline-flex items-center gap-1 text-xs font-black px-2.5 py-0.5 rounded-xl border min-w-0 max-w-full break-words ${
                  sessionMemory.eventStage === 'ARRANGED_OR_STARTED'
                    ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
                    : 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)]'
                }`}
              >
                <span className="min-w-0 break-words">
                  {sessionMemory.eventStage === 'ARRANGED_OR_STARTED'
                    ? `⏳ 伙伴陪你尝试中：${sessionMemory.childChoiceSummary}`
                    : `🌟 伙伴记得：${sessionMemory.childChoiceSummary}`}
                </span>
              </span>
            ) : null}
          </div>

          {isSpeakingThisGreeting ? (
            <p
              data-testid="companion-karaoke-greeting"
              className="text-xs sm:text-base text-[var(--qy-ink)] mt-0.5 sm:mt-1 leading-snug sm:leading-relaxed font-medium"
            >
              {karaoke.tokens.map((tok, idx) => (
                <span
                  key={`${idx}-${tok.offsetMs}`}
                  className={`transition-colors duration-100 motion-reduce:transition-none rounded-md ${
                    tok.isActive
                      ? 'bg-[#E2B96F] text-[#2A2622] font-black px-1 py-0.5 shadow-2xs'
                      : tok.isPast
                      ? 'text-[var(--qy-ochre-ink)] font-bold'
                      : 'text-[var(--qy-pebble-ink)] font-medium'
                  }`}
                >
                  {tok.text}
                </span>
              ))}
            </p>
          ) : (
            <p
              data-testid="companion-greeting-text"
              className="text-xs sm:text-base text-[var(--qy-pebble-ink)] mt-0.5 sm:mt-1 leading-snug sm:leading-relaxed font-medium line-clamp-1 md:line-clamp-none"
            >
              {greetingText}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 min-[560px]:flex items-center min-[560px]:justify-end gap-2 w-full min-[560px]:w-auto shrink-0 pt-1 min-[560px]:pt-0 border-t min-[560px]:border-t-0 border-[var(--qy-pebble-border)]/45">
        <button
          type="button"
          onClick={handleSpeak}
          className={`${tokens.touchTarget.childMin} qy-3d-clay-pill px-3.5 rounded-2xl bg-[var(--qy-twilight-bg)] hover:bg-[#DCE8EE] text-[var(--qy-twilight-ink)] border border-[var(--qy-twilight-border)] flex items-center justify-center gap-1.5 font-black text-xs sm:text-sm motion-reduce:transition-none cursor-pointer focus-visible:ring-4 focus-visible:ring-[var(--qy-twilight-border)] focus-visible:outline-none`}
          title={`听${companion.name}问候`}
          aria-label={`听${companion.name}问候`}
        >
          <Volume2 className="w-5 h-5 text-[var(--qy-twilight-ink)] shrink-0" />
          <span className="whitespace-nowrap">听问候</span>
        </button>

        {onOpenSettings ? (
          <button
            type="button"
            onClick={() => {
              sounds.playCardSelect?.();
              onOpenSettings();
            }}
            className={`${tokens.touchTarget.childMin} qy-3d-wood-tile px-3.5 rounded-2xl bg-[var(--qy-ochre-bg)] hover:bg-[#EFE2C8] text-[var(--qy-ochre-ink)] flex items-center justify-center gap-1.5 font-black text-xs sm:text-sm motion-reduce:transition-none cursor-pointer border border-[var(--qy-ochre-border)] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none`}
            title="小岛偏好设置"
            aria-label="打开小岛偏好设置"
          >
            <SlidersHorizontal className="w-5 h-5 text-[var(--qy-ochre-ink)] shrink-0" />
            <span className="whitespace-nowrap">换伙伴</span>
          </button>
        ) : null}
      </div>
    </div>
  );
};
