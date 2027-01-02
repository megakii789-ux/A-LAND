import '../StorybookPanels.css';
import { StorybookCastPortrait } from '../StorybookPresentation';
import { AdventureSmartCoach, deriveAdventureSmartCoachAdvice } from '../AdventureSmartCoach';
import { renderStorybookPageFooter, useModalReliability } from '../../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../../common/StorybookStageShell';
import React, { useState, useRef, useEffect } from 'react';
import { useOptionalApp } from '../../../context/AppContext';
import {
  loadPersonalizationProfile,
  InterestActivityId,
  INTEREST_ACTIVITIES,
  ANIMAL_COMPANIONS,
  getThemedScenarioByInterest,
  getThemedScenarioCasesByInterest,
  evaluateThemedCluePlacement,
  evaluateHypothesisAgainstEvidence,
  evaluateDetectiveCaseCompletionReadiness,
  getOrderAwareDiscoveryFeedback,
  HypothesisEvaluationResult,
  DetectiveCaseCompletionReadiness,
} from '../../../domain/personalization';
import { DetectiveNextActionChoice } from '../../../domain/personalization/contentThemeEngine';
import {
  CRAYON_DETECTIVE_CASES,
  CrayonDetectiveCaseId,
  adaptCrayonCaseToThemedScenario,
} from '../../../domain/games/crayonDetectiveLogic';
import { HotspotEvidence, SortingBasketType } from '../../../domain/games/types';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../../utils/scrollInteractionGuard';

import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';
import {
  DetectiveCaseStatus,
  getProductExperienceMetrics,
  recordClueClassificationAttempt,
  recordDetectiveCaseCompletion,
  recordDetectiveCaseState,
  recordHypothesisRevision,
  recordUnknownHonestyChoice,
  resetCaseSessionDeduplication,
  subscribeProductExperienceMetrics,
} from '../../../domain/cognitive/productExperienceMetrics';
import { InterestBadgeSvg } from '../../ChildIsland/CompanionIcons';
import { TransferScenariosModal } from '../TransferLab/TransferScenariosModal';
import { LivingStorybookStageOverlay } from '../../../visual-v2/LivingStorybookStageOverlay';
import { MINI_GAME_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';

const BASKET_PAPER_CLASSES: Record<SortingBasketType, string> = {
  EYES_OBSERVED: 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)]',
  MIND_GUESSED: 'bg-[var(--qy-moonlit-bg)] border-[var(--qy-moonlit-border)]',
  STILL_UNKNOWN: 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)]',
};

const CASE_STATUS_LABELS: Record<DetectiveCaseStatus, string> = {
  NOT_STARTED: '尚未开始调查',
  EXPLORING: '正在现场调查',
  REFLECTING: '整理证据与判断',
  ACTION_SELECTED: '已尝试行动方案',
  COMPLETED: '已完成破案闭环',
  COMPLETED_AFTER_REFERENCE: '参考后完成探索',
  ENDED_EARLY: '已暂停 / 仅查看参考',
};

interface Props {
  onExit: () => void;
  initialTheme?: InterestActivityId;
  isAdultPreview?: boolean;
  previewSessionToken?: string | null;
  onOpenTransferLab?: () => void;
  embeddedInHub?: boolean;
}

/**
 * 绘本级原创矢量线索图标组件 (彻底消除跨平台 Emoji 缺字/豆腐块)
 */
const ClueVisualIcon: React.FC<{
  icon?: string;
  clueId?: string;
  category?: 'FACT' | 'INFERENCE' | 'UNKNOWN';
  className?: string;
}> = ({ icon, clueId = '', category = 'FACT', className = 'w-7 h-7' }) => {
  // 1. 画架 / 色彩 / 画笔
  if (clueId.includes('easel') || clueId.includes('cap') || icon === '🎨' || icon === '🖊️' || icon === '✨') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path d="M7 27L12 8L16 4L20 8L25 27" stroke="var(--qy-ochre-ink)" strokeWidth="2" strokeLinecap="round" />
        <line x1="9" y1="20" x2="23" y2="20" stroke="var(--qy-ochre-ink)" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="9.5" y="8.5" width="13" height="10" rx="1.5" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-border)" strokeWidth="1.5" />
        <circle cx="13" cy="13" r="1.5" fill="var(--qy-hibiscus-border)" />
        <circle cx="17" cy="12" r="1.5" fill="var(--qy-moss-ink)" />
        <circle cx="19" cy="15" r="1.5" fill="var(--qy-twilight-border)" />
      </svg>
    );
  }

  // 2. 猫爪印 / 狗爪印
  if (clueId.includes('tracks') || clueId.includes('paw') || icon === '🐾') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <ellipse cx="16" cy="19" rx="6" ry="4.5" fill="var(--qy-ochre-border)" />
        <circle cx="10" cy="13" r="2.2" fill="var(--qy-ochre-border)" />
        <circle cx="14" cy="10" r="2.2" fill="var(--qy-ochre-border)" />
        <circle cx="18" cy="10" r="2.2" fill="var(--qy-ochre-border)" />
        <circle cx="22" cy="13" r="2.2" fill="var(--qy-ochre-border)" />
      </svg>
    );
  }

  // 3. 蜡笔 / 水彩笔
  if (clueId.includes('curtain') || clueId.includes('crayon') || clueId.includes('board_slot') || icon === '🖍️') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path d="M8 24L19 13L24 18L13 29L8 27L8 24Z" fill="var(--qy-moss-ink)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
        <path d="M19 13L23 9L27 13L24 18L19 13Z" fill="var(--qy-moss-border)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
        <polygon points="23,9 28,4 27,13" fill="var(--qy-moss-ink)" />
        <line x1="12" y1="18" x2="16" y2="22" stroke="var(--qy-paper-cream-0)" strokeWidth="1.5" />
      </svg>
    );
  }

  // 4. 猜想念头 / 脑海气泡
  if (clueId.includes('thought') || clueId.includes('guess') || icon === '💭' || category === 'INFERENCE') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path
          d="M8 15C6.5 15 5 16.5 5 18.5C5 20.8 7 22.5 9 22.5C9.5 22.5 10 22.3 10.5 22C11.5 23.5 13.5 24.5 16 24.5C19 24.5 21.5 23.2 22.5 21.2C24.5 21 26 19.5 26 17.5C26 15.2 24.2 13.5 22 13.5C21.8 13.5 21.5 13.5 21.2 13.6C20.5 10.5 17.5 8.5 14 8.5C9.5 8.5 6 11.5 6 15.5C6 15.8 6 16.2 6.1 16.5"
          fill="var(--qy-ochre-bg)"
          stroke="var(--qy-ochre-border)"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="15" cy="16" r="1.5" fill="var(--qy-ochre-border)" />
        <circle cx="18" cy="16" r="1.5" fill="var(--qy-ochre-border)" />
        <path d="M14 19Q16.5 21 19 19" stroke="var(--qy-ochre-ink)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 5. 书包 / 盲区未知
  if (
    clueId.includes('backpack') ||
    clueId.includes('locker') ||
    clueId.includes('burrow') ||
    icon === '🎒' ||
    icon === '🔒' ||
    icon === '🕳️' ||
    category === 'UNKNOWN'
  ) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path d="M11 9C11 6.5 13 4.5 16 4.5C19 4.5 21 6.5 21 9V11H11V9Z" stroke="var(--qy-twilight-ink)" strokeWidth="1.8" fill="var(--qy-twilight-bg)" />
        <rect x="7" y="10" width="18" height="17" rx="3.5" fill="var(--qy-twilight-border)" stroke="var(--qy-twilight-ink)" strokeWidth="1.8" />
        <rect x="10" y="14" width="12" height="7" rx="2" fill="var(--qy-twilight-bg)" stroke="var(--qy-twilight-ink)" strokeWidth="1.4" />
        <line x1="16" y1="14" x2="16" y2="17" stroke="var(--qy-twilight-ink)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="18.5" r="1" fill="var(--qy-twilight-ink)" />
      </svg>
    );
  }

  // 6. 足球
  if (clueId.includes('soccer') || clueId.includes('ball') || icon === '⚽') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <circle cx="16" cy="16" r="12" fill="var(--qy-paper-cream-0)" stroke="var(--qy-twilight-ink)" strokeWidth="1.8" />
        <polygon points="16,11 19.5,13.5 18,17.5 14,17.5 12.5,13.5" fill="var(--qy-twilight-ink)" />
        <line x1="16" y1="11" x2="16" y2="5" stroke="var(--qy-twilight-ink)" strokeWidth="1.4" />
        <line x1="19.5" y1="13.5" x2="25" y2="11.5" stroke="var(--qy-twilight-ink)" strokeWidth="1.4" />
        <line x1="18" y1="17.5" x2="22.5" y2="23" stroke="var(--qy-twilight-ink)" strokeWidth="1.4" />
        <line x1="14" y1="17.5" x2="9.5" y2="23" stroke="var(--qy-twilight-ink)" strokeWidth="1.4" />
        <line x1="12.5" y1="13.5" x2="7" y2="11.5" stroke="var(--qy-twilight-ink)" strokeWidth="1.4" />
      </svg>
    );
  }

  // 7. 羽毛 / 橡果 / 树叶 / 自然
  if (icon === '🪶' || icon === '🌱' || icon === '🌲' || icon === '🍂' || icon === '🌰' || icon === '🍀') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path d="M16 27V11" stroke="var(--qy-moss-ink)" strokeWidth="2" strokeLinecap="round" />
        <path d="M16 14C12 11 8 13 8 18C13 18 15 16 16 14Z" fill="var(--qy-moss-border)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
        <path d="M16 17C20 14 24 16 24 21C19 21 17 19 16 17Z" fill="var(--qy-moss-ink)" stroke="var(--qy-moss-ink)" strokeWidth="1.5" />
        <ellipse cx="16" cy="9" rx="3.5" ry="2.5" fill="var(--qy-ochre-border)" />
      </svg>
    );
  }

  // 8. 音乐铃鼓 / 彩带 / 鼓槌
  if (icon === '🥁' || icon === '🎀' || icon === '🪵' || clueId.includes('music')) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <circle cx="16" cy="17" r="9.5" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-ink)" strokeWidth="1.8" />
        <circle cx="16" cy="17" r="5" fill="var(--qy-paper-cream-0)" stroke="var(--qy-ochre-border)" strokeWidth="1.4" />
        <circle cx="9" cy="12" r="2" fill="var(--qy-ochre-border)" />
        <circle cx="23" cy="12" r="2" fill="var(--qy-ochre-border)" />
        <line x1="7" y1="8" x2="25" y2="25" stroke="var(--qy-hibiscus-ink)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  // 9. 点心果酱 / 餐布
  if (icon === '🍓' || icon === '🧣' || clueId.includes('snack')) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <rect x="7" y="10" width="18" height="15" rx="3.5" fill="var(--qy-hibiscus-bg)" stroke="var(--qy-hibiscus-ink)" strokeWidth="1.8" />
        <rect x="9" y="6.5" width="14" height="4" rx="1.5" fill="var(--qy-ochre-border)" stroke="var(--qy-ochre-ink)" strokeWidth="1.4" />
        <circle cx="16" cy="18" r="3.5" fill="var(--qy-hibiscus-border)" />
      </svg>
    );
  }

  // 10. 沙池小桶 / 脚印 / 防尘布
  if (icon === '🪣' || icon === '👣' || icon === '🏖️' || clueId.includes('sand')) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
        <path d="M9 11H23L21 26H11L9 11Z" fill="var(--qy-twilight-bg)" stroke="var(--qy-twilight-ink)" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M11 11C11 7.5 13.2 5.5 16 5.5C18.8 5.5 21 7.5 21 11" stroke="var(--qy-ochre-ink)" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M7 26H25" stroke="var(--qy-ochre-border)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  // 默认客观事实相机图标
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <rect x="5" y="9" width="22" height="17" rx="3.5" fill="var(--qy-moss-bg)" stroke="var(--qy-moss-ink)" strokeWidth="1.8" />
      <circle cx="16" cy="17.5" r="4.5" fill="var(--qy-paper-cream-0)" stroke="var(--qy-moss-ink)" strokeWidth="1.8" />
      <circle cx="16" cy="17.5" r="2" fill="var(--qy-moss-ink)" />
      <rect x="9" y="6" width="6" height="3" rx="1" fill="var(--qy-moss-ink)" />
    </svg>
  );
};

/**
 * 原创矢量放大镜图标
 */
const MagnifierLensSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
    <circle cx="13" cy="13" r="8" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-border)" strokeWidth="2.4" />
    <circle cx="13" cy="13" r="5" stroke="var(--qy-ochre-border)" strokeWidth="1.5" opacity="0.8" />
    <line x1="19" y1="19" x2="27" y2="27" stroke="var(--qy-ochre-ink)" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M10 10C11 8.5 13 8.5 14 9" stroke="var(--qy-paper-cream-0)" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/**
 * 分类盒专属矢量图标
 */
const BasketCrateSvg: React.FC<{
  type: SortingBasketType;
  className?: string;
}> = ({ type, className = 'w-7 h-7' }) => {
  switch (type) {
    case 'EYES_OBSERVED':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
          <rect x="4" y="10" width="24" height="17" rx="3" fill="var(--qy-moss-bg)" stroke="var(--qy-moss-ink)" strokeWidth="2" />
          <path d="M4 15H28" stroke="var(--qy-moss-ink)" strokeWidth="1.5" strokeDasharray="2 2" />
          <circle cx="16" cy="20" r="4" fill="var(--qy-paper-cream-0)" stroke="var(--qy-moss-ink)" strokeWidth="1.8" />
          <circle cx="16" cy="20" r="1.8" fill="var(--qy-moss-ink)" />
          <rect x="13" y="6.5" width="6" height="3.5" rx="1" fill="var(--qy-moss-ink)" stroke="var(--qy-moss-ink)" strokeWidth="1.2" />
        </svg>
      );
    case 'MIND_GUESSED':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
          <rect x="4" y="10" width="24" height="17" rx="3" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-border)" strokeWidth="2" />
          <path d="M4 15H28" stroke="var(--qy-ochre-border)" strokeWidth="1.5" strokeDasharray="2 2" />
          <path
            d="M16 13C14 13 12.5 14.5 12.5 16.5C12.5 18 13.5 19 14.5 20V21.5H17.5V20C18.5 19 19.5 18 19.5 16.5C19.5 14.5 18 13 16 13Z"
            fill="var(--qy-ochre-border)"
            stroke="var(--qy-ochre-ink)"
            strokeWidth="1.4"
          />
          <line x1="14.5" y1="23" x2="17.5" y2="23" stroke="var(--qy-ochre-ink)" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'STILL_UNKNOWN':
    default:
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
          <rect x="4" y="10" width="24" height="17" rx="3" fill="var(--qy-twilight-bg)" stroke="var(--qy-twilight-ink)" strokeWidth="2" />
          <path d="M4 15H28" stroke="var(--qy-twilight-ink)" strokeWidth="1.5" strokeDasharray="2 2" />
          <circle cx="16" cy="20" r="4.5" fill="var(--qy-paper-cream-0)" stroke="var(--qy-twilight-ink)" strokeWidth="1.5" />
          <path
            d="M14.7 19C14.7 18.2 15.3 17.7 16.1 17.7C16.9 17.7 17.5 18.2 17.5 18.9C17.5 19.5 16.9 19.9 16.2 20.3C16 20.5 16 20.7 16 21.1"
            stroke="var(--qy-twilight-ink)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="16" cy="22.7" r="0.8" fill="var(--qy-twilight-ink)" />
        </svg>
      );
  }
};

/**
 * P1-02：主题差异化可交互 SVG 环境画布
 * 为画画美术角（窗帘可掀起、猫爪印连线、画架向日葵、拉链书包）与自然森林（大橡树洞、喜鹊羽毛、分岔滚痕、可拨开红枫叶堆与空帽壳、深树洞）提供鲜明视觉环境
 */
