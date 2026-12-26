import React from 'react';
import { BookOpen, Heart, Leaf, MessageCircle, Sailboat, Search, Shield, Sparkles } from 'lucide-react';
import { useOptionalApp } from '../../context/AppContext';
import { ANIMAL_COMPANIONS, AnimalCompanionId } from '../../domain/personalization';
import { COMPANION_AURA_CLASS_MAP } from '../../domain/companions/CompanionIdentity';
import { CompanionAvatarSvg } from '../ChildIsland/CompanionIcons';
import { useReducedMotionFlag } from '../common/StorybookStageShell';
import './StorybookPanels.css';

type CastId =
  | 'timo_rabbit'
  | 'bobo_bear'
  | 'peer_friend_warm'
  | 'peer_friend_curious'
  | 'rongrong_hedgehog'
  | 'guagua_frog';
type PortraitMood = 'calm' | 'waiting' | 'concerned';

const V4_CAST_PORTRAITS = new Set<CastId>(['rongrong_hedgehog', 'guagua_frog']);

const COMPANION_PASSIVE_NOTES: Record<AnimalCompanionId, string> = {
  guoguo_squirrel: '我就在旁边陪着你，想先试哪一个小步骤就告诉我。',
  beibei_otter: '不着急，按照你自己的节奏慢慢来就好。',
  tiantian_raccoon: '不管你想试哪一个办法，我都认真陪着你。',
  qiqi_deer: '你想怎么表达、想停在哪里，都由你自己作主。',
};

/** The portrait remains intact; the paper frame carries the changing reaction. */
export const StorybookCastPortrait: React.FC<{
  cast: CastId;
  mood?: PortraitMood;
  active?: boolean;
  className?: string;
}> = ({ cast, mood = 'calm', active = false, className = 'w-20 h-20' }) => (
  <span className={`qy-cast-portrait qy-cast-${mood} qy-3d-standee ${className}`} data-active={active} aria-hidden="true">
    <img
      key={cast}
      src={
        V4_CAST_PORTRAITS.has(cast)
          ? `/visual-v2/storybook-v4/cast/${cast}.webp`
          : `/visual-v2/storybook-v3/cast/${cast}.webp`
      }
      alt=""
      draggable={false}
      onError={(event) => {
        const img = event.currentTarget;
        // A failed fallback must not recursively request itself.
        if (img.dataset.fallback) return;
        img.dataset.fallback = 'true';
        img.src = '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';
        if (import.meta.env.DEV) console.warn('[VisualAssetFallback]', cast);
      }}
    />
    <span className="qy-cast-reaction">
      {mood === 'concerned' ? <MessageCircle /> : mood === 'waiting' ? <Leaf /> : <Heart />}
    </span>
  </span>
);

/** Passive illustration only: changing a companion must never start narration. */
export const StorybookCompanionNote: React.FC<{
  children?: React.ReactNode;
  companionId?: AnimalCompanionId;
}> = ({ children, companionId }) => {
  const app = useOptionalApp();
  const reducedMotion = useReducedMotionFlag();
  const id = companionId ?? app?.personalization.companionId ?? 'guoguo_squirrel';
  return (
    <aside
      className={`qy-companion-note qy-paper-card qy-3d-book-stack ${COMPANION_AURA_CLASS_MAP[id]}`}
      data-testid="storybook-companion-note"
      data-companion-id={id}
      data-3d-book-stack="true"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      <span className="qy-3d-standee inline-flex shrink-0">
        <CompanionAvatarSvg companionId={id} className="w-11 h-11 sm:w-14 sm:h-14 shrink-0" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <span className="qy-storybook-nameplate text-xs sm:text-sm font-bold">{ANIMAL_COMPANIONS[id].name}</span>
        <div className="text-xs sm:text-sm leading-snug sm:leading-relaxed text-[var(--qy-pebble-ink)]">
          {children ?? COMPANION_PASSIVE_NOTES[id]}
        </div>
      </div>
    </aside>
  );
};

export const StorybookSymbol: React.FC<{
  kind: 'book' | 'leaf' | 'boat' | 'search' | 'chat' | 'shield' | 'sparkles';
  className?: string;
}> = ({ kind, className = 'w-6 h-6' }) => {
  const Icon = { book: BookOpen, leaf: Leaf, boat: Sailboat, search: Search, chat: MessageCircle, shield: Shield, sparkles: Sparkles }[kind];
  return <Icon className={`inline-block shrink-0 ${className}`} aria-hidden="true" strokeWidth={1.6} />;
};