const DetectiveEnvironmentSceneSvg: React.FC<{
  themeId: InterestActivityId;
  scenarioId: string;
  revealedObjectIds: ReadonlyArray<string>;
  selectedActionId: string | null;
}> = ({ themeId, scenarioId, revealedObjectIds, selectedActionId }) => {
  const isCurtainLifted = revealedObjectIds.includes('hs_curtain');
  const isMaplePileOpened = revealedObjectIds.includes('hs_nature_leaf_pile');

  if (themeId === 'nature') {
    return (
      <svg
        data-testid="scene-env-nature"
        viewBox="0 0 800 380"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="forestSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--qy-moss-bg)" />
            <stop offset="55%" stopColor="var(--qy-ochre-bg)" />
            <stop offset="100%" stopColor="var(--qy-moss-bg)" />
          </linearGradient>
          <linearGradient id="oakTrunk" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--qy-ochre-ink)" />
            <stop offset="50%" stopColor="var(--qy-ochre-ink)" />
            <stop offset="100%" stopColor="var(--qy-pebble-ink)" />
          </linearGradient>
        </defs>
        <rect width="800" height="380" fill="url(#forestSky)" opacity="0.30" />
        {/* 远景树冠与林间光斑 */}
        <circle cx="150" cy="60" r="95" fill="var(--qy-moss-border)" opacity="0.45" />
        <circle cx="330" cy="40" r="110" fill="var(--qy-moss-border)" opacity="0.35" />
        <circle cx="670" cy="70" r="90" fill="var(--qy-moss-border)" opacity="0.5" />
        {/* 森林草地斜坡 */}
        <path d="M0 245 Q260 220 520 250 T800 240 L800 380 L0 380 Z" fill="var(--qy-moss-border)" opacity="0.7" />
        <path d="M0 285 Q380 255 800 295 L800 380 L0 380 Z" fill="var(--qy-moss-border)" opacity="0.55" />

        {/* 左侧大橡树树干与储粮树洞 (25%, 36%) */}
        <path d="M125 20 L255 20 L285 285 L95 285 Z" fill="url(#oakTrunk)" />
        <ellipse cx="200" cy="138" rx="34" ry="44" fill="var(--qy-pebble-ink)" stroke="var(--qy-ochre-ink)" strokeWidth="6" />
        {/* 青苔刮痕与喜鹊尾羽 */}
        <path d="M172 168 Q200 182 228 168" stroke="var(--qy-moss-border)" strokeWidth="8" strokeLinecap="round" />
        <path d="M218 148 Q242 132 252 152 Q232 160 218 148 Z" fill="var(--qy-twilight-ink)" stroke="var(--qy-twilight-bg)" strokeWidth="2" />

        {/* 倒木与黑乎乎的深树洞 (68%, 30%) */}
        <rect x="465" y="86" width="165" height="62" rx="26" fill="var(--qy-ochre-ink)" stroke="var(--qy-ochre-ink)" strokeWidth="4" />
        <ellipse cx="545" cy="117" rx="28" ry="22" fill="var(--qy-twilight-ink)" stroke="var(--qy-pebble-ink)" strokeWidth="4" />
        {selectedActionId === 'act_nat_pickup_wave' && (
          <ellipse cx="545" cy="144" rx="40" ry="9" fill="var(--qy-ochre-border)" stroke="var(--qy-ochre-border)" strokeWidth="2" />
        )}

        {/* 草地上的两条分岔滚落压痕 (50%, 74% -> 一条通向枫叶堆 82%,56%，一条通向深树洞 68%,30%) */}
        <path
          d="M215 200 Q340 275 400 280"
          stroke="var(--qy-ochre-ink)"
          strokeWidth="6"
          strokeDasharray="10 8"
          fill="none"
          opacity="0.75"
        />
        <path
          d="M400 280 Q530 265 645 220"
          stroke="var(--qy-ochre-border)"
          strokeWidth="5"
          strokeDasharray="8 7"
          fill="none"
          opacity="0.8"
        />
        <path
          d="M400 280 Q480 210 538 142"
          stroke="var(--qy-ochre-ink)"
          strokeWidth="5"
          strokeDasharray="8 7"
          fill="none"
          opacity="0.8"
        />

        {/* 右侧红枫叶堆 (82%, 56%)：未拨开时盖住，拨开后显露半个空橡果帽壳 */}
        <g transform="translate(610, 175)">
          {/* 拨开后显露的半个空橡果帽壳 */}
          <ellipse cx="48" cy="45" rx="26" ry="14" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-border)" strokeWidth="2" />
          <path d="M32 44 C32 28, 64 28, 64 44 Z" fill="var(--qy-ochre-ink)" stroke="var(--qy-ochre-ink)" strokeWidth="2.5" />
          <line x1="48" y1="26" x2="52" y2="19" stroke="var(--qy-ochre-ink)" strokeWidth="3" strokeLinecap="round" />

          {/* 红枫叶遮挡层 */}
          <g
            transform={isMaplePileOpened ? 'translate(34, -26) rotate(22)' : 'translate(0, 0)'}
            style={{ transition: 'transform 0.35s ease' }}
          >
            <ellipse cx="45" cy="42" rx="46" ry="26" fill="var(--qy-hibiscus-border)" opacity="0.92" />
            <ellipse cx="32" cy="36" rx="32" ry="20" fill="var(--qy-ochre-border)" opacity="0.9" />
            <ellipse cx="62" cy="40" rx="28" ry="18" fill="var(--qy-hibiscus-border)" opacity="0.9" />
          </g>
        </g>
      </svg>
    );
  }

  if (themeId === 'sports') {
    return (
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          data-testid="scene-env-sports"
          src="/visual-v2/storybook-v6/detective_scene_sports.webp"
          alt=""
          draggable={false}
          className="w-full h-full object-cover object-center select-none"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.fallbackApplied === 'true') return;
            img.dataset.fallbackApplied = 'true';
            img.src = '/visual-v2/scene-stage/game_crayon_detective.webp';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAF7F0]/10 via-transparent to-[#FAF7F0]/22" />
      </div>
    );
  }

  if (themeId === 'puzzle') {
    return (
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          data-testid="scene-env-puzzle"
          src="/visual-v2/storybook-v6/detective_scene_puzzle.webp"
          alt=""
          draggable={false}
          className="w-full h-full object-cover object-center select-none"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.fallbackApplied === 'true') return;
            img.dataset.fallbackApplied = 'true';
            img.src = '/visual-v2/scene-stage/game_crayon_detective.webp';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAF7F0]/10 via-transparent to-[#FAF7F0]/22" />
      </div>
    );
  }

  // 默认画画主题（Case A：《美术角绿色蜡笔》及 Case 2 / Wave 14 新增植物角与积木角案件）
  if (scenarioId === 'case_watering_can_trail') {
    const isIvyOpened = revealedObjectIds.includes('hs_water_turtle_tracks');
    return (
      <svg
        data-testid="scene-env-watering-can"
        viewBox="0 0 800 380"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <rect width="800" height="380" fill="var(--qy-moss-bg)" opacity="0.30" />
        <rect x="0" y="248" width="800" height="132" fill="var(--qy-ochre-bg)" opacity="0.35" />
        <line x1="0" y1="248" x2="800" y2="248" stroke="var(--qy-ochre-border)" strokeWidth="4" />
        {/* 左侧植物角双层木花架与歪倒的小绿水壶 */}
        <g transform="translate(132, 92)">
          <rect x="0" y="0" width="160" height="156" rx="12" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-ink)" strokeWidth="5" />
          <line x1="8" y1="78" x2="152" y2="78" stroke="var(--qy-ochre-ink)" strokeWidth="5" />
          <image href="/visual-v2/storybook-v4/props/starlight_watering_can.webp"
            x="45" y="76" width="108" height="80" preserveAspectRatio="xMidYMid meet" />
        </g>
        {/* 地砖水痕连向右侧绿萝盆与观察箱 */}
        <path
          d="M272 268 Q410 302 628 244"
          stroke="var(--qy-twilight-border)"
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />
        {/* 右侧绿萝花台与可拨开垂叶下的小乌龟湿爪印 */}
        <g transform="translate(592, 134)">
          <rect x="18" y="0" width="110" height="84" rx="14" fill="var(--qy-ochre-border)" stroke="var(--qy-ochre-ink)" strokeWidth="3.5" />
          <circle cx="48" cy="108" r="6" fill="var(--qy-twilight-ink)" opacity="0.75" />
          <circle cx="72" cy="114" r="6" fill="var(--qy-twilight-ink)" opacity="0.75" />
          <circle cx="96" cy="106" r="6" fill="var(--qy-twilight-ink)" opacity="0.75" />
          <g
            transform={isIvyOpened ? 'translate(34, -24) rotate(-18)' : 'translate(0, 0)'}
            style={{ transition: 'transform 0.3s ease' }}
          >
            <ellipse cx="52" cy="96" rx="36" ry="22" fill="var(--qy-moss-ink)" opacity="0.9" />
            <ellipse cx="88" cy="102" rx="34" ry="20" fill="var(--qy-moss-border)" opacity="0.94" />
          </g>
        </g>
      </svg>
    );
  }

  if (scenarioId === 'case_block_tower_breeze') {
    const isGauzeOpened = revealedObjectIds.includes('hs_tower_curtain_brush');
    return (
      <svg
        data-testid="scene-env-block-tower"
        viewBox="0 0 800 380"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <rect width="800" height="380" fill="var(--qy-ochre-bg)" opacity="0.30" />
        <rect x="0" y="252" width="800" height="128" fill="var(--qy-ochre-border)" opacity="0.42" />
        <line x1="0" y1="252" x2="800" y2="252" stroke="var(--qy-ochre-border)" strokeWidth="3" />
        {/* 积木矮木桌与顺风倒向内侧的彩色木块 */}
        <g transform="translate(210, 184)">
          <rect x="0" y="42" width="320" height="28" rx="8" fill="var(--qy-ochre-border)" stroke="var(--qy-ochre-ink)" strokeWidth="3.5" />
          <rect x="34" y="18" width="44" height="22" rx="5" fill="var(--qy-hibiscus-border)" stroke="var(--qy-ochre-ink)" strokeWidth="2.5" transform="rotate(-14 34 18)" />
          <rect x="88" y="16" width="48" height="24" rx="5" fill="var(--qy-moss-border)" stroke="var(--qy-moss-ink)" strokeWidth="2.5" transform="rotate(-8 88 16)" />
          <rect x="148" y="12" width="42" height="28" rx="5" fill="var(--qy-twilight-border)" stroke="var(--qy-twilight-ink)" strokeWidth="2.5" />
        </g>
        {/* 右侧敞开通风木窗与吹拂桌边的长窗纱 */}
        <g transform="translate(566, 34)">
          <rect x="18" y="0" width="144" height="148" rx="10" fill="var(--qy-twilight-bg)" stroke="var(--qy-ochre-ink)" strokeWidth="5" />
          <path d="M52 46 Q14 54 -24 68" stroke="var(--qy-twilight-ink)" strokeWidth="3" strokeDasharray="7 6" fill="none" />
          <path d="M62 82 Q16 94 -34 108" stroke="var(--qy-twilight-ink)" strokeWidth="3" strokeDasharray="7 6" fill="none" />
          <path
            d={
              isGauzeOpened
                ? 'M116 6 L156 6 L164 166 Q134 156 112 162 Z'
                : 'M26 6 L154 6 Q92 128 -26 196 Q54 206 138 184 Z'
            }
            fill="var(--qy-paper-cream-0)"
            stroke="var(--qy-twilight-border)"
            strokeWidth="3.5"
            opacity="0.93"
          />
        </g>
      </svg>
    );
  }

  if (scenarioId === 'case_music_tambourine_bell') {
    const isClothOpened = revealedObjectIds.includes('hs_music_mallet_roll');
    return (
      <svg
        data-testid="scene-env-music-tambourine"
        viewBox="0 0 800 380"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <rect width="800" height="380" fill="var(--qy-ochre-bg)" opacity="0.32" />
        <rect x="0" y="246" width="800" height="134" fill="var(--qy-ochre-border)" opacity="0.4" />
        <line x1="0" y1="246" x2="800" y2="246" stroke="var(--qy-ochre-border)" strokeWidth="3.5" />
        {/* 左侧倾斜木琴架与小铃鼓 */}
        <g transform="translate(130, 86)">
          <rect x="0" y="10" width="146" height="148" rx="12" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-ink)" strokeWidth="4.5" />
          <line x1="10" y1="84" x2="136" y2="84" stroke="var(--qy-ochre-ink)" strokeWidth="4" />
          <circle cx="72" cy="52" r="24" fill="var(--qy-hibiscus-bg)" stroke="var(--qy-ochre-ink)" strokeWidth="3.5" transform="rotate(-10 72 52)" />
          <circle cx="54" cy="40" r="4" fill="var(--qy-ochre-border)" />
          <circle cx="92" cy="44" r="4" fill="var(--qy-ochre-border)" />
        </g>
        {/* 乐器柜盲区 (68%, 26%) */}
        <g transform="translate(500, 48)">
          <rect x="0" y="0" width="96" height="114" rx="10" fill="var(--qy-twilight-bg)" stroke="var(--qy-twilight-ink)" strokeWidth="4" />
          <line x1="48" y1="0" x2="48" y2="114" stroke="var(--qy-twilight-ink)" strokeWidth="2.5" />
          <circle cx="42" cy="58" r="4" fill="var(--qy-ochre-ink)" />
          <circle cx="54" cy="58" r="4" fill="var(--qy-ochre-ink)" />
        </g>
        {/* 地板彩带滚痕 */}
        <path
          d="M278 266 Q415 302 618 242"
          stroke="var(--qy-hibiscus-border)"
          strokeWidth="9"
          strokeDasharray="12 7"
          strokeLinecap="round"
          fill="none"
          opacity="0.82"
        />
        {/* 右侧防尘琴布与可显露的圆木鼓槌 */}
        <g transform="translate(592, 166)">
          <rect x="26" y="42" width="54" height="10" rx="5" fill="var(--qy-ochre-ink)" />
          <circle cx="84" cy="47" r="9" fill="var(--qy-ochre-border)" stroke="var(--qy-ochre-ink)" strokeWidth="2" />
          <path
            d={
              isClothOpened
                ? 'M12 0 L108 0 L96 42 Q56 26 8 38 Z'
                : 'M6 0 L114 0 L120 74 Q62 84 4 72 Z'
            }
            fill="var(--qy-twilight-bg)"
            stroke="var(--qy-twilight-ink)"
            strokeWidth="3.5"
            opacity="0.94"
          />
        </g>
      </svg>
    );
  }

  if (scenarioId === 'case_snack_berry_jam_print') {
    const isClothOpened = revealedObjectIds.includes('hs_snack_cloth_cap');
    return (
      <svg
        data-testid="scene-env-snack-jam"
        viewBox="0 0 800 380"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <rect width="800" height="380" fill="var(--qy-hibiscus-bg)" opacity="0.28" />
        <rect x="0" y="232" width="800" height="148" fill="var(--qy-ochre-bg)" opacity="0.45" />
        <rect x="150" y="220" width="500" height="118" rx="18" fill="var(--qy-paper-cream-0)" stroke="var(--qy-ochre-border)" strokeWidth="3.5" />
        {/* 左侧倾斜果酱瓶 (28%, 40%) */}
        <g transform="translate(186, 118) rotate(-10)">
          <rect x="0" y="18" width="52" height="62" rx="12" fill="var(--qy-hibiscus-bg)" stroke="var(--qy-hibiscus-ink)" strokeWidth="3.5" />
          <rect x="8" y="34" width="36" height="34" rx="6" fill="var(--qy-hibiscus-border)" opacity="0.85" />
          <ellipse cx="26" cy="18" rx="18" ry="6" fill="var(--qy-paper-cream-0)" stroke="var(--qy-hibiscus-ink)" strokeWidth="3" />
        </g>
        {/* 束口饭盒袋 (68%, 26%) */}
        <g transform="translate(506, 60)">
          <rect x="8" y="22" width="68" height="66" rx="16" fill="var(--qy-moss-bg)" stroke="var(--qy-moss-ink)" strokeWidth="3.5" />
          <path d="M22 22 L42 6 L62 22" fill="var(--qy-moss-border)" stroke="var(--qy-moss-ink)" strokeWidth="3" />
        </g>
        {/* 餐垫上的圆弧滚印 */}
        <g opacity="0.82">
          <circle cx="326" cy="272" r="10" fill="none" stroke="var(--qy-hibiscus-border)" strokeWidth="3.5" />
          <circle cx="392" cy="280" r="10" fill="none" stroke="var(--qy-hibiscus-border)" strokeWidth="3.5" />
          <circle cx="462" cy="274" r="10" fill="none" stroke="var(--qy-hibiscus-border)" strokeWidth="3.5" />
          <circle cx="536" cy="256" r="10" fill="none" stroke="var(--qy-hibiscus-border)" strokeWidth="3.5" />
        </g>
        {/* 右侧格子餐布与沾酱瓶盖 */}
        <g transform="translate(580, 174)">
          <circle cx="52" cy="52" r="15" fill="var(--qy-hibiscus-border)" stroke="var(--qy-hibiscus-ink)" strokeWidth="3" />
          <path
            d={
              isClothOpened
                ? 'M18 0 L108 0 L102 34 Q62 20 14 32 Z'
                : 'M4 0 L114 0 L118 76 Q60 86 2 76 Z'
            }
            fill="var(--qy-ochre-bg)"
            stroke="var(--qy-ochre-ink)"
            strokeWidth="3.5"
            opacity="0.94"
          />
        </g>
      </svg>
    );
  }

  if (scenarioId === 'case_sandbox_dual_footprints') {
    const isTarpOpened = revealedObjectIds.includes('hs_sand_tarp_mark');
    return (
      <svg
        data-testid="scene-env-sandbox-dual"
        viewBox="0 0 800 380"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <rect width="800" height="380" fill="var(--qy-ochre-bg)" opacity="0.34" />
        <rect x="76" y="184" width="648" height="168" rx="22" fill="var(--qy-ochre-bg)" stroke="var(--qy-ochre-ink)" strokeWidth="5" />
        {/* 左侧倒扣蓝沙桶 (26%, 40%) */}
        <g transform="translate(158, 126)">
          <path d="M12 10H68L78 66H2L12 10Z" fill="var(--qy-twilight-bg)" stroke="var(--qy-twilight-ink)" strokeWidth="3.5" />
        </g>
        {/* 关紧的工具木箱 (68%, 28%) */}
        <g transform="translate(496, 66)">
          <rect x="0" y="14" width="106" height="74" rx="10" fill="var(--qy-ochre-border)" stroke="var(--qy-ochre-ink)" strokeWidth="4" />
          <rect x="44" y="42" width="18" height="20" rx="4" fill="var(--qy-pebble-ink)" />
        </g>
        {/* 双重分岔脚印 */}
        <path
          d="M236 236 Q330 278 402 276"
          stroke="var(--qy-ochre-ink)"
          strokeWidth="5"
          strokeDasharray="9 7"
          fill="none"
          opacity="0.75"
        />
        <path
          d="M402 276 Q518 268 614 232"
          stroke="var(--qy-twilight-ink)"
          strokeWidth="4.5"
          strokeDasharray="8 6"
          fill="none"
          opacity="0.78"
        />
        <path
          d="M402 276 Q482 216 544 156"
          stroke="var(--qy-ochre-ink)"
          strokeWidth="4.5"
          strokeDasharray="8 6"
          fill="none"
          opacity="0.78"
        />
        {/* 右侧沙池防尘布与空压痕 */}
        <g transform="translate(576, 174)">
          <rect x="24" y="42" width="60" height="12" rx="6" fill="none" stroke="var(--qy-ochre-ink)" strokeWidth="2.5" strokeDasharray="5 4" />
          <path
            d={
              isTarpOpened
                ? 'M18 0 L108 0 L98 30 Q60 18 12 28 Z'
                : 'M4 0 L114 0 L116 74 Q60 82 2 72 Z'
            }
            fill="var(--qy-twilight-bg)"
            stroke="var(--qy-twilight-ink)"
            strokeWidth="3.5"
            opacity="0.93"
          />
        </g>
      </svg>
    );
  }
  return (
    <svg
      data-testid="scene-env-drawing"
      viewBox="0 0 800 380"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="studioWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--qy-ochre-bg)" />
          <stop offset="68%" stopColor="var(--qy-ochre-bg)" />
          <stop offset="100%" stopColor="var(--qy-ochre-border)" />
        </linearGradient>
      </defs>
      <rect width="800" height="380" fill="url(#studioWall)" opacity="0.30" />
      {/* 阳光木地板 */}
      <rect x="0" y="250" width="800" height="130" fill="var(--qy-ochre-border)" opacity="0.45" />
      <line x1="0" y1="250" x2="800" y2="250" stroke="var(--qy-ochre-border)" strokeWidth="3" />

      {/* 左侧画架与向日葵画布 (28%, 38%) */}
      <g transform="translate(155, 78)">
        <line x1="30" y1="165" x2="55" y2="10" stroke="var(--qy-ochre-ink)" strokeWidth="6" strokeLinecap="round" />
        <line x1="115" y1="165" x2="90" y2="10" stroke="var(--qy-ochre-ink)" strokeWidth="6" strokeLinecap="round" />
        <rect x="24" y="24" width="98" height="78" rx="8" fill="var(--qy-paper-cream-0)" stroke="var(--qy-ochre-ink)" strokeWidth="4" />
        <circle cx="73" cy="58" r="16" fill="var(--qy-ochre-border)" stroke="var(--qy-ochre-ink)" strokeWidth="2" />
        {/* 行动反馈：若选了捡起蜡笔继续画，补上饱满绿叶 */}
        <path
          d="M73 74 L73 96"
          stroke="var(--qy-moss-ink)"
          strokeWidth={selectedActionId === 'act_pickup_and_apologize' ? '6' : '3'}
          strokeLinecap="round"
        />
        {selectedActionId === 'act_put_pen_box_rule' && (
          <rect x="98" y="68" width="22" height="30" rx="4" fill="var(--qy-moss-border)" stroke="var(--qy-moss-ink)" strokeWidth="2" />
        )}
      </g>

      {/* 椅子与拉紧拉链的皮皮书包 (68%, 30%) */}
      <g transform="translate(500, 74)">
        <rect x="10" y="18" width="68" height="76" rx="18" fill="var(--qy-twilight-bg)" stroke="var(--qy-twilight-ink)" strokeWidth="4" />
        <line x1="22" y1="45" x2="66" y2="45" stroke="var(--qy-twilight-ink)" strokeWidth="4" strokeDasharray="5 3" />
        <rect x="38" y="40" width="12" height="12" rx="3" fill="var(--qy-twilight-ink)" />
      </g>

      {/* 地板上的彩色猫爪梅花印轨迹 (48%, 76% -> 通向右侧窗帘 82%, 58%) */}
      {scenarioId === 'scenario_detective_drawing_v1' && (
        <g opacity="0.85">
          <circle cx="310" cy="285" r="7" fill="var(--qy-moss-ink)" />
          <circle cx="365" cy="296" r="8" fill="var(--qy-ochre-border)" />
          <circle cx="425" cy="288" r="8" fill="var(--qy-moss-ink)" />
          <circle cx="495" cy="276" r="7" fill="var(--qy-moss-border)" />
          <circle cx="565" cy="256" r="8" fill="var(--qy-moss-ink)" />
          <path
            d="M285 275 Q430 305 630 232"
            stroke="var(--qy-moss-ink)"
            strokeWidth="3.5"
            strokeDasharray="7 7"
            fill="none"
          />
        </g>
      )}

      {/* 右侧窗户与可掀开的布窗帘 (82%, 58%) */}
      <g transform="translate(612, 36)">
        <rect x="0" y="0" width="118" height="145" rx="10" fill="var(--qy-twilight-bg)" stroke="var(--qy-ochre-border)" strokeWidth="5" />
        {/* 窗帘底下的绿色蜡笔（掀开窗帘后完整显露） */}
        <g transform="translate(26, 168)">
          <rect x="0" y="0" width="54" height="14" rx="5" fill="var(--qy-moss-ink)" stroke="var(--qy-moss-ink)" strokeWidth="2.5" />
          <polygon points="54,0 68,7 54,14" fill="var(--qy-moss-ink)" />
        </g>
        {/* 可掀开的暖橙窗帘布 */}
        <path
          d={
            isCurtainLifted
              ? 'M8 0 L112 0 L92 128 Q56 112 18 136 Z'
              : 'M8 0 L112 0 L116 196 Q60 206 6 194 Z'
          }
          fill="var(--qy-ochre-border)"
          stroke="var(--qy-ochre-border)"
          strokeWidth="4"
        />
      </g>
    </svg>
  );
};

export const CrayonDetectiveGame: React.FC<Props> = ({
  onExit,
  initialTheme,
  previewSessionToken = null,
  onOpenTransferLab,
  embeddedInHub = false,
}) => {
  const app = useOptionalApp();
  const personalization = app?.personalization ?? loadPersonalizationProfile();
  const speakerId = personalization.companionId || 'guoguo_squirrel';
  const [experienceMetrics, setExperienceMetrics] = useState(() => getProductExperienceMetrics());

  useEffect(() => {
    const unsubMetrics = subscribeProductExperienceMetrics((m) => {
      setExperienceMetrics(m);
    });
    return () => {
      unsubMetrics();
    };
  }, []);

  const isApproved = ContentAuditRegistry.canRenderContent('game_crayon_detective');

  // 当前激活的兴趣场景皮肤（默认跟随儿童全局偏好，也可在游戏内随时切换）
  const [activeTheme, setActiveTheme] = useState<InterestActivityId>(
    initialTheme || personalization.primaryInterest || 'drawing'
  );
  // 当前主题下的案件序号（每个主题含至少 2 个独立案件）
  const [activeCaseIndex, setActiveCaseIndex] = useState<number>(0);
  // Wave 14：三大经典侦探绘本案件切换器与放大镜聚光灯开关
  const [selectedStoryCaseId, setSelectedStoryCaseId] = useState<CrayonDetectiveCaseId | null>(
    'case_green_crayon_studio'
  );
  const [isSpotlightOn, setIsSpotlightOn] = useState<boolean>(false);
  const [detectiveLensMode, setDetectiveLensMode] = useState<'regular' | 'trace_glow'>('regular');

  const themeCases = getThemedScenarioCasesByInterest(activeTheme);
  const activeExtraCaseDef =
    activeTheme === 'drawing' &&
    activeCaseIndex === 0 &&
    selectedStoryCaseId !== null &&
    selectedStoryCaseId !== 'case_green_crayon_studio'
      ? CRAYON_DETECTIVE_CASES.find((c) => c.id === selectedStoryCaseId) || null
      : null;
  const scenario = activeExtraCaseDef
    ? adaptCrayonCaseToThemedScenario(activeExtraCaseDef)
    : themeCases[activeCaseIndex] || getThemedScenarioByInterest(activeTheme);
  const currentHotspots = scenario.hotspots;
  const currentBaskets = scenario.sortingBaskets;
  const currentCompanion =
    ANIMAL_COMPANIONS[personalization.companionId] || ANIMAL_COMPANIONS.guoguo_squirrel;

  // P0-01：显式案件状态机
  const [caseStatus, setCaseStatus] = useState<DetectiveCaseStatus>('NOT_STARTED');

  // 放大镜位置（百分比）
  const [lensPos, setLensPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [isDraggingLens, setIsDraggingLens] = useState(false);
  const reducedMotion = useReducedMotionFlag();
  const [stageTilt, setStageTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stageSpecular, setStageSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 45,
    active: false,
  });

  useEffect(() => {
    if (reducedMotion) {
      setStageTilt({ x: 0, y: 0 });
      setStageSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
  }, [reducedMotion]);

  // 已发现的线索 ID 列表（仅当儿童真实触碰/操作场景物体后加入）
  const [discoveredClueIds, setDiscoveredClueIds] = useState<string[]>([]);
  // 调查方向高亮提示的目标热点 ID 列表（P0-03：调查方向只高亮引导，不替儿童自动领取全部线索）
  const [highlightedHotspotIds, setHighlightedHotspotIds] = useState<string[]>([]);
  // 已在场景中掀开/拨开的遮挡物热点 ID
  const [revealedObjectIds, setRevealedObjectIds] = useState<string[]>([]);
  // 当前处于探照焦点的热点
  const [activeHotspot, setActiveHotspot] = useState<HotspotEvidence | null>(null);

  // 分类状态：clueId -> targetBasket
  const [placements, setPlacements] = useState<Record<string, SortingBasketType>>({});
  // 记录每个线索是否已记录过首次归类统计
  const [attemptedClueIds, setAttemptedClueIds] = useState<string[]>([]);
  // 当前被选中的待放置卡片
  const [selectedClueId, setSelectedClueId] = useState<string | null>(null);

  // 六层思考核心状态：
  // 阶段 1（停）：初步判断 ID
  const [initialHypothesisId, setInitialHypothesisId] = useState<string | null>(null);
  // 阶段 2（通）：已探索的调查方向 ID 列表
  const [exploredLeadIds, setExploredLeadIds] = useState<string[]>([]);
  // 阶段 3（辨）：发现新证据后修正/确认后的判断 ID + 证据关系评估结果
  const [revisedHypothesisId, setRevisedHypothesisId] = useState<string | null>(null);
  const [hypothesisEvaluation, setHypothesisEvaluation] = useState<HypothesisEvaluationResult | null>(null);
  // 阶段 4（择）：选择的下一步温和行动 ID
  const [chosenNextActionId, setChosenNextActionId] = useState<string | null>(null);
  // Sprint 1.2 任务二：是否在本案完成前提前查看过完整参考结局
  const [hasViewedReferenceBeforeCompletion, setHasViewedReferenceBeforeCompletion] = useState<boolean>(false);
  // 内嵌能力迁移实验室弹窗开关
  const [isEmbeddedTransferOpen, setIsEmbeddedTransferOpen] = useState(false);

  // 当前温和提示语
  const [feedbackPrompt, setFeedbackPrompt] = useState<string>(scenario.spokenIntro);

  // 是否打开破案手册浮层
  const [isSynthesisOpen, setIsSynthesisOpen] = useState(false);
  // P1-04R-C：提前打开参考手册时默认隐藏未查验完整复盘，须明确点击后才以「参考答案 · 尚未亲手观察」标注展开
  const [showFullEarlyReference, setShowFullEarlyReference] = useState(false);

  const sceneContainerRef = useRef<HTMLDivElement>(null);
  const synthesisScrollRef = useRef<HTMLDivElement>(null);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const stableExitGameRef = useRef(() => {
    speechNarrator.stop();
    onExitRef.current?.();
  });
  const stableCloseSynthesisRef = useRef(() => {
    setIsSynthesisOpen(false);
  });

  useModalReliability({
    isOpen: Boolean(onExit) && !embeddedInHub,
    onClose: stableExitGameRef.current,
    scrollRef: sceneContainerRef,
    suppressEscapeWhenNestedOpen: isSynthesisOpen || isEmbeddedTransferOpen,
  });

  useModalReliability({
    isOpen: isSynthesisOpen,
    onClose: stableCloseSynthesisRef.current,
    scrollRef: synthesisScrollRef,
    suppressEscapeWhenNestedOpen: isEmbeddedTransferOpen,
  });

  // 初始化与组件卸载清理，以及主题/案件切换响应
  useEffect(() => {
    speechNarrator.speak(scenario.spokenIntro, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
    return () => {
      speechNarrator.stop();
    };
  }, [activeTheme, activeCaseIndex, selectedStoryCaseId]);

  const resetCaseState = (targetScenarioIntro: string) => {
    resetCaseSessionDeduplication(scenario.id);
    setCaseStatus('NOT_STARTED');
    setDiscoveredClueIds([]);
    setHighlightedHotspotIds([]);
    setRevealedObjectIds([]);
    setPlacements({});
    setAttemptedClueIds([]);
    setSelectedClueId(null);
    setActiveHotspot(null);
    setInitialHypothesisId(null);
    setExploredLeadIds([]);
    setRevisedHypothesisId(null);
    setHypothesisEvaluation(null);
    setChosenNextActionId(null);
    setHasViewedReferenceBeforeCompletion(false);
    setDetectiveLensMode('regular');
    setLensPos({ x: 50, y: 50 });
    setIsSynthesisOpen(false);
    setShowFullEarlyReference(false);
    setFeedbackPrompt(targetScenarioIntro);
  };

  /**
   * Sprint 1.2 任务二：基于统一、可测试的 evaluateDetectiveCaseCompletionReadiness 推进案件完成状态
   * 必须满足：
   * 1. 已获取案件级关键证据 (hasKeyEvidence)；
   * 2. 已尝试并将至少 1 条已获取证据正确归类 (hasAttemptedSorting && hasValidSortedClue)；
   * 3. 已依据当前证据重新检查判断 (hasCheckedHypothesisWithEvidence，允许“还不知道”)；
   * 4. 已选择与掌握信息相称的行动 (hasProportionateAction)；
   * 5. 区分独立完成 (COMPLETED) 与提前查看参考结局后完成 (COMPLETED_AFTER_REFERENCE)。
   */
  const tryCompleteDetectiveLoop = (overrides?: {
    discoveredClueIds?: ReadonlyArray<string>;
    revealedObjectIds?: ReadonlyArray<string>;
    placements?: Readonly<Record<string, SortingBasketType>>;
    initialHypothesisId?: string | null;
    revisedHypothesisId?: string | null;
    chosenNextActionId?: string | null;
    hasViewedReferenceBeforeCompletion?: boolean;
  }): DetectiveCaseCompletionReadiness => {
    const nextDiscovered = overrides?.discoveredClueIds ?? discoveredClueIds;
    const nextRevealed = overrides?.revealedObjectIds ?? revealedObjectIds;
    const nextPlacements = overrides?.placements ?? placements;
    const nextInitialHyp =
      overrides?.initialHypothesisId !== undefined ? overrides.initialHypothesisId : initialHypothesisId;
    const nextRevisedHyp =
      overrides?.revisedHypothesisId !== undefined ? overrides.revisedHypothesisId : revisedHypothesisId;
    const nextAction =
      overrides?.chosenNextActionId !== undefined ? overrides.chosenNextActionId : chosenNextActionId;
    const nextViewedRef =
      overrides?.hasViewedReferenceBeforeCompletion ?? hasViewedReferenceBeforeCompletion;

    const readiness = evaluateDetectiveCaseCompletionReadiness({
      scenario,
      discoveredClueIds: nextDiscovered,
      revealedObjectIds: nextRevealed,
      placements: nextPlacements,
      initialHypothesisId: nextInitialHyp,
      revisedHypothesisId: nextRevisedHyp,
      chosenNextActionId: nextAction,
      hasViewedReferenceBeforeCompletion: nextViewedRef,
    });

    if (readiness.isReadyToComplete && readiness.completionStatus) {
      setCaseStatus(readiness.completionStatus);
      recordDetectiveCaseCompletion(scenario.id, {
        status: readiness.completionStatus,
        discoveredClueCount: readiness.validDiscoveredClueIds.length,
        hasKeyEvidence: readiness.hasKeyEvidence,
        hasAttemptedSorting: readiness.hasAttemptedSorting && readiness.hasValidSortedClue,
        hasCheckedHypothesisWithEvidence: readiness.hasCheckedHypothesisWithEvidence,
        hasSelectedHypothesis: Boolean(nextRevisedHyp || nextInitialHyp),
        hasSelectedAction: Boolean(nextAction),
        hasProportionateAction: readiness.hasProportionateAction,
        hasViewedReferenceBeforeCompletion: readiness.hasViewedReferenceBeforeCompletion,
      });
      if (readiness.completionStatus === 'COMPLETED') {
        app?.unlockMedal?.('detective-listener');
      }
    }

    return readiness;
  };

  // 切换主题场景时安全重置探索进度
  const handleSwitchTheme = (themeId: InterestActivityId) => {
    if (themeId === activeTheme && selectedStoryCaseId === 'case_green_crayon_studio') return;
    sounds.playClick();
    speechNarrator.stop();
    setActiveTheme(themeId);
    setActiveCaseIndex(0);
    setSelectedStoryCaseId(themeId === 'drawing' ? 'case_green_crayon_studio' : null);
    app?.updatePersonalization({ primaryInterest: themeId });
    const nextCases = getThemedScenarioCasesByInterest(themeId);
    const nextScenario = nextCases[0] || getThemedScenarioByInterest(themeId);
    resetCaseState(nextScenario.spokenIntro);
  };

  // 切换同主题下的不同案件（Case 1 / Case 2）
  const handleSwitchCase = (caseIdx: number) => {
    if (caseIdx === activeCaseIndex && !activeExtraCaseDef) return;
    sounds.playCardSelect();
    speechNarrator.stop();
    setActiveCaseIndex(caseIdx);
    setSelectedStoryCaseId(caseIdx === 0 && activeTheme === 'drawing' ? 'case_green_crayon_studio' : null);
    const nextScenario = themeCases[caseIdx] || themeCases[0];
    resetCaseState(nextScenario.spokenIntro);
  };

  // Wave 14：直接切换三大绘本侦探案件（Case 1 绿色蜡笔 / Case 2 植物角水迹 / Case 3 积木高塔微风）
  const handleSelectStorybookCase = (caseId: CrayonDetectiveCaseId) => {
    sounds.playCardSelect();
    speechNarrator.stop();
    setActiveTheme('drawing');
    setActiveCaseIndex(0);
    setSelectedStoryCaseId(caseId);
    const targetDef =
      CRAYON_DETECTIVE_CASES.find((c) => c.id === caseId) || CRAYON_DETECTIVE_CASES[0];
    const nextIntro =
      caseId === 'case_green_crayon_studio'
        ? (getThemedScenarioCasesByInterest('drawing')[0] || getThemedScenarioByInterest('drawing')).spokenIntro
        : targetDef.spokenIntro;
    resetCaseState(nextIntro);
  };

  // Wave 27：切换常规观察镜 / 足迹微光镜
  const handleToggleLensMode = () => {
    const nextMode = detectiveLensMode === 'regular' ? 'trace_glow' : 'regular';
    setDetectiveLensMode(nextMode);
    if (nextMode === 'trace_glow') {
      sounds.playMagnifierChime?.();
      setFeedbackPrompt(
        `${currentCompanion.name}：足迹微光镜开启啦！现场脚印与痕迹光环亮起来了，点一点查看吧！`
      );
    } else {
      sounds.playClick();
      setFeedbackPrompt(`${currentCompanion.name}：已切回常规观察镜，继续按你的节奏查验线索吧。`);
    }
  };
  // Wave 14：开启/关闭黄铜放大镜聚光灯模式
  const handleToggleSpotlight = () => {
    const nextSpotlight = !isSpotlightOn;
    setIsSpotlightOn(nextSpotlight);
    if (nextSpotlight) {
      sounds.playMagnifierChime?.();
      setFeedbackPrompt(
        `${currentCompanion.name}：放大镜聚光灯开启啦！现场线索都围上了温暖的黄铜光圈，快点一点查看吧！`
      );
    } else {
      sounds.playClick();
      setFeedbackPrompt(`${currentCompanion.name}：已收起聚光灯，你可以自由移动放大镜慢慢看。`);
    }
  };

  // 阶段 1：选择初步判断（支持选“还不知道”）
  const handleSelectInitialHypothesis = (hypId: string) => {
    sounds.playCardSelect();
    setInitialHypothesisId(hypId);
    setCaseStatus((prev) => (prev === 'NOT_STARTED' || prev === 'ENDED_EARLY' ? 'EXPLORING' : prev));
    recordDetectiveCaseState(scenario.id, 'EXPLORING');
    const hyp = scenario.initialHypotheses?.find((h) => h.id === hypId);
    if (hyp) {
      if (hyp.isUnknownOption) {
        recordUnknownHonestyChoice(scenario.id);
      }
      setFeedbackPrompt(`${currentCompanion.name}：${hyp.feedbackText}`);
      speechNarrator.speak(hyp.feedbackText, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
    }
  };

  // 阶段 2（P0-03）：选择调查方向仅高亮引导场景目标物，不替孩子自动解锁全部线索
  const handleChooseInvestigationLead = (leadId: string) => {
    const lead = scenario.investigationLeads?.find((l) => l.id === leadId);
    if (!lead) return;
    sounds.playDiscoveryChime();
    setCaseStatus((prev) => (prev === 'NOT_STARTED' || prev === 'ENDED_EARLY' ? 'EXPLORING' : prev));
    recordDetectiveCaseState(scenario.id, 'EXPLORING');
    if (!exploredLeadIds.includes(leadId)) {
      setExploredLeadIds((prev) => [...prev, leadId]);
    }
    setHighlightedHotspotIds([...lead.targetHotspotIds]);
    const targetSpots = currentHotspots.filter((h) => lead.targetHotspotIds.includes(h.id));
    if (targetSpots.length > 0) {
      const firstUnfound = targetSpots.find((s) => !discoveredClueIds.includes(s.id)) || targetSpots[0];
      setLensPos({ x: firstUnfound.xPercent, y: firstUnfound.yPercent });
    }
    const revealedSetNow = new Set(revealedObjectIds);
    const validDiscoveredNow = new Set(
      discoveredClueIds.filter((id) => {
        const s = currentHotspots.find((h) => h.id === id);
        if (!s) return false;
        return !(s.requiresObjectReveal && !revealedSetNow.has(id));
      })
    );
    const hasInspectedLeadTargets =
      lead.targetHotspotIds.length > 0 &&
      lead.targetHotspotIds.every((id) => validDiscoveredNow.has(id));
    const leadPrompt =
      !hasInspectedLeadTargets && lead.unverifiedDiscoverySpokenText
        ? lead.unverifiedDiscoverySpokenText
        : lead.discoverySpokenText;

    setFeedbackPrompt(`${currentCompanion.name}：${leadPrompt}`);
    speechNarrator.speak(leadPrompt, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
  };

  // 阶段 3（P0-02）：发现新证据后修正/确认判断（根据真实已发现线索评估支持/反驳/证据不足）
  const handleReviseHypothesis = (hypId: string) => {
    sounds.playDiscoveryChime();
    const previousJudgmentId = revisedHypothesisId ?? initialHypothesisId;
    setRevisedHypothesisId(hypId);

    const readiness = tryCompleteDetectiveLoop({
      revisedHypothesisId: hypId,
    });
    const evaluation = evaluateHypothesisAgainstEvidence(
      scenario,
      hypId,
      readiness.validDiscoveredClueIds
    );
    setHypothesisEvaluation(evaluation);

    const hyp = scenario.initialHypotheses?.find((h) => h.id === hypId);
    if (hyp?.isUnknownOption) {
      recordUnknownHonestyChoice(scenario.id);
    }

    // 仅当判断真实发生变化且已有发现线索时才计入判断修正次数
    recordHypothesisRevision({
      caseId: scenario.id,
      previousHypothesisId: previousJudgmentId,
      nextHypothesisId: hypId,
      discoveredClueCount: readiness.validDiscoveredClueIds.length,
    });

    if (!readiness.isReadyToComplete) {
      setCaseStatus((prev) => {
        if (prev === 'COMPLETED' || prev === 'COMPLETED_AFTER_REFERENCE') return prev;
        if (chosenNextActionId) return 'ACTION_SELECTED';
        return 'REFLECTING';
      });
    }

    setFeedbackPrompt(evaluation.spokenFeedback);
    speechNarrator.speak(evaluation.spokenFeedback, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
  };

  const resolveActionCopyForDiscoveredSet = (
    choice: DetectiveNextActionChoice,
    validSet: ReadonlySet<string>,
    hasKeyEvidenceFlag: boolean
  ) => {
    const reqIds = choice.requiredClueIds ?? scenario.requiredKeyClueIds ?? [];
    const isActionEvidenceVerified =
      reqIds.length > 0
        ? reqIds.every((id) => validSet.has(id))
        : hasKeyEvidenceFlag;
    return {
      isActionEvidenceVerified,
      label: isActionEvidenceVerified ? choice.label : choice.unverifiedLabel || choice.label,
      feedbackText: isActionEvidenceVerified
        ? choice.feedbackText
        : choice.unverifiedFeedbackText || choice.feedbackText,
      consequenceBenefit: isActionEvidenceVerified
        ? choice.consequenceBenefit
        : choice.unverifiedConsequenceBenefit || choice.consequenceBenefit,
      consequenceTradeoff: isActionEvidenceVerified
        ? choice.consequenceTradeoff
        : choice.unverifiedConsequenceTradeoff || choice.consequenceTradeoff,
      worldChangeSummary: isActionEvidenceVerified
        ? choice.worldChangeSummary
        : choice.unverifiedWorldChangeSummary || choice.worldChangeSummary,
    };
  };

  // 阶段 4（P0-01 / P1-02）：选择下一步行动并观察场景与角色反应
  const handleSelectNextAction = (actionId: string) => {
    const choice = scenario.nextActionChoices?.find((c) => c.id === actionId);
    if (!choice) return;
    sounds.playCardSelect();
    setChosenNextActionId(actionId);

    const readiness = tryCompleteDetectiveLoop({
      chosenNextActionId: actionId,
    });

    if (!readiness.isReadyToComplete) {
      setCaseStatus((prev) =>
        prev === 'COMPLETED' || prev === 'COMPLETED_AFTER_REFERENCE' ? prev : 'ACTION_SELECTED'
      );
      recordDetectiveCaseState(scenario.id, 'ACTION_SELECTED');
    }

    const validSet = new Set(readiness.validDiscoveredClueIds);
    const resolvedAction = resolveActionCopyForDiscoveredSet(
      choice,
      validSet,
      readiness.hasKeyEvidence
    );
    const spoken = resolvedAction.worldChangeSummary
      ? `${resolvedAction.feedbackText} ${resolvedAction.worldChangeSummary}`
      : resolvedAction.feedbackText;
    setFeedbackPrompt(spoken);
    speechNarrator.speak(spoken, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
  };

  /**
   * Sprint 1.2 任务一：修复真实场景触控与物体发现机制
   * 1. 需要掀开、拨开的物体 (requiresObjectReveal)，第一次操作只改变遮挡状态 (revealedObjectIds)，不加入已获证据；
   * 2. 完成揭示动作后，第二次触碰才真正获取对应的隐藏证据 (discoveredClueIds)；
   * 3. 尚未获得的证据不能进入线索册或归类盒。
   */
  const inspectSceneObject = (spot: HotspotEvidence) => {
    setLensPos({ x: spot.xPercent, y: spot.yPercent });
    setActiveHotspot(spot);
    setCaseStatus((prev) => (prev === 'NOT_STARTED' || prev === 'ENDED_EARLY' ? 'EXPLORING' : prev));
    recordDetectiveCaseState(scenario.id, 'EXPLORING');

    // 第 1 次点击需要掀开/拨开的遮挡物：只改变遮挡状态，不获取隐藏证据
    if (spot.requiresObjectReveal && !revealedObjectIds.includes(spot.id)) {
      sounds.playCardSelect();
      const nextRevealed = [...revealedObjectIds, spot.id];
      setRevealedObjectIds(nextRevealed);
      setSelectedClueId(null);

      const revealPrompt =
        spot.id === 'hs_curtain'
          ? '窗帘已经掀开一角，露出了底下的绿色蜡笔！再点一次完成取证并记进线索册吧！'
          : spot.id === 'hs_nature_leaf_pile'
            ? '红枫叶堆已经拨开，露出了底下的半个空帽壳！再点一次仔细检查并收进线索册吧！'
            : spot.unrevealedPrompt ||
              `已经${spot.interactionVerb || '掀开'}「${spot.name}」，再点一次获取里面的隐藏证据吧！`;
      setFeedbackPrompt(revealPrompt);
      speechNarrator.speak(revealPrompt, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
      return;
    }

    // 已完成揭示（或无需揭示的普通物体）：真正获取证据
    setSelectedClueId(spot.id);
    const isFirstTimeDiscovery = !discoveredClueIds.includes(spot.id);
    const priorClues = discoveredClueIds;

    if (isFirstTimeDiscovery) {
      sounds.playMagnifierChime?.();
      const nextClues = [...discoveredClueIds, spot.id];
      setDiscoveredClueIds(nextClues);

      const nextReadiness = tryCompleteDetectiveLoop({
        discoveredClueIds: nextClues,
      });

      // 若已选过修正判断，随着新证据加入实时刷新证据支撑评估
      if (revisedHypothesisId) {
        setHypothesisEvaluation(
          evaluateHypothesisAgainstEvidence(
            scenario,
            revisedHypothesisId,
            nextReadiness.validDiscoveredClueIds
          )
        );
      }
    } else {
      sounds.playClick();
    }

    const orderFeedback = getOrderAwareDiscoveryFeedback(
      scenario,
      spot,
      isFirstTimeDiscovery ? priorClues : priorClues.filter((id) => id !== spot.id)
    );
    setFeedbackPrompt(orderFeedback);
    speechNarrator.speak(spot.spokenText, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
  };

  // Sprint 1.2 任务一：场景空白区域仅负责移动放大镜，绝不重复触发物体检查
  const updateLensOnBlankArea = (e: React.PointerEvent<HTMLDivElement>) => {
    const targetEl = e.target as HTMLElement | null;
    if (targetEl && targetEl.closest('button')) {
      return;
    }
    if (!sceneContainerRef.current) return;
    const rect = sceneContainerRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;

    const xPct = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(5, Math.min(95, ((clientY - rect.top) / rect.height) * 100));

    setLensPos({ x: xPct, y: yPct });
    setStageSpecular({ x: xPct, y: yPct, active: true });
  };

  const updateStageTiltFromPointer = (e: React.PointerEvent<HTMLDivElement>, draggingNow: boolean) => {
    if (reducedMotion || draggingNow || !sceneContainerRef.current) {
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl &&
      typeof targetEl.closest === 'function' &&
      targetEl.closest('svg, button, input, a, [data-no-stage-tilt="true"]')
    ) {
      return;
    }
    const rect = sceneContainerRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setStageTilt({
      x: Number((-ny * 4).toFixed(3)) || 0,
      y: Number((nx * 4).toFixed(3)) || 0,
    });
    setStageSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  const resetStageTilt = () => {
    setIsDraggingLens(false);
    setStageTilt({ x: 0, y: 0 });
    setStageSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  useEffect(() => {
    if (reducedMotion) {
      resetStageTilt();
    }
  }, [reducedMotion]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      resetStageTilt();
    });
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrollActivityLocked()) {
      resetStageTilt();
      return;
    }
    if (isTouchPointerEvent(e) && !isSpotlightOn) {
      resetStageTilt();
      return;
    }
    if (isDraggingLens) {
      setStageTilt({ x: 0, y: 0 });
      updateLensOnBlankArea(e);
      return;
    }
    if (isTouchPointerEvent(e)) {
      return;
    }
    updateStageTiltFromPointer(e, false);
  };

  const handleSceneClick = (e: React.PointerEvent<HTMLDivElement>) => {
    updateLensOnBlankArea(e);
  };

  // 物体按钮独立处理检查
  const handleDirectInspect = (spot: HotspotEvidence) => {
    inspectSceneObject(spot);
  };

  // 选择放置卡片（仅限已真正获得的证据）
  const handleSelectCard = (clueId: string) => {
    if (!discoveredClueIds.includes(clueId)) return;
    sounds.playClick();
    setSelectedClueId(clueId === selectedClueId ? null : clueId);
    const clue = currentHotspots.find((h) => h.id === clueId);
    if (clue) {
      setActiveHotspot(clue);
      speechNarrator.speak(clue.spokenText, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
    }
  };

  // 放置到目标箩筐（严格拦截尚未完成揭示或尚未获取的证据）
  const handlePlaceIntoBasket = (basketId: SortingBasketType, explicitClueId?: string) => {
    const targetId = explicitClueId ?? selectedClueId ?? activeHotspot?.id ?? null;
    if (!targetId) {
      setFeedbackPrompt('先在场景里点一件线索物体，再点要放进的盒子吧！');
      return;
    }

    const clue = currentHotspots.find((h) => h.id === targetId);
    if (!clue) return;

    if (!discoveredClueIds.includes(targetId)) {
      setFeedbackPrompt('这条线索还没有完成现场取证，先在场景里再次点击获取证据吧！');
      return;
    }

    if (clue.requiresObjectReveal && !revealedObjectIds.includes(targetId)) {
      setFeedbackPrompt('先掀开遮挡物并再次点击获取证据，才能放进归类盒哦！');
      return;
    }

    sounds.playWoodLatch?.();
    const evaluation = evaluateThemedCluePlacement(clue.category, basketId);

    if (!attemptedClueIds.includes(clue.id)) {
      setAttemptedClueIds((prev) => [...prev, clue.id]);
      recordClueClassificationAttempt(evaluation.isMatch);
    }

    const nextPlacements: Record<string, SortingBasketType> = {
      ...placements,
      [targetId]: basketId,
    };
    setPlacements(nextPlacements);

    const readiness = tryCompleteDetectiveLoop({
      placements: nextPlacements,
    });

    if (!readiness.isReadyToComplete) {
      setCaseStatus((prev) => {
        if (prev === 'COMPLETED' || prev === 'COMPLETED_AFTER_REFERENCE' || prev === 'ACTION_SELECTED') {
          return prev;
        }
        return 'REFLECTING';
      });
    }

    setSelectedClueId(null);
    setFeedbackPrompt(evaluation.spokenFeedback);
    speechNarrator.speak(evaluation.spokenFeedback, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
  };

  // 撤销某卡片的放置
  const handleUndoPlacement = (clueId: string) => {
    sounds.playClick();
    setPlacements((prev) => {
      const copy = { ...prev };
      delete copy[clueId];
      return copy;
    });
    setFeedbackPrompt('已将线索卡放回待分堆，随时可以重新摆放。');
  };

  // 重置整个房间
  const handleResetGame = () => {
    sounds.playClick();
    resetCaseState('已重新整理场景，拿起放大镜重新找找吧！');
    speechNarrator.speak('已重新整理场景，拿起放大镜重新找找吧！', undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
  };

  /**
   * Sprint 1.2 任务二：打开侦探破案手册
   * 1. 调用 evaluateDetectiveCaseCompletionReadiness 检查真实认知闭环；
   * 2. 未达标时提前查看完整参考结局 -> 记为 ENDED_EARLY 并标记 hasViewedReferenceBeforeCompletion = true；
   * 3. 提前查看完整答案后继续探索完成 -> 记为 COMPLETED_AFTER_REFERENCE（辅助完成），与独立完成严格区分。
   */
  const handleOpenSynthesis = () => {
    sounds.playDiscoveryChime();
    setShowFullEarlyReference(false);
    setIsSynthesisOpen(true);

    const readiness = tryCompleteDetectiveLoop();

    if (
      !readiness.isReadyToComplete &&
      caseStatus !== 'COMPLETED' &&
      caseStatus !== 'COMPLETED_AFTER_REFERENCE'
    ) {
      setHasViewedReferenceBeforeCompletion(true);
      setCaseStatus('ENDED_EARLY');
      recordDetectiveCaseState(scenario.id, 'ENDED_EARLY');
      const missingHint =
        readiness.missingStepDescriptions[0] ||
        '完成关键物证查验、线索归类、判断核对与行动选择';
      const earlyMsg = `你打开了侦探参考手册！目前还差一步：${missingHint}。提前看参考不会直接算作独立破案完成哦，随时可以回现场继续探索。`;
      setFeedbackPrompt(earlyMsg);
      speechNarrator.speak(earlyMsg, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
      return;
    }

    const summarySpeech = scenario.resolutionSummary
      ? `太棒了小侦探！${scenario.resolutionSummary}`
      : '太棒了小侦探！我们完成了完整的现场取证与破案闭环。';
    speechNarrator.speak(summarySpeech, undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
  };

  const handleExitGame = () => {
    speechNarrator.stop();
    onExit();
  };

  if (!isApproved) {
    return (
      <div data-testid="audit-gate-blocked" className="qy-book-surface qy-storybook-parchment qy-paper-cream p-6 sm:p-8 bg-[var(--qy-ochre-bg)] rounded-3xl border-2 border-[var(--qy-ochre-border)] text-[var(--qy-pebble-ink)] text-center space-y-4 my-4 max-w-xl mx-auto">
        <div className="w-16 h-16 bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] rounded-2xl flex items-center justify-center mx-auto shadow-inner">
          <ClueVisualIcon icon="🌱" className="w-9 h-9" />
        </div>
        <h3 className="text-lg sm:text-xl font-black text-[var(--qy-ochre-ink)]">这个小游戏暂时休息中</h3>
        <p className="text-xs sm:text-sm text-[var(--qy-pebble-ink)] leading-relaxed font-medium">
          身边的大人在家庭设置里暂时收起了「蜡笔侦探」，你可以先回小岛去呼吸角、晴雨气象台或玩别的小剧场哦！
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleExitGame}
            className="min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-6 py-3 bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-md text-[var(--qy-paper-cream-0)] font-black rounded-2xl text-sm active:scale-[0.97] transition-all motion-reduce:transition-none cursor-pointer shadow-sm flex items-center justify-center"
          >
            回小岛玩其他活动
          </button>
        </div>
      </div>
    );
  }

  // 计算当前放对盒子的卡片数（仅统计已真正获取的证据）
  const correctlySortedCount = currentHotspots.filter((h) => {
    if (!discoveredClueIds.includes(h.id)) return false;
    const placed = placements[h.id];
    if (!placed) return false;
    return evaluateThemedCluePlacement(h.category, placed).isMatch;
  }).length;

  const selectedActionObj = scenario.nextActionChoices?.find((c) => c.id === chosenNextActionId) || null;
  const currentReadiness = evaluateDetectiveCaseCompletionReadiness({
    scenario,
    discoveredClueIds,
    revealedObjectIds,
    placements,
    initialHypothesisId,
    revisedHypothesisId,
    chosenNextActionId,
    hasViewedReferenceBeforeCompletion,
  });
  const validDiscoveredSet = new Set(currentReadiness.validDiscoveredClueIds);
  const resolvedSelectedAction = selectedActionObj
    ? resolveActionCopyForDiscoveredSet(
        selectedActionObj,
        validDiscoveredSet,
        currentReadiness.hasKeyEvidence
      )
    : null;

  const currentGoalText = currentReadiness.isReadyToComplete
    ? '🌟 已完成全部侦探步骤！可以打开破案手册查看复盘啦'
    : !initialHypothesisId && discoveredClueIds.length === 0
      ? '🎯 当前目标：先选一个初步想法，再点场景里的物体寻找关键证据'
      : !currentReadiness.hasKeyEvidence
        ? '🎯 当前目标：点击场景物体（遮挡物点第 1 下掀开、第 2 下取证）集齐关键证据'
        : !currentReadiness.hasAttemptedSorting || !currentReadiness.hasValidSortedClue
          ? '🎯 当前目标：把找到的线索卡放进正确的「分一分」分类盒'
          : !currentReadiness.hasCheckedHypothesisWithEvidence
            ? '🎯 当前目标：在「4 · 辨一辨」对照物证确认或修正你的判断'
            : '🎯 当前目标：在「5 · 试行动」选一个与当前信息相称的做法';

  const currentJudgmentLabel =
    scenario.initialHypotheses?.find((h) => h.id === (revisedHypothesisId ?? initialHypothesisId))?.label ||
    '尚未选择判断（保留思考空间）';

  const coachAdvice = deriveAdventureSmartCoachAdvice({
    gameId: 'detective',
    companionId: currentCompanion.id,
    hasInitialHypothesis: Boolean(initialHypothesisId),
    inspectedClueCount: currentReadiness.validDiscoveredClueIds.length,
    hasKeyEvidence: currentReadiness.hasKeyEvidence,
    sortedCount: correctlySortedCount,
    hasRevisedHypothesis: Boolean(revisedHypothesisId),
    hasChosenAction: Boolean(chosenNextActionId),
    isSpotlightOn,
    detectiveLensMode,
    isCaseComplete:
      caseStatus === 'COMPLETED' ||
      caseStatus === 'COMPLETED_AFTER_REFERENCE' ||
      currentReadiness.isReadyToComplete,
  });

  return (
    <div
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface qy-storybook-parchment qy-paper-cream w-full min-w-0 max-w-4xl mx-auto bg-[var(--qy-pebble-bg)] rounded-3xl border-2 border-[var(--qy-pebble-border)] shadow-[var(--qy-shadow-lift-2)] overflow-hidden flex flex-col"
    >
      {/* 仅独立打开时展示 2.5D 外层剧场横幅与完整顶栏；嵌入游戏集时改用紧凑状态条，确保立体互动区一屏直达 */}
      {!embeddedInHub ? (
        <>
          {/* Stage 11.3: 彩色蜡笔侦探专属 2.5D 树洞松鼠与画桌放大镜动态绘本横幅 */}
          <div
            data-testid="v2-game-stage-crayon-detective"
            data-3d-stage="true"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            className="qy-3d-diorama-stage relative w-full h-32 sm:h-40 overflow-hidden border-b-2 border-[var(--qy-ochre-border)]/80"
          >
            <div className="qy-3d-diorama-plane relative w-full h-full">
              <div
                aria-hidden="true"
                style={{
                  backgroundImage: "url('/visual-v2/scene-stage/game_crayon_detective.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center 52%',
                }}
                className="qy-3d-backdrop absolute inset-0 qy-scene-breathe"
              />
              <LivingStorybookStageOverlay theme="game_crayon_detective" compact={true} mode="ambient-only" />
              <div className="qy-3d-foreground absolute bottom-2 inset-x-3.5 z-25 flex items-center justify-between text-xs font-black text-[var(--qy-ochre-ink)] pointer-events-none">
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--qy-ochre-bg)]/92 border border-[var(--qy-ochre-border)]/80 shadow-2xs">
                  🖍️ 彩色蜡笔侦探 · 树屋美术角实景剧场
                </span>
                <span className="hidden sm:inline px-2.5 py-0.5 rounded-full bg-[var(--qy-ochre-bg)]/92 border border-[var(--qy-ochre-border)]/80 text-[var(--qy-ochre-ink)] shadow-2xs">
                  掀开窗帘找真正线索 · 分清事实与猜测
                </span>
              </div>
            </div>
          </div>

          {/* 顶部紧凑状态与安全退出栏 */}
          <div className="bg-[#FAF7F0] px-3 py-1.5 sm:px-3.5 sm:py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 min-w-0 border-b border-[var(--qy-ochre-border)]">
            <div className="flex items-center gap-2 min-w-0 flex-1 basis-full sm:basis-auto">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[var(--qy-ochre-bg)]/90 flex items-center justify-center shrink-0 shadow-xs">
                <MagnifierLensSvg className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--qy-ochre-ink)]" />
              </div>
              <div className="min-w-0">
                <span
                  data-testid="v2-game-crayon-pinyin"
                  className="text-xs font-bold text-[var(--qy-ochre-ink)]/90 tracking-wide block leading-snug mb-0.5 break-words"
                >
                  {MINI_GAME_PINYIN_LEXICON.game_crayon_detective.pinyin}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-sm sm:text-lg font-black text-[var(--qy-ochre-ink)] break-words">
                    {MINI_GAME_PINYIN_LEXICON.game_crayon_detective.title}
                  </h2>
                  <span className="text-xs font-bold text-[var(--qy-pebble-ink)] break-words">{scenario.sceneTitle}</span>
                  <span
                    data-testid="detective-case-status-badge"
                    data-status={caseStatus}
                    className={`text-xs font-black px-2 py-0.5 rounded-full ${
                      caseStatus === 'COMPLETED'
                        ? 'bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)]'
                        : caseStatus === 'COMPLETED_AFTER_REFERENCE'
                          ? 'bg-[var(--qy-twilight-ink)] text-[var(--qy-paper-cream-0)]'
                          : caseStatus === 'ENDED_EARLY'
                            ? 'bg-[var(--qy-pebble-bg)] text-[var(--qy-pebble-ink)]'
                            : 'bg-[var(--qy-ochre-bg)]/90 text-[var(--qy-ochre-ink)]'
                    }`}
                  >
                    {CASE_STATUS_LABELS[caseStatus]}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-xs text-[var(--qy-ochre-ink)]">
                  <span>找：{scenario.missingItemLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold">线索 {discoveredClueIds.length}/{currentHotspots.length}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[var(--qy-moss-ink)]">
                    已破案 {experienceMetrics.completedDetectiveCaseIds.length} 起
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => speechNarrator.speak(feedbackPrompt, undefined, undefined, { speakerId, sceneId: 'crayon_detective' })}
                className="qy-3d-clay-pill min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-h-[56px] sm:min-h-[56px] px-2.5 py-1 rounded-xl bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] text-xs font-bold flex items-center gap-1 cursor-pointer"
                aria-label="重听语音引导"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
                <span className="hidden sm:inline">重听提示</span>
              </button>
              <button
                type="button"
                onClick={handleExitGame}
                className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] sm:min-h-[56px] px-2.5 py-1 rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] text-xs font-bold cursor-pointer flex items-center justify-center"
                aria-label="离开侦探社"
              >
                离开
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-[#FAF7F0] px-2.5 py-0.5 flex items-center justify-between gap-2 min-w-0 border-b border-[var(--qy-ochre-border)]">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            <span
              data-testid="detective-case-status-badge"
              data-status={caseStatus}
              className={`text-xs font-black px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                caseStatus === 'COMPLETED'
                  ? 'bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)]'
                  : caseStatus === 'COMPLETED_AFTER_REFERENCE'
                    ? 'bg-[var(--qy-twilight-ink)] text-[var(--qy-paper-cream-0)]'
                    : caseStatus === 'ENDED_EARLY'
                      ? 'bg-[var(--qy-pebble-bg)] text-[var(--qy-pebble-ink)]'
                      : 'bg-[var(--qy-ochre-bg)]/90 text-[var(--qy-ochre-ink)]'
              }`}
            >
              {CASE_STATUS_LABELS[caseStatus]}
            </span>
            <span className="text-xs font-bold text-[var(--qy-ochre-ink)] whitespace-nowrap shrink-0">
              线索 {discoveredClueIds.length}/{currentHotspots.length}
            </span>
            <span className="hidden sm:inline text-xs font-bold text-[var(--qy-moss-ink)] whitespace-nowrap shrink-0">
              · 已破案 {experienceMetrics.completedDetectiveCaseIds.length} 起
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => speechNarrator.speak(feedbackPrompt, undefined, undefined, { speakerId, sceneId: 'crayon_detective' })}
              className="qy-3d-clay-pill min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1 rounded-xl bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0"
              aria-label="重听语音引导"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
              <span className="hidden sm:inline">重听</span>
            </button>
            <button
              type="button"
              onClick={handleResetGame}
              className="qy-3d-clay-pill min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1 rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] text-xs font-bold cursor-pointer flex items-center justify-center shrink-0"
              aria-label="重新整理本案场景"
            >
              重来
            </button>
          </div>
        </div>
      )}

      {/* 紧凑侦探任务控制台：移动端两行单排横滑（<= 124px），桌面端合并单行（<= 64px），确保立体调查区首屏可见 */}
      <div className="bg-[var(--qy-ochre-bg)]/70 px-2 py-1 border-b border-[var(--qy-ochre-border)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1 min-w-0">
        <div
          role="tablist"
          aria-label="选择侦探场景兴趣主题"
          className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar min-h-[56px] shrink-0"
        >
          {(Object.keys(INTEREST_ACTIVITIES) as InterestActivityId[]).map((themeKey) => {
            const act = INTEREST_ACTIVITIES[themeKey];
            const isCurrent = activeTheme === themeKey;
            return (
              <button
                key={themeKey}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => handleSwitchTheme(themeKey)}
                className={`qy-3d-clay-pill min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap ${
                  isCurrent
                    ? 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] text-[var(--qy-pebble-ink)] shadow-xs ring-2 ring-[var(--qy-ochre-border)]'
                    : 'bg-[var(--qy-paper-cream-0)]/85 hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border border-[var(--qy-pebble-border)]'
                }`}
                aria-label={`切换为${act.label}主题`}
              >
                <InterestBadgeSvg interestId={themeKey} className="w-3.5 h-3.5 shrink-0" />
                <span>{act.label}</span>
              </button>
            );
          })}
        </div>

        {/* 案件切换 + 放大镜聚光灯机关（单行横滑 + 右侧常驻聚光灯按钮） */}
        <div
          data-testid="crayon-case-selector"
          className="flex items-center justify-between gap-1.5 min-w-0 flex-1"
        >
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar min-h-[56px] min-w-0 flex-1">
            {CRAYON_DETECTIVE_CASES.map((caseDef) => {
              const isCurrentStoryCase =
                (caseDef.id === 'case_green_crayon_studio' &&
                  activeTheme === 'drawing' &&
                  activeCaseIndex === 0 &&
                  !activeExtraCaseDef) ||
                activeExtraCaseDef?.id === caseDef.id;
              const shortCaseTitleMap: Record<number, string> = {
                1: '案件一 · 蜡笔',
                2: '案件二 · 水迹',
                3: '案件三 · 积木',
                4: '案件四 · 铃鼓',
                5: '案件五 · 果酱',
                6: '案件六 · 沙池',
              };
              const shortCaseTitle = shortCaseTitleMap[caseDef.caseNumber] ?? caseDef.title;
              return (
                <button
                  key={caseDef.id}
                  type="button"
                  data-testid={`crayon-case-tab-${caseDef.id}`}
                  aria-label={caseDef.caseBadge}
                  aria-pressed={isCurrentStoryCase}
                  onClick={() => handleSelectStorybookCase(caseDef.id)}
                  className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1 rounded-xl border-2 text-xs font-black cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap ${
                    isCurrentStoryCase
                      ? 'bg-[var(--qy-ochre-ink)] hover:bg-[#463013] text-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)] shadow-2xs'
                      : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)] hover:border-[var(--qy-ochre-border)]'
                  }`}
                >
                  <span>{shortCaseTitle}</span>
                </button>
              );
            })}

            {themeCases.length > 1 && activeTheme !== 'drawing' && (
              themeCases.map((c, idx) => {
                const isCurrentCase = idx === activeCaseIndex;
                const isSolved = experienceMetrics.completedDetectiveCaseIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`switch-case-${idx + 1}`}
                    onClick={() => handleSwitchCase(idx)}
                    className={`qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] px-2.5 py-1 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap ${
                      isCurrentCase
                        ? 'bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] text-[var(--qy-paper-cream-0)] shadow-xs'
                        : 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-pebble-ink)] hover:bg-[var(--qy-moss-bg)] border border-[var(--qy-pebble-border)]'
                    }`}
                    aria-label={`切换到案件${idx + 1}：${c.sceneTitle}`}
                  >
                    <span>案件 {idx + 1}</span>
                    {isSolved && <span aria-hidden="true">✓</span>}
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            data-testid="crayon-spotlight-toggle"
            aria-pressed={isSpotlightOn}
            aria-label={isSpotlightOn ? '关闭放大镜聚光灯' : '开启放大镜聚光灯'}
            onClick={handleToggleSpotlight}
            className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-2.5 py-1 rounded-xl border-2 text-xs font-black cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap ${
              isSpotlightOn
                ? 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)] shadow-xs'
                : 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-pebble-ink)] border-[var(--qy-ochre-border)] hover:bg-[var(--qy-ochre-bg)]'
            }`}
          >
            <MagnifierLensSvg className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">{isSpotlightOn ? '聚光灯·亮' : '聚光灯'}</span>
            <span className="hidden sm:inline">{isSpotlightOn ? '聚光灯 · 已点亮' : '放大镜聚光灯'}</span>
          </button>
        </div>
      </div>

      {/* P1-01 & Sprint 1.2 任务五：立体探索舞台首屏直达，目标条与同伴提示置入舞台紧邻下方 */}
      <div className="p-2 sm:p-3 space-y-2">
        {/* 1. 核心探索场景画布 (Scene-First 3D Diorama Interactive Canvas) */}
        <div
          ref={sceneContainerRef}
          data-testid="crayon-3d-stage"
          data-3d-stage="true"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement | null)?.closest('svg, button, input, a, [data-no-stage-tilt="true"]')) return;
            if (isScrollActivityLocked()) return;
            if (isTouchPointerEvent(e) && !isSpotlightOn) return;
            setIsDraggingLens(true);
            setStageTilt({ x: 0, y: 0 });
            handleSceneClick(e);
          }}
          onPointerMove={handlePointerMove}
          onPointerUp={resetStageTilt}
          onPointerCancel={resetStageTilt}
          onPointerLeave={resetStageTilt}
          className={`qy-3d-diorama-stage relative w-full h-[260px] min-h-[248px] sm:h-[288px] sm:min-h-[260px] rounded-2xl border-2 border-[var(--qy-ochre-border)] overflow-hidden cursor-crosshair ${isSpotlightOn ? 'touch-none' : 'touch-pan-y'} select-none shadow-inner bg-[var(--qy-ochre-bg)]`}
          aria-label="侦探探索小房间全景"
        >
          <div
            className="qy-3d-diorama-plane relative w-full h-full"
            style={
              reducedMotion || isDraggingLens
                ? undefined
                : { transform: `rotateX(${stageTilt.x}deg) rotateY(${stageTilt.y}deg)` }
            }
          >
            {/* Clipped backdrop layer: painted room, oak desk, perspective floor grid, SVG environment & warm brass specular */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            >
              {activeTheme !== 'sports' && activeTheme !== 'puzzle' && (
                <>
                  <img
                    src="/visual-v2/scene-stage/game_crayon_detective.webp"
                    alt=""
                    draggable={false}
                    className={`qy-3d-backdrop pointer-events-none absolute inset-0 w-full h-full object-cover select-none ${activeTheme === 'nature' ? 'opacity-45' : 'opacity-85'}`}
                  />
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#FAF7F0]/35" />
                  <img
                    src="/visual-v2/scene-stage/l2_mid_workbench_rgba.webp"
                    alt=""
                    draggable={false}
                    className="qy-3d-midground pointer-events-none absolute inset-x-0 bottom-0 w-full h-[42%] object-cover object-bottom opacity-75 select-none"
                  />
                </>
              )}
              <div className="qy-diorama-floor-grid pointer-events-none absolute inset-x-0 bottom-0 h-[55%] opacity-85" />
              <div className="qy-3d-backdrop absolute inset-0">
                <DetectiveEnvironmentSceneSvg
                  themeId={activeTheme}
                  scenarioId={scenario.id}
                  revealedObjectIds={revealedObjectIds}
                  selectedActionId={chosenNextActionId}
                />
              </div>
              {isSpotlightOn ? (
                <div
                  data-testid="crayon-spotlight-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 border-4 border-[var(--qy-ochre-border)] rounded-2xl"
                  style={{
                    background: `radial-gradient(circle 125px at ${lensPos.x}% ${lensPos.y}%, rgba(255, 246, 214, 0.14) 0%, rgba(72, 54, 34, 0.24) 72%, rgba(44, 33, 20, 0.34) 100%)`,
                  }}
                />
              ) : null}
              <div
                aria-hidden="true"
                className="qy-3d-specular"
                style={
                  {
                    '--qy-specular-x': `${stageSpecular.x}%`,
                    '--qy-specular-y': `${stageSpecular.y}%`,
                    opacity: reducedMotion || (!stageSpecular.active && !isSpotlightOn) ? 0 : 1,
                  } as React.CSSProperties
                }
              />
            </div>

            {/* 场景热点物体（3D 凸起木牌/圆徽标 + 接地阴影 + 已取证勾标 + 智能引导柔光脉动） */}
            {currentHotspots.map((spot) => {
              const isDiscovered = discoveredClueIds.includes(spot.id);
              const isHighlighted = highlightedHotspotIds.includes(spot.id) && !isDiscovered;
              const isRevealed = revealedObjectIds.includes(spot.id);
              const isThoughtBubble = spot.category === 'INFERENCE';
              const isUnknownSpot = spot.category === 'UNKNOWN';
              const isKeySpot = (scenario.requiredKeyClueIds ?? []).includes(spot.id);
              const isTraceGlowSpot =
                detectiveLensMode === 'trace_glow' &&
                (Boolean(spot.footprintGlowHint) || spot.category === 'FACT');
              const shouldCoachPulse =
                !reducedMotion &&
                !isDiscovered &&
                ((coachAdvice.pulseTarget === 'scene-hotspot' && spot.category === 'FACT') ||
                  (coachAdvice.pulseTarget === 'key-hotspot' && isKeySpot));

              return (
                <button
                  key={spot.id}
                  type="button"
                  data-testid={`scene-hotspot-${spot.id}`}
                  data-category={spot.category}
                  data-highlighted={isHighlighted ? 'true' : 'false'}
                  data-spotlight={isSpotlightOn ? 'true' : 'false'}
                  data-trace-glow={isTraceGlowSpot ? 'true' : 'false'}
                  data-revealed={isRevealed ? 'true' : 'false'}
                  data-discovered={isDiscovered ? 'true' : 'false'}
                  data-no-stage-tilt="true"
                  onPointerDown={(e) => {
                    e?.stopPropagation?.();
                  }}
                  onTouchStart={(e) => {
                    e?.stopPropagation?.();
                  }}
                  onClick={(e) => {
                    e?.stopPropagation?.();
                    handleDirectInspect(spot);
                  }}
                  style={{
                    left: `${spot.xPercent}%`,
                    top: `${spot.yPercent}%`,
                  }}
                  className={`qy-3d-standee qy-3d-clay-pill focus-visible:ring-4 absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-1 sm:px-2.5 sm:py-1.5 max-w-[132px] sm:max-w-none rounded-2xl transition-all motion-reduce:transition-none duration-300 min-w-[56px] min-h-[56px] flex flex-col items-center justify-center cursor-pointer border-b-4 ${
                    isSpotlightOn || isTraceGlowSpot ? 'ring-4 ring-[var(--qy-ochre-border)] shadow-lg ' : ''
                  }${shouldCoachPulse ? 'qy-3d-coach-pulse ' : ''}${
                    isDiscovered
                      ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] scale-105 shadow-md ring-4 ring-[var(--qy-ochre-border)]/90 border-2 border-[var(--qy-ochre-border)]'
                      : isRevealed && spot.requiresObjectReveal
                        ? 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] scale-110 shadow-lg ring-4 ring-[var(--qy-moss-border)] border-2 border-[var(--qy-moss-border)]'
                        : isHighlighted
                          ? 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] scale-110 shadow-lg ring-4 ring-[var(--qy-twilight-border)] border-2 border-[var(--qy-twilight-border)]'
                          : isThoughtBubble
                            ? 'bg-[var(--qy-ochre-bg)]/95 text-[var(--qy-ochre-ink)] border-2 border-dashed border-[var(--qy-ochre-border)] shadow-xs'
                            : isUnknownSpot
                              ? 'bg-[var(--qy-twilight-bg)]/95 text-[var(--qy-twilight-ink)] border-2 border-[var(--qy-twilight-border)] shadow-xs'
                              : 'bg-[var(--qy-paper-cream-0)]/95 text-[var(--qy-pebble-ink)] hover:scale-105 shadow-sm border-2 border-[var(--qy-pebble-border)]'
                  }`}
                  aria-label={`查看${spot.name}`}
                >
                  {isDiscovered && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 -right-1.5 px-1.5 py-0.2 rounded-full bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)] text-xs font-black leading-tight shadow-xs"
                    >
                      ✓
                    </span>
                  )}
                  <ClueVisualIcon icon={spot.icon} clueId={spot.id} category={spot.category} className="w-5 h-5 sm:w-7 sm:h-7" />
                  <span className="text-xs font-black leading-tight mt-0.5 max-w-[78px] sm:max-w-[104px] truncate">
                    {spot.requiresObjectReveal && !isRevealed
                      ? spot.interactionVerb || spot.name
                      : spot.requiresObjectReveal && isRevealed && !isDiscovered
                        ? `点取：${spot.name}`
                        : spot.name}
                  </span>
                </button>
              );
            })}

            {/* 物理仿真 3D 黄铜光学放大镜浮层 */}
            <div
              style={{
                left: `${lensPos.x}%`,
                top: `${lensPos.y}%`,
              }}
              className="qy-3d-foreground absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-75"
            >
              <div className="qy-3d-brass-lens relative overflow-hidden w-20 h-20 sm:w-24 sm:h-24 rounded-full backdrop-blur-[1px] ring-2 ring-[var(--qy-ochre-border)]/60 flex items-end justify-center pb-1">
                <span
                  aria-hidden="true"
                  className="qy-3d-specular"
                  style={
                    {
                      '--qy-specular-x': '32%',
                      '--qy-specular-y': '28%',
                      opacity: reducedMotion ? 0 : 0.95,
                    } as React.CSSProperties
                  }
                />
                <span className="relative z-10 text-xs font-black text-[var(--qy-ochre-ink)] bg-[var(--qy-paper-cream-0)]/95 px-2 py-0.5 rounded-full shadow-2xs border border-[var(--qy-ochre-border)] whitespace-nowrap truncate max-w-[96px]">
                  {activeHotspot ? (
                    activeHotspot.name
                  ) : (
                    <>
                      <span className="sm:hidden">点一点</span>
                      <span className="hidden sm:inline">点物体调查</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 舞台下方双档痕迹放大镜切换条（不占用舞台上方空间，保持手机首屏 y <= 360px） */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--qy-paper-cream-0)]/90 rounded-xl border border-[var(--qy-ochre-border)] px-2.5 py-1.5 min-w-0">
          <button
            type="button"
            data-testid="detective-lens-mode-toggle"
            data-lens-mode={detectiveLensMode}
            aria-pressed={detectiveLensMode === 'trace_glow'}
            onClick={handleToggleLensMode}
            className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] px-3 py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer flex items-center gap-1.5 shrink-0 ${
              detectiveLensMode === 'trace_glow'
                ? 'bg-[var(--qy-ochre-ink)] hover:bg-[#463013] text-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)] shadow-xs'
                : 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
            }`}
          >
            <MagnifierLensSvg className="w-4 h-4 shrink-0" />
            <span>{detectiveLensMode === 'trace_glow' ? '足迹微光镜' : '常规观察镜'}</span>
          </button>
          <span
            data-testid="detective-lens-mode-hint"
            className="flex-1 min-w-0 text-xs font-bold text-[var(--qy-pebble-ink)] break-words"
          >
            {detectiveLensMode === 'trace_glow'
              ? activeHotspot &&
                discoveredClueIds.includes(activeHotspot.id) &&
                activeHotspot.footprintGlowHint
                ? activeHotspot.footprintGlowHint
                : '足迹微光镜已亮起：现场脚印与痕迹物体正散发暖金微光，点一点细看吧！'
              : '常规观察镜：可随时切换到足迹微光镜高亮现场痕迹'}
          </span>
        </div>

        {/* 本地智能小伙伴步步引导条（紧随立体调查舞台下方） */}
        <AdventureSmartCoach
          gameId="detective"
          companionId={currentCompanion.id}
          hasInitialHypothesis={Boolean(initialHypothesisId)}
          inspectedClueCount={currentReadiness.validDiscoveredClueIds.length}
          hasKeyEvidence={currentReadiness.hasKeyEvidence}
          sortedCount={correctlySortedCount}
          hasRevisedHypothesis={Boolean(revisedHypothesisId)}
          hasChosenAction={Boolean(chosenNextActionId)}
          isSpotlightOn={isSpotlightOn}
          detectiveLensMode={detectiveLensMode}
          isCaseComplete={
            caseStatus === 'COMPLETED' ||
            caseStatus === 'COMPLETED_AFTER_REFERENCE' ||
            currentReadiness.isReadyToComplete
          }
          onCoachChime={() => speechNarrator.speak(feedbackPrompt, undefined, undefined, { speakerId, sceneId: 'crayon_detective' })}
        />

        {/* 当前探索目标 + 伙伴实时发现反馈条 */}
        <div
          data-testid="detective-current-goal-pill"
          className="bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] rounded-xl px-3 py-1.5 text-xs font-black text-[var(--qy-moss-ink)] flex flex-wrap items-center justify-between gap-2 min-w-0"
        >
          <span className="min-w-0 break-words">{currentGoalText}</span>
          <span className="text-xs font-bold text-[var(--qy-moss-ink)] shrink-0">
            关键物证 {currentReadiness.hasKeyEvidence ? '已找齐 ✓' : '待查验'}
          </span>
        </div>

        {/* 动物伙伴实时简短提示条（保留提莫兔/波波熊神态反应 cameo 与 detective-companion-prompt） */}
        <div className="qy-companion-note qy-glass-wood min-w-0 flex flex-nowrap items-center gap-2">
          <div data-testid="crayon-cast-reactions" className="flex items-center gap-1.5 shrink-0">
            <StorybookCastPortrait
              cast="timo_rabbit"
              mood={discoveredClueIds.length >= 2 ? 'calm' : activeHotspot?.isPermanentUnknown ? 'concerned' : 'waiting'}
              active={Boolean(isSpotlightOn || activeHotspot || discoveredClueIds.length > 0)}
              className="w-10 h-10 sm:w-12 sm:h-12 shrink-0"
            />
            <StorybookCastPortrait
              cast="bobo_bear"
              mood={
                caseStatus === 'COMPLETED' || discoveredClueIds.length >= 2
                  ? 'calm'
                  : activeHotspot?.category === 'INFERENCE'
                    ? 'concerned'
                    : 'waiting'
              }
              active={Boolean(isSpotlightOn || chosenNextActionId)}
              className="w-10 h-10 sm:w-12 sm:h-12 shrink-0"
            />
          </div>
          <p
            data-testid="detective-companion-prompt"
            className="flex-1 min-w-0 break-words text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] leading-snug"
          >
            {feedbackPrompt}
          </p>
          {!embeddedInHub && (
            <button
              type="button"
              onClick={handleResetGame}
              className="qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] text-xs px-3 py-1 rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] font-bold shrink-0 cursor-pointer"
            >
              重来
            </button>
          )}
        </div>

        {/* P1-01 & Sprint 1.2 任务一：场景内选中的线索即时查看与一键三盒归类浮层 (仅当真正获取证据后才允许归类) */}
        {activeHotspot && (
          <div
            data-testid="scene-object-popover"
            className="bg-[var(--qy-paper-cream-0)] rounded-2xl border-2 border-[var(--qy-ochre-border)] p-3 shadow-md space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] flex items-center justify-center shrink-0">
                  <ClueVisualIcon
                    icon={activeHotspot.icon}
                    clueId={activeHotspot.id}
                    category={activeHotspot.category}
                    className="w-6 h-6"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)]">
                      {activeHotspot.name}
                    </span>
                    {activeHotspot.requiresObjectReveal &&
                    revealedObjectIds.includes(activeHotspot.id) &&
                    !discoveredClueIds.includes(activeHotspot.id) ? (
                      <span
                        data-testid="popover-reveal-only-badge"
                        className="text-xs font-black bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] px-2 py-0.5 rounded-full"
                      >
                        👀 已拨开遮挡 · 再点一次获取物证
                      </span>
                    ) : null}
                    {activeHotspot.requiresObjectReveal &&
                    revealedObjectIds.includes(activeHotspot.id) &&
                    discoveredClueIds.includes(activeHotspot.id) ? (
                      <span className="text-xs font-black bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] px-2 py-0.5 rounded-full">
                        ✓ 已亲手翻开并取证
                      </span>
                    ) : null}
                    {activeHotspot.isPermanentUnknown ? (
                      <span className="text-xs font-black bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] px-2 py-0.5 rounded-full">
                        🔒 外部无法看清内部
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[var(--qy-pebble-ink)] font-medium mt-0.5">
                    {activeHotspot.requiresObjectReveal && !discoveredClueIds.includes(activeHotspot.id)
                      ? '遮挡物已经打开啦！再点一次场景里的这个位置，就能把显露出来的证据收进线索册。'
                      : activeHotspot.observationPrompt || activeHotspot.foundDescription}
                  </p>
                  {detectiveLensMode === 'trace_glow' &&
                  discoveredClueIds.includes(activeHotspot.id) &&
                  activeHotspot.footprintGlowHint ? (
                    <p
                      data-testid="detective-footprint-glow-hint"
                      className="text-xs font-black text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)] px-2.5 py-1 rounded-lg border border-[var(--qy-ochre-border)] mt-1"
                    >
                      ✨ 足迹微光提示：{activeHotspot.footprintGlowHint}
                    </p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveHotspot(null)}
                className="qy-3d-clay-pill focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-w-[56px] min-h-[56px] rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] text-xs font-black cursor-pointer"
                aria-label="收起线索详情"
              >
                ✕
              </button>
            </div>

            {/* 尚未真正获取证据时不渲染归类盒按钮；已获取证据后才允许一键归入三盒 */}
            {discoveredClueIds.includes(activeHotspot.id) ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[var(--qy-wood-rim)]">
                <span className="text-xs font-bold text-[var(--qy-pebble-ink)]">放进哪个盒：</span>
                {currentBaskets.map((basket) => {
                  const isPlacedHere = placements[activeHotspot.id] === basket.id;
                  return (
                    <button
                      key={basket.id}
                      type="button"
                      data-testid={`quick-sort-${activeHotspot.id}-${basket.id}`}
                      onClick={() => handlePlaceIntoBasket(basket.id, activeHotspot.id)}
                      className={`qy-3d-clay-pill min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] px-2.5 py-1 rounded-xl text-xs font-black border cursor-pointer flex items-center gap-1 ${
                        isPlacedHere
                          ? 'bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] text-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)] shadow-2xs'
                          : `${BASKET_PAPER_CLASSES[basket.id]} text-[var(--qy-pebble-ink)] hover:brightness-95`
                      }`}
                    >
                      <span>{basket.icon}</span>
                      <span>{basket.label}</span>
                      {isPlacedHere && <span>✓</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="pt-1 border-t border-[var(--qy-pebble-border)] flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--qy-ochre-ink)]">
                  先完成第二次点击取证，才能把证据放进分类盒哦！
                </span>
                <button
                  type="button"
                  data-testid={`collect-revealed-clue-${activeHotspot.id}`}
                  onClick={() => handleDirectInspect(activeHotspot)}
                  className="qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] px-3 py-1 rounded-xl bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-md text-[var(--qy-paper-cream-0)] text-xs font-black cursor-pointer"
                >
                  🔍 立即取证
                </button>
              </div>
            )}
          </div>
        )}

        {/* 阶段一 & 二：紧凑双栏引导（1. 初步判断 -> 2. 调查方向区域高亮） */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {/* 步骤 1：停 & 初步判断 */}
          <div
            data-testid="detective-step-hypothesis"
            className="qy-case-card bg-[var(--qy-paper-cream-0)] rounded-2xl border-2 border-[var(--qy-ochre-border)] p-3 space-y-1.5 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[var(--qy-ochre-ink)] flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] text-xs">
                  1 · 停一停
                </span>
                <span>调查前你觉得呢？</span>
              </span>
              {initialHypothesisId && (
                <span className="text-xs font-bold text-[var(--qy-moss-ink)] bg-[var(--qy-moss-bg)] px-2 py-0.5 rounded-full">
                  已记初判
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              {(scenario.initialHypotheses || []).map((hyp) => {
                const isSelected = initialHypothesisId === hyp.id;
                return (
                  <button
                    key={hyp.id}
                    type="button"
                    data-testid={`initial-hypothesis-${hyp.id}`}
                    onClick={() => handleSelectInitialHypothesis(hyp.id)}
                    className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-h-[56px] px-3 py-1.5 rounded-xl text-left text-xs font-bold cursor-pointer flex items-center justify-between gap-2 border ${
                      isSelected
                        ? 'bg-[var(--qy-ochre-bg)] hover:bg-[#EFE0C3] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] shadow-2xs'
                        : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-ochre-bg)]/60 border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)]'
                    }`}
                  >
                    <span>{hyp.label}</span>
                    {isSelected && <span className="text-xs font-black text-[var(--qy-ochre-ink)] shrink-0">✓ 初判</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 步骤 2：通 & 调查方向（只高亮场景区域，引导孩子自己点物体） */}
          <div
            data-testid="detective-step-leads"
            className="qy-case-card bg-[var(--qy-paper-cream-0)] rounded-2xl border-2 border-[var(--qy-twilight-border)] p-3 space-y-1.5 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[var(--qy-twilight-ink)] flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] text-xs">
                  2 · 找线索
                </span>
                <span>点方向高亮区域，再去点场景物体</span>
              </span>
              <span className="text-xs font-bold text-[var(--qy-twilight-ink)]">
                已找到 {discoveredClueIds.length}/{currentHotspots.length}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {(scenario.investigationLeads || []).map((lead) => {
                const isExplored = exploredLeadIds.includes(lead.id);
                const allTargetsFound = lead.targetHotspotIds.every((id) =>
                  discoveredClueIds.includes(id)
                );
                return (
                  <button
                    key={lead.id}
                    type="button"
                    data-testid={`investigation-lead-${lead.id}`}
                    onClick={() => handleChooseInvestigationLead(lead.id)}
                    className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-twilight-border)] min-h-[56px] px-3 py-1.5 rounded-xl text-left text-xs font-bold cursor-pointer flex items-center justify-between gap-2 border ${
                      allTargetsFound
                        ? 'bg-[var(--qy-moss-bg)] hover:bg-[#DBE8DA] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                        : isExplored
                          ? 'bg-[var(--qy-twilight-bg)] hover:bg-[#DCE7EE] border-[var(--qy-twilight-border)] text-[var(--qy-twilight-ink)]'
                          : 'bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-twilight-bg)]/60 border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)]'
                    }`}
                  >
                    <span>🔍 {lead.label}</span>
                    <span className="text-xs font-extrabold text-[var(--qy-twilight-ink)] shrink-0">
                      {allTargetsFound ? '✓ 物体已查验' : isExplored ? '去点闪光物体 ↑' : '指引位置 →'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 步骤 3：紧凑三盒分类栏（点击已找到的线索卡或从浮层直接放入三盒） */}
        {discoveredClueIds.length > 0 && (
          <div className="bg-[var(--qy-paper-cream-0)] rounded-2xl border border-[var(--qy-pebble-border)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-black text-[var(--qy-pebble-ink)]">
                3 · 分一分：已发现的线索（点卡片再点下方分类盒）
              </span>
              <span className="text-xs font-bold text-[var(--qy-moss-ink)]">
                已分清 {correctlySortedCount} / {currentHotspots.length}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 min-w-0 pb-1">
              {discoveredClueIds.map((id) => {
                const clue = currentHotspots.find((h) => h.id === id);
                if (!clue) return null;
                const isPlaced = placements[id] !== undefined;
                const isSelected = selectedClueId === id;
                const plaqueClass =
                  clue.category === 'INFERENCE'
                    ? 'qy-clue-cloud-pill'
                    : clue.category === 'FACT'
                      ? 'qy-clue-wood-plaque'
                      : 'qy-paper-card qy-3d-clay-pill';
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectCard(id)}
                    className={`${plaqueClass} min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-h-[56px] px-3 py-1.5 text-xs font-bold max-w-full flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[var(--qy-ochre-ink)] text-[var(--qy-ochre-ink)]'
                        : isPlaced
                          ? 'text-[var(--qy-pebble-ink)] opacity-85'
                          : 'text-[var(--qy-pebble-ink)]'
                    }`}
                  >
                    <ClueVisualIcon icon={clue.icon} clueId={clue.id} category={clue.category} className="w-4 h-4 shrink-0" />
                    <span className="min-w-0 break-words">{clue.name}</span>
                    {clue.category === 'FACT' && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] font-black shrink-0">
                        实木线索
                      </span>
                    )}
                    {clue.category === 'INFERENCE' && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-[var(--qy-moonlit-bg)] text-[var(--qy-moonlit-ink)] font-black shrink-0">
                        云朵猜想
                      </span>
                    )}
                    {isPlaced && <span className="text-xs text-[var(--qy-moss-ink)]">✓</span>}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {currentBaskets.map((basket) => {
                const placedInThisBasket = currentHotspots.filter(
                  (h) => discoveredClueIds.includes(h.id) && placements[h.id] === basket.id
                );
                return (
                  <div
                    key={basket.id}
                    role="button"
                    tabIndex={0}
                    aria-label={basket.label}
                    onKeyDown={(event) => {
                      if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault();
                        handlePlaceIntoBasket(basket.id);
                      }
                    }}
                    onClick={() => handlePlaceIntoBasket(basket.id)}
                    className={`qy-evidence-basket p-2.5 rounded-xl border-2 ${BASKET_PAPER_CLASSES[basket.id]} cursor-pointer transition-all hover:shadow-xs flex flex-col justify-between min-h-[84px]`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs sm:text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-1">
                        <BasketCrateSvg type={basket.id} className="w-4 h-4 shrink-0" />
                        <span>{basket.label}</span>
                      </span>
                      <span className="text-xs font-bold text-[var(--qy-pebble-ink)] bg-[var(--qy-paper-cream-0)]/80 px-1.5 py-0.5 rounded-full">
                        {placedInThisBasket.length}
                      </span>
                    </div>
                    <div className="space-y-1 mt-1.5">
                      {placedInThisBasket.map((clue) => (
                        <div
                          key={clue.id}
                          className="bg-[var(--qy-paper-cream-0)]/95 px-2 py-1 rounded-lg border border-[var(--qy-pebble-border)] text-xs flex items-center justify-between"
                        >
                          <span className="font-bold text-[var(--qy-pebble-ink)] truncate">{clue.name}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e?.stopPropagation?.();
                              handleUndoPlacement(clue.id);
                            }}
                            className="focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-w-[56px] min-h-[56px] rounded-lg bg-[var(--qy-pebble-bg)]/60 hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] font-black flex items-center justify-center active:scale-[0.97] transition-all motion-reduce:transition-none cursor-pointer"
                            aria-label={`移出${clue.name}`}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 步骤 4（P0-02 & Sprint 1.2 任务三）：发现 >= 2 条证据后，基于案件级关键证据条件验证判断 */}
        {currentReadiness.validDiscoveredClueIds.length >= 2 && scenario.initialHypotheses && (
          <div
            data-testid="detective-step-revise"
            className="qy-case-card bg-[var(--qy-moss-bg)]/90 border-2 border-[var(--qy-moss-border)] rounded-2xl p-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-black text-[var(--qy-moss-ink)] flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] text-xs">
                  4 · 辨一辨
                </span>
                <span>对照刚刚找到的物证，现在的判断是什么？</span>
              </h4>
              {hypothesisEvaluation && (
                <span
                  data-testid="hypothesis-evaluation-badge"
                  data-relation={hypothesisEvaluation.relation}
                  data-finding-state={hypothesisEvaluation.findingState}
                  className={`text-xs font-black px-2.5 py-0.5 rounded-full border ${
                    hypothesisEvaluation.relation === 'SUPPORTED_BY_EVIDENCE'
                      ? 'bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)]'
                      : hypothesisEvaluation.relation === 'CONTRADICTED_BY_EVIDENCE'
                        ? 'bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border-[var(--qy-hibiscus-border)]'
                        : 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]'
                  }`}
                >
                  {hypothesisEvaluation.badgeLabel}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {scenario.initialHypotheses.map((hyp) => {
                const isRevisedSelected = revisedHypothesisId === hyp.id;
                const wasInitial = initialHypothesisId === hyp.id;
                return (
                  <button
                    key={hyp.id}
                    type="button"
                    data-testid={`revise-hypothesis-${hyp.id}`}
                    onClick={() => handleReviseHypothesis(hyp.id)}
                    className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] p-2.5 rounded-xl text-left text-xs font-bold cursor-pointer border-2 flex flex-col justify-between ${
                      isRevisedSelected
                        ? 'bg-[var(--qy-paper-cream-0)] hover:bg-[#F3EEE3] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] shadow-xs ring-2 ring-[var(--qy-moss-border)]'
                        : 'bg-[var(--qy-paper-cream-0)]/80 hover:bg-[#F3EEE3] border-[var(--qy-moss-border)] text-[var(--qy-pebble-ink)]'
                    }`}
                  >
                    <span>{hyp.label}</span>
                    <div className="flex items-center justify-between mt-1 pt-1 border-t border-[var(--qy-pebble-border)] text-xs">
                      {wasInitial ? (
                        <span className="text-[var(--qy-ochre-ink)] font-bold">最初想法</span>
                      ) : (
                        <span className="text-[var(--qy-pebble-ink)]">可选判断</span>
                      )}
                      {isRevisedSelected && (
                        <span className="text-[var(--qy-moss-ink)] font-black">✓ 当前判断</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {hypothesisEvaluation && (
              <div
                data-testid="hypothesis-evaluation-feedback"
                className={`p-2.5 rounded-xl text-xs font-bold border ${
                  hypothesisEvaluation.relation === 'CONTRADICTED_BY_EVIDENCE'
                    ? 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)]'
                    : hypothesisEvaluation.relation === 'SUPPORTED_BY_EVIDENCE'
                      ? 'bg-[var(--qy-moss-bg)]/80 border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                      : 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]'
                }`}
              >
                {hypothesisEvaluation.spokenFeedback}
              </div>
            )}
          </div>
        )}

        {/* 步骤 5（P0-01 / P1-02）：选择下一步行动并查看收益、代价与世界变化 */}
        {currentReadiness.validDiscoveredClueIds.length >= 2 && scenario.nextActionChoices && (
          <div
            data-testid="detective-step-action"
            className="qy-case-card bg-[var(--qy-moonlit-bg)]/90 border-2 border-[var(--qy-moonlit-border)] rounded-2xl p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h4 className="text-xs sm:text-sm font-black text-[var(--qy-moonlit-ink)] flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[var(--qy-moonlit-bg)] text-[var(--qy-moonlit-ink)] text-xs">
                  5 · 试行动
                </span>
                <span>接下来我们怎么做？看看每种做法带来的收获与代价：</span>
              </h4>
              {chosenNextActionId && (
                <span className="text-xs font-black text-[var(--qy-moonlit-ink)] bg-[var(--qy-paper-cream-0)] px-2.5 py-0.5 rounded-full border border-[var(--qy-moonlit-border)]">
                  ✓ 已尝试行动
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {scenario.nextActionChoices.map((choice) => {
                const isPicked = chosenNextActionId === choice.id;
                const resolvedChoice = resolveActionCopyForDiscoveredSet(
                  choice,
                  validDiscoveredSet,
                  currentReadiness.hasKeyEvidence
                );
                return (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`next-action-${choice.id}`}
                    onClick={() => handleSelectNextAction(choice.id)}
                    className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moonlit-border)] w-full min-h-[56px] p-2.5 rounded-xl text-left text-xs font-bold cursor-pointer border-2 ${
                      isPicked
                        ? 'bg-[var(--qy-paper-cream-0)] hover:bg-[#F3EEE3] border-[var(--qy-moonlit-border)] text-[var(--qy-moonlit-ink)] shadow-xs'
                        : 'bg-[var(--qy-paper-cream-0)]/80 hover:bg-[#F3EEE3] border-[var(--qy-moonlit-border)] text-[var(--qy-pebble-ink)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{resolvedChoice.label}</span>
                      {isPicked && <span className="text-[var(--qy-moonlit-ink)] font-black shrink-0">✓ 已尝试</span>}
                    </div>
                  </button>
                );
              })}
            </div>

            {resolvedSelectedAction && (
              <div
                data-testid="detective-action-consequence"
                className="bg-[var(--qy-paper-cream-0)] rounded-xl border border-[var(--qy-moonlit-border)] p-3 space-y-1.5 text-xs"
              >
                <p className="font-black text-[var(--qy-moonlit-ink)]">{resolvedSelectedAction.feedbackText}</p>
                {resolvedSelectedAction.consequenceBenefit ? (
                  <p className="text-[var(--qy-moss-ink)] font-bold">✨ {resolvedSelectedAction.consequenceBenefit}</p>
                ) : null}
                {resolvedSelectedAction.consequenceTradeoff ? (
                  <p className="text-[var(--qy-ochre-ink)] font-bold">⚖️ {resolvedSelectedAction.consequenceTradeoff}</p>
                ) : null}
                {resolvedSelectedAction.worldChangeSummary ? (
                  <p className="text-[var(--qy-pebble-ink)] font-medium">
                    🌍 现场变化：{resolvedSelectedAction.worldChangeSummary}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* 底部操作栏：诚实保留“还不确定” + 打开破案手册（区分提前查看参考 vs 完成破案） */}
        <div className="pt-1 flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <button
            type="button"
            data-testid="detective-honest-unsure-btn"
            onClick={() => {
              sounds.playClick();
              recordUnknownHonestyChoice(scenario.id);
              setFeedbackPrompt('有些事情我们暂时还不知道，这是很正常的！不用急着猜。');
              speechNarrator.speak('有些事情我们暂时还不知道，这是很正常的！不用急着猜。', undefined, undefined, { speakerId, sceneId: 'crayon_detective' });
            }}
            className="qy-3d-clay-pill min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] w-full sm:w-auto min-h-[56px] px-4 py-2 rounded-2xl border border-[var(--qy-pebble-border)] bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] text-xs sm:text-sm font-bold flex items-center justify-center cursor-pointer"
          >
            我还不确定 / 需要再看看
          </button>

          <button
            type="button"
            data-testid="open-detective-synthesis-btn"
            onClick={handleOpenSynthesis}
            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] w-full sm:w-auto px-5 py-2.5 rounded-2xl text-[var(--qy-paper-cream-0)] text-sm sm:text-base font-black shadow-md flex items-center justify-center cursor-pointer ${
              caseStatus === 'COMPLETED' || caseStatus === 'COMPLETED_AFTER_REFERENCE' || currentReadiness.isReadyToComplete
                ? 'bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-lg'
                : 'bg-[var(--qy-ochre-ink)] hover:bg-[#463013] hover:shadow-lg'
            }`}
          >
            查看侦探破案手册 {correctlySortedCount > 0 ? `(${correctlySortedCount}/${currentHotspots.length})` : ''}
          </button>
        </div>

        {(() => {
          const activeStorybookCaseIdx = activeExtraCaseDef
            ? Math.max(
                0,
                CRAYON_DETECTIVE_CASES.findIndex((c) => c.id === activeExtraCaseDef.id)
              )
            : 0;
          return renderStorybookPageFooter({
            pageIndex: activeStorybookCaseIdx,
            pageCount: CRAYON_DETECTIVE_CASES.length,
            onPrev:
              activeStorybookCaseIdx > 0
                ? () =>
                    handleSelectStorybookCase(
                      CRAYON_DETECTIVE_CASES[activeStorybookCaseIdx - 1].id
                    )
                : undefined,
            onNext:
              activeStorybookCaseIdx < CRAYON_DETECTIVE_CASES.length - 1
                ? () =>
                    handleSelectStorybookCase(
                      CRAYON_DETECTIVE_CASES[activeStorybookCaseIdx + 1].id
                    )
                : undefined,
            prevLabel: '← 上一案件',
            nextLabel: '下一案件 →',
            prevAriaLabel: '上一页 · 蜡笔侦探',
            nextAriaLabel: '下一页 · 蜡笔侦探',
            pageDotLabels: CRAYON_DETECTIVE_CASES.map((c) => c.title),
          });
        })()}
      </div>

      {/* 破案总结浮层 (Synthesis Modal：保留孩子自己的判断空间，区分 ENDED_EARLY / COMPLETED_AFTER_REFERENCE / COMPLETED) */}
      {isSynthesisOpen && (
        <div
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          className="qy-book-surface fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="侦探破案手册"
            data-3d-book-stack="true"
            className="qy-3d-book-stack bg-[var(--qy-paper-cream-0)] rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-4 border-2 border-[var(--qy-ochre-border)] shadow-[var(--qy-shadow-lift-3)] max-h-[92dvh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--qy-pebble-border)] pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--qy-ochre-bg)] flex items-center justify-center text-[var(--qy-ochre-ink)] font-black">
                  <MagnifierLensSvg className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-[var(--qy-pebble-ink)]">
                    {caseStatus === 'COMPLETED'
                      ? '小侦探的独立破案发现（已完成闭环）'
                      : caseStatus === 'COMPLETED_AFTER_REFERENCE'
                        ? '小侦探的参考后完成记录'
                        : '侦探参考手册（尚未完成取证闭环）'}
                  </h3>
                  <p className="text-xs text-[var(--qy-pebble-ink)] font-medium">
                    场景：{scenario.sceneTitle} · 状态：{CASE_STATUS_LABELS[caseStatus]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSynthesisOpen(false)}
                className="focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-w-[56px] min-h-[56px] rounded-xl bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] flex items-center justify-center text-base font-bold active:scale-[0.97] transition-all motion-reduce:transition-none cursor-pointer"
                aria-label="关闭总结"
              >
                ✕
              </button>
            </div>

            <div ref={synthesisScrollRef} className="qy-modal-scroll-body overscroll-contain space-y-3 text-[var(--qy-pebble-ink)] text-sm leading-relaxed overflow-y-auto pr-1 min-h-0 flex-1">
              {(() => {
                const isCompletedLoop =
                  caseStatus === 'COMPLETED' || caseStatus === 'COMPLETED_AFTER_REFERENCE';
                const canShowFullAnswerList = isCompletedLoop || showFullEarlyReference;
                const discoveredItems = currentHotspots.filter((h) => validDiscoveredSet.has(h.id));
                const allFactsInspected = currentHotspots
                  .filter((h) => h.category === 'FACT')
                  .every((h) => validDiscoveredSet.has(h.id));
                const renderItemBadge = (clueId: string) =>
                  validDiscoveredSet.has(clueId) ? (
                    <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] font-black">
                      【✓ 已亲手查验】
                    </span>
                  ) : (
                    <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] font-black">
                      【📖 参考答案 · 尚未亲手观察】
                    </span>
                  );

                return (
                  <>
                    {/* Sprint 1.2 任务五：查看结局前保留一步孩子自己的判断空间，不直接把标准答案盖在孩子选择上 */}
                    <div
                      data-testid="synthesis-child-own-judgment"
                      className="p-3 bg-[var(--qy-moonlit-bg)]/80 rounded-2xl border border-[var(--qy-moonlit-border)] text-xs space-y-1"
                    >
                      <p className="font-black text-[var(--qy-moonlit-ink)]">
                        🧠 你自己的当前思考记录：
                      </p>
                      <p className="text-[var(--qy-moonlit-ink)] font-bold">
                        · 你的判断：{currentJudgmentLabel}
                      </p>
                      <p className="text-[var(--qy-moonlit-ink)] font-bold">
                        · 你的行动选择：{resolvedSelectedAction ? resolvedSelectedAction.label : '尚未选择行动'}
                      </p>
                    </div>

                    {!isCompletedLoop && (
                      <div
                        data-testid="synthesis-early-peek-banner"
                        className="p-3 bg-[var(--qy-pebble-bg)] rounded-2xl border-2 border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] text-xs sm:text-sm font-bold space-y-1"
                      >
                        <p>
                          💡 当前为「提前查看参考 / 自主暂停」模式（已获取 {discoveredItems.length} 条线索）。
                        </p>
                        <p className="text-xs text-[var(--qy-pebble-ink)]">
                          提前看参考不会直接计入独立完成或点亮破案奖章；若继续回现场完成剩余步骤，将诚实记录为「参考后完成探索」。
                        </p>
                      </div>
                    )}

                    {caseStatus === 'COMPLETED_AFTER_REFERENCE' && (
                      <div
                        data-testid="synthesis-assisted-completion-banner"
                        className="p-3 bg-[var(--qy-twilight-bg)] rounded-2xl border-2 border-[var(--qy-twilight-border)] text-[var(--qy-twilight-ink)] text-xs sm:text-sm font-bold"
                      >
                        🤝 你在查看过参考手册后补齐了全部调查与行动步骤，本次已记录为「参考后完成探索」（不冒充零参考独立破案）。
                      </div>
                    )}

                    {!canShowFullAnswerList ? (
                      <div
                        data-testid="synthesis-missing-steps-guide"
                        className="p-3.5 bg-[var(--qy-ochre-bg)]/70 rounded-2xl border-2 border-[var(--qy-ochre-border)] space-y-2.5 text-xs"
                      >
                        <p className="font-black text-[var(--qy-ochre-ink)] text-xs sm:text-sm">
                          🧭 尚未找齐全部现场物证，先只看你已亲手查验的线索（其余缺证步骤如下）：
                        </p>
                        <ul className="list-disc pl-5 space-y-1 text-[var(--qy-pebble-ink)] font-bold">
                          {currentReadiness.missingStepDescriptions.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ul>
                        {discoveredItems.length > 0 ? (
                          <div className="p-2.5 bg-[var(--qy-paper-cream-0)] rounded-xl border border-[var(--qy-moss-border)] space-y-1">
                            <p className="font-black text-[var(--qy-moss-ink)]">✓ 你已亲手查验到的线索：</p>
                            <ul className="space-y-1 text-[var(--qy-pebble-ink)]">
                              {discoveredItems.map((h) => (
                                <li key={h.id}>
                                  <strong>{h.name}</strong>：{h.foundDescription}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <p className="text-[var(--qy-pebble-ink)] font-bold">
                            📌 目前尚未亲手查验任何现场物证，回现场点一点闪光物体就能自己破案哦！
                          </p>
                        )}
                        <button
                          type="button"
                          data-testid="confirm-reveal-early-reference-btn"
                          onClick={() => {
                            sounds.playPaperFold?.();
                            setShowFullEarlyReference(true);
                            speechNarrator.speak(
                              '已展开完整参考答案：标着尚未亲手观察的内容只是参考提示，不算小眼睛亲手拍到的现场物证哦！', undefined, undefined, { speakerId, sceneId: 'crayon_detective' }
                            );
                          }}
                          className="qy-3d-wood-tile min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] w-full px-4 py-2.5 rounded-2xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-ochre-bg)] border-2 border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] font-black text-xs sm:text-sm cursor-pointer"
                        >
                          展开完整参考答案（未查验线索将标为参考）
                        </button>
                      </div>
                    ) : (
                      <>
                        {scenario.resolutionSummary ? (
                          <div className="p-3.5 bg-[var(--qy-ochre-bg)]/80 rounded-2xl border-2 border-[var(--qy-ochre-border)]">
                            <p className="font-black text-[var(--qy-ochre-ink)] text-xs sm:text-sm">
                              {isCompletedLoop
                                ? allFactsInspected
                                  ? `🎉 案件复盘：${scenario.resolutionSummary}`
                                  : `🎉 案件完成（完整参考复盘，实际已查验项见下方逐条标记）：${scenario.resolutionSummary}`
                                : `📖 参考答案复盘（尚未独立完成闭环）：${scenario.resolutionSummary}`}
                            </p>
                          </div>
                        ) : null}

                        <div className="p-3 bg-[var(--qy-moss-bg)] rounded-2xl border border-[var(--qy-moss-border)]">
                          <p className="font-black text-[var(--qy-moss-ink)] mb-1 flex items-center gap-2 text-xs sm:text-sm">
                            <BasketCrateSvg type="EYES_OBSERVED" className="w-5 h-5 shrink-0" />
                            <span>眼睛拍到的客观事实：</span>
                          </p>
                          <ul className="text-[var(--qy-moss-ink)] text-xs space-y-1">
                            {currentHotspots
                              .filter((h) => h.category === 'FACT')
                              .map((h) => (
                                <li key={h.id} className="flex items-start gap-2">
                                  <ClueVisualIcon icon={h.icon} clueId={h.id} category={h.category} className="w-4 h-4 shrink-0 mt-0.5" />
                                  <span>
                                    <strong>{h.name}</strong>：{h.foundDescription}
                                    {renderItemBadge(h.id)}
                                  </span>
                                </li>
                              ))}
                          </ul>
                        </div>

                        <div className="p-3 bg-[var(--qy-ochre-bg)] rounded-2xl border border-[var(--qy-ochre-border)]">
                          <p className="font-black text-[var(--qy-ochre-ink)] mb-1 flex items-center gap-2 text-xs sm:text-sm">
                            <BasketCrateSvg type="MIND_GUESSED" className="w-5 h-5 shrink-0" />
                            <span>脑袋里的猜想泡泡：</span>
                          </p>
                          <ul className="text-[var(--qy-ochre-ink)] text-xs space-y-1">
                            {currentHotspots
                              .filter((h) => h.category === 'INFERENCE')
                              .map((h) => (
                                <li key={h.id} className="flex items-start gap-2">
                                  <ClueVisualIcon icon={h.icon} clueId={h.id} category={h.category} className="w-4 h-4 shrink-0 mt-0.5" />
                                  <span>
                                    <strong>{h.name}</strong>：{h.foundDescription}
                                    {renderItemBadge(h.id)}
                                  </span>
                                </li>
                              ))}
                          </ul>
                        </div>

                        <div className="p-3 bg-[var(--qy-twilight-bg)] rounded-2xl border border-[var(--qy-twilight-border)]">
                          <p className="font-black text-[var(--qy-twilight-ink)] mb-1 flex items-center gap-2 text-xs sm:text-sm">
                            <BasketCrateSvg type="STILL_UNKNOWN" className="w-5 h-5 shrink-0" />
                            <span>保持清醒的盲区（未知）：</span>
                          </p>
                          <ul className="text-[var(--qy-twilight-ink)] text-xs space-y-1">
                            {currentHotspots
                              .filter((h) => h.category === 'UNKNOWN')
                              .map((h) => (
                                <li key={h.id} className="flex items-start gap-2">
                                  <ClueVisualIcon icon={h.icon} clueId={h.id} category={h.category} className="w-4 h-4 shrink-0 mt-0.5" />
                                  <span>
                                    <strong>{h.name}</strong>：{h.foundDescription}
                                    {renderItemBadge(h.id)}
                                  </span>
                                </li>
                              ))}
                          </ul>
                        </div>

                        {/* 仅在已完成闭环或孩子显式点击展开参考答案后，才在手册内提供第 5 步行动选择 */}
                        {scenario.nextActionChoices && scenario.nextActionChoices.length > 0 ? (
                          <div className="p-3 bg-[var(--qy-moonlit-bg)] rounded-2xl border border-[var(--qy-moonlit-border)] space-y-2">
                            <p className="font-black text-[var(--qy-moonlit-ink)] text-xs">
                              🌟 第 5 步（择 · 选做法）：查明情况后，我们接下来怎么做？
                            </p>
                            <div className="space-y-1.5">
                              {scenario.nextActionChoices.map((choice) => {
                                const isPicked = chosenNextActionId === choice.id;
                                const resolvedChoice = resolveActionCopyForDiscoveredSet(
                                  choice,
                                  validDiscoveredSet,
                                  currentReadiness.hasKeyEvidence
                                );
                                return (
                                  <button
                                    key={choice.id}
                                    type="button"
                                    data-testid={`modal-next-action-${choice.id}`}
                                    onClick={() => handleSelectNextAction(choice.id)}
                                    className={`qy-paper-card qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moonlit-border)] w-full min-h-[56px] p-2.5 rounded-xl text-left text-xs font-bold cursor-pointer border ${
                                      isPicked
                                        ? 'bg-[var(--qy-paper-cream-0)] hover:bg-[#F3EEE3] border-[var(--qy-moonlit-border)] text-[var(--qy-moonlit-ink)] shadow-xs'
                                        : 'bg-[var(--qy-paper-cream-0)]/70 hover:bg-[#F3EEE3] border-[var(--qy-moonlit-border)] text-[var(--qy-pebble-ink)]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span>{resolvedChoice.label}</span>
                                      {isPicked ? <span className="text-[var(--qy-moonlit-ink)] font-black shrink-0">✓ 已选</span> : null}
                                    </div>
                                    {isPicked ? (
                                      <div className="mt-1 space-y-0.5 text-xs">
                                        <p className="text-[var(--qy-moss-ink)] font-bold">{resolvedChoice.feedbackText}</p>
                                        {resolvedChoice.consequenceBenefit ? (
                                          <p className="text-[var(--qy-moss-ink)]">{resolvedChoice.consequenceBenefit}</p>
                                        ) : null}
                                        {resolvedChoice.consequenceTradeoff ? (
                                          <p className="text-[var(--qy-ochre-ink)]">{resolvedChoice.consequenceTradeoff}</p>
                                        ) : null}
                                      </div>
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}
                      </>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="pt-2 border-t border-[var(--qy-pebble-border)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0">
              <div className="flex flex-col sm:flex-row gap-2">
                {themeCases.length > 1 && (
                  <button
                    type="button"
                    data-testid="try-next-detective-case"
                    onClick={() => {
                      const nextIdx = (activeCaseIndex + 1) % themeCases.length;
                      setIsSynthesisOpen(false);
                      handleSwitchCase(nextIdx);
                    }}
                    className="qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] min-h-[56px] px-4 py-2 rounded-2xl bg-[var(--qy-moss-ink)] hover:bg-[#1C3A28] hover:shadow-md text-[var(--qy-paper-cream-0)] text-xs font-black cursor-pointer flex items-center justify-center"
                  >
                    🔍 挑战案件 {(activeCaseIndex + 1) % themeCases.length + 1}
                  </button>
                )}
                <button
                  type="button"
                  data-testid="open-transfer-from-detective"
                  onClick={() => {
                    sounds.playCardSelect();
                    setIsSynthesisOpen(false);
                    if (onOpenTransferLab) {
                      onOpenTransferLab();
                    } else {
                      setIsEmbeddedTransferOpen(true);
                    }
                  }}
                  className="qy-3d-wood-tile min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moonlit-border)] min-h-[56px] px-4 py-2 rounded-2xl bg-[var(--qy-moonlit-ink)] hover:bg-[#202847] hover:shadow-md text-[var(--qy-paper-cream-0)] text-xs font-black cursor-pointer flex items-center justify-center"
                >
                  🚀 去新场景检验本领（迁移实验）
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsSynthesisOpen(false)}
                className="qy-3d-clay-pill min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] min-h-[56px] px-4 py-2 rounded-2xl bg-[var(--qy-ochre-ink)] hover:bg-[#463013] hover:shadow-md text-[var(--qy-paper-cream-0)] text-xs font-black cursor-pointer flex items-center justify-center"
              >
                返回现场继续探索
              </button>
            </div>
          </div>
        </div>
      )}

      {isEmbeddedTransferOpen && (
        <TransferScenariosModal
          isOpen={isEmbeddedTransferOpen}
          onClose={() => setIsEmbeddedTransferOpen(false)}
        />
      )}
    </div>
  );
};
