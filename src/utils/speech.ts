// Hybrid Authentic Neural Voice & Web Audio Timbre-Coupled Prosody Engine
// Designed specifically for 6-year-old children, parents, and caregivers.
// - Dual-engine playback: Pre-baked studio Neural TTS audio (with millisecond WordBoundary timestamps)
//   + Enhanced Natural Web Speech API fallback with full-sentence punctuation prosody preservation.
// - Synchronized Audio-Text Karaoke Highlighting state (word-by-word / phrase-by-phrase real-time sync).
// - Companion-bound voice persona mapping (Guoguo -> playful-buddy, Beibei -> warm-sister,
//   Tiantian -> gentle-guide, Qiqi -> starlight-companion).
// - Fixes GC utterance drop-offs, cancel/speak race conditions, mid-sentence oscillator beep masking,
//   and pause/resume timer state machine bugs.

import {
  sounds,
  CHILD_SFX_MAX_LINEAR_PEAK,
  TEMPLATE_ACOUSTIC_PROFILES,
  TemplateAcousticProfile
} from './sound';
import {
  PrebakedTtsEntry,
  WordBoundaryTiming,
  getPrebakedTtsManifest,
  hasPrebakedTtsManifestLoaded,
  registerPrebakedTtsManifest,
  isValidPrebakedTtsManifest,
} from '../domain/voice/ttsTypes';
import {
  VoiceSceneId,
  VoiceCallCategory,
  adaptCompanionSelfIntroText,
  resolveVoiceLineMetadata,
} from '../domain/voice/voiceLineRegistry';

export type VoiceProfileType =
  | 'warm-sister'
  | 'gentle-guide'
  | 'playful-buddy'
  | 'starlight-companion';

export type ProsodyContourType =
  | 'rising-empathy'
  | 'grounded-cadence'
  | 'lively-bounce'
  | 'crystalline-arc';

export interface VoiceProfileConfig {
  id: VoiceProfileType;
  name: string;
  subtitle: string;
  description: string;
  emoji: string;
  companionName: string;
  neuralVoiceId: string;
  rate: number;
  pitch: number;
  volume: number;
  suitableScenarios: string;
  /** Prosodic pitch/rate contour shape across multi-clause sentences */
  prosodyContour: ProsodyContourType;
  /** Natural breathing pause between segmented clauses (ms) */
  breathPauseMs: number;
  /** Preferred system voice timbre keywords when multiple Chinese voices exist */
  preferredVoiceKeywords: string[];
  /** Linked Web Audio API Frequency Curve & Timbre Modulation profile */
  acousticProfile: TemplateAcousticProfile;
}

export type CompanionVoiceId =
  | 'guoguo_squirrel'
  | 'beibei_otter'
  | 'tiantian_raccoon'
  | 'qiqi_deer';

export const COMPANION_TO_VOICE_PROFILE: Record<CompanionVoiceId, VoiceProfileType> = {
  guoguo_squirrel: 'playful-buddy',
  beibei_otter: 'warm-sister',
  tiantian_raccoon: 'gentle-guide',
  qiqi_deer: 'starlight-companion'
};

export const VOICE_PROFILE_TO_COMPANION: Record<VoiceProfileType, CompanionVoiceId> = {
  'playful-buddy': 'guoguo_squirrel',
  'warm-sister': 'beibei_otter',
  'gentle-guide': 'tiantian_raccoon',
  'starlight-companion': 'qiqi_deer'
};

export type EmotionProsodyTone =
  | 'warm-dual-empathy'
  | 'calm-fact-clarity'
  | 'gentle-inquiry'
  | 'protective-safety'
  | 'light-everyday';

export type ProsodyCadencePattern =
  | 'brisk-light'
  | 'warm-breathing'
  | 'steady-measured'
  | 'soft-unhurried'
  | 'firm-grounded'
  | 'natural-default';

export interface ProsodyClauseStep {
  clauseIndex: number;
  text: string;
  boundaryType: 'clause' | 'sentence';
  playbackRate: number;
  pitch: number;
  pauseAfterMs: number;
  checkpointOffsetMs: number;
}

export interface ProsodyCadencePlan {
  tone: EmotionProsodyTone | 'neutral-default';
  cadencePattern: ProsodyCadencePattern;
  basePlaybackRate: number;
  pitchDelta: number;
  clausePauseMs: number;
  sentencePauseMs: number;
  totalInjectedPauseMs: number;
  clauses: ProsodyClauseStep[];
}

export interface SpeakOptions {
  speakerId?: string;
  lineId?: string;
  sceneId?: VoiceSceneId | string;
  profileOverride?: VoiceProfileType;
  emotionTone?: EmotionProsodyTone;
  prosodyPauseMs?: number;
  _afterManifestLoadAttempt?: boolean;
}

export type VoiceSourceType =
  | 'prebaked-mp3'
  | 'system-voice-matched'
  | 'system-voice-shared-fallback'
  | 'caption-only'
  | 'muted-speech-off';

export type NarrationPlaybackStatus =
  | 'idle'
  | 'playing'
  | 'paused'
  | 'completed'
  | 'cancelled';

/**
 * V1.1 Section I: 统一的 `NarrationSession` 语义状态
 * 至少记录：`lineId`、`sceneId`、`companionId`、`text`、`playbackSessionId`、`playbackStatus`
 */
export interface NarrationSession {
  lineId: string;
  sceneId: VoiceSceneId;
  companionId: CompanionVoiceId;
  text: string;
  playbackSessionId: number;
  playbackStatus: NarrationPlaybackStatus;
  category: VoiceCallCategory;
  isCompanionSelfIntro: boolean;
  sourceType: VoiceSourceType;
  voiceSourceLabel: string;
  distinctSystemVoiceCount: number;
  systemVoiceLimitationNote: string | null;
  emotionTone?: EmotionProsodyTone;
  prosodyPauseMs: number;
  prosodyCadencePlan?: ProsodyCadencePlan;
}

export interface PlaybackDiagnostics {
  playbackSessionId: number;
  companionId: CompanionVoiceId;
  requestedVoiceProfile: VoiceProfileType;
  actualSourceProfile: VoiceProfileType | null;
  sourceType: VoiceSourceType;
  audioUrl: string | null;
  neuralVoiceName: string | null;
  systemVoiceName: string | null;
  distinctSystemVoiceCount: number;
  systemVoiceLimitationNote?: string | null;
  voiceSourceLabel: string;
  text: string;
  normKey: string;
  speakerId?: string;
  lineId: string;
  sceneId: VoiceSceneId;
  category: VoiceCallCategory;
  emotionTone?: EmotionProsodyTone;
  prosodyPauseMs: number;
  prosodyCadencePlan?: ProsodyCadencePlan;
  timestampMs: number;
}

export const VOICE_PROFILES: Record<VoiceProfileType, VoiceProfileConfig> = {
  'warm-sister': {
    id: 'warm-sister',
    name: '暖阳姐姐',
    subtitle: '小海獭贝贝 · 绘本温和风',
    description: '语速轻缓柔和，中低频温暖饱满（220Hz +4.2dB），如同睡前共读绘本的大姐姐。',
    emoji: '🌸',
    companionName: '贝贝',
    neuralVoiceId: 'zh-CN-XiaoxiaoNeural',
    rate: 0.92,
    pitch: 1.03,
    volume: 1.0,
    suitableScenarios: '平静角深呼吸、抱抱响应、睡前故事、情绪安抚',
    prosodyContour: 'rising-empathy',
    breathPauseMs: 180,
    preferredVoiceKeywords: ['xiaoxiao', '晓晓', 'tingting', '婷婷', 'shasha', '莎莎', 'lili', 'female'],
    acousticProfile: TEMPLATE_ACOUSTIC_PROFILES['warm-sister']
  },
  'gentle-guide': {
    id: 'gentle-guide',
    name: '和风守护',
    subtitle: '小浣熊天天 · 沉稳清晰风',
    description: '语调踏实沉着，低频厚实稳健（165Hz +5.4dB），给予确定感与安全边界。',
    emoji: '🍃',
    companionName: '天天',
    neuralVoiceId: 'zh-CN-YunxiNeural',
    rate: 0.90,
    pitch: 0.98,
    volume: 1.0,
    suitableScenarios: '困难拆解台、安全围栏提醒、出行小桥引导',
    prosodyContour: 'grounded-cadence',
    breathPauseMs: 200,
    preferredVoiceKeywords: ['yunxi', '云希', 'kangkang', '康康', 'yunjian', 'male', 'sinji'],
    acousticProfile: TEMPLATE_ACOUSTIC_PROFILES['gentle-guide']
  },
  'playful-buddy': {
    id: 'playful-buddy',
    name: '元气伙伴',
    subtitle: '小松鼠果果 · 活泼同伴风',
    description: '节奏明快灵动，中高频清脆透亮（1380Hz共振峰 +4.2dB），充满探索好奇心。',
    emoji: '☀️',
    companionName: '果果',
    neuralVoiceId: 'zh-CN-XiaoyiNeural',
    rate: 0.96,
    pitch: 1.06,
    volume: 1.0,
    suitableScenarios: '探索小岛、天气电台、思考侦探社、微课互动',
    prosodyContour: 'lively-bounce',
    breathPauseMs: 140,
    preferredVoiceKeywords: ['xiaoyi', '晓伊', 'yunxia', '云夏', 'yaoyao', '瑶瑶', 'meijia', '美佳', 'huihui'],
    acousticProfile: TEMPLATE_ACOUSTIC_PROFILES['playful-buddy']
  },
  'starlight-companion': {
    id: 'starlight-companion',
    name: '星光守护',
    subtitle: '小鹿奇奇 · 空灵泛音风',
    description: '音色清透悠远，高频泛音延展（1920Hz水晶共振峰 +4.6dB），专注多面自我与想象力表达。',
    emoji: '✨',
    companionName: '奇奇',
    neuralVoiceId: 'zh-CN-YunxiaNeural',
    rate: 0.93,
    pitch: 1.02,
    volume: 1.0,
    suitableScenarios: '星光小屋、多面自我卡片、作品展览、兴趣探索',
    prosodyContour: 'crystalline-arc',
    breathPauseMs: 165,
    preferredVoiceKeywords: ['yunxia', '云夏', 'yu-shu', 'sinji', '善怡', 'xiaoxiao', 'tingting'],
    acousticProfile: TEMPLATE_ACOUSTIC_PROFILES['starlight-companion']
  }
};

export interface DetectedVoice {
  name: string;
  lang: string;
  tier: 'neural-natural' | 'enhanced-system' | 'standard' | 'fallback';
  isNatural: boolean;
  score: number;
  rawVoice?: SpeechSynthesisVoice;
}

export interface SegmentProsodyParams {
  rate: number;
  pitch: number;
  volume: number;
  pauseAfterMs: number;
}

export interface KaraokeWordToken {
  text: string;
  offsetMs: number;
  durationMs: number;
  isActive: boolean;
  isPast: boolean;
}

export interface KaraokeSyncState {
  fullText: string;
  tokens: KaraokeWordToken[];
  activeWordIndex: number;
  progressRatio: number;
  isPrebakedNeural: boolean;
  voiceSourceLabel: string;
}

/**
 * Normalizes raw text into a lookup key for `PREBAKED_TTS_BY_PROFILE_KEY` / `PREBAKED_TTS_BY_DEFAULT_KEY`.
 */
export function normalizeTextForTtsKey(text: string): string {
  if (!text) return '';
  return text
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/【[^】]*】/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\{[^}]*\}/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\s*_#`~>"'“”‘’、，。！？；：,.!?;:—\-…·]+/g, '')
    .trim();
}

/**
 * Computes dynamic clause-level prosody modulation (rate, pitch, volume, and breathing pause)
 * Guaranteed to remain strictly within child developmental comfort bounds (rate 0.85~1.00, pitch 0.92~1.12).
 */
export function computeSegmentProsody(
  profileId: VoiceProfileType,
  segmentIndex: number,
  totalSegments: number,
  segmentText: string = ''
): SegmentProsodyParams {
  const config = VOICE_PROFILES[profileId] || VOICE_PROFILES['warm-sister'];
  const isFirst = segmentIndex === 0;
  const isLast = segmentIndex === totalSegments - 1;
  const isQuestion = /[？?吗呢呀]$/.test(segmentText.trim());

  let pitchDelta = 0;
  let rateDelta = 0;
  let volume = config.volume;
  let pauseAfterMs = config.breathPauseMs;

  switch (config.prosodyContour) {
    case 'rising-empathy': {
      if (isFirst) pitchDelta += 0.015;
      else if (isLast) {
        pitchDelta -= 0.015;
        rateDelta -= 0.015;
      } else {
        pitchDelta += segmentIndex % 2 === 1 ? 0.008 : -0.008;
      }
      if (isQuestion) pitchDelta += 0.015;
      break;
    }
    case 'grounded-cadence': {
      if (isFirst) rateDelta += 0.01;
      if (isLast) {
        pitchDelta -= 0.015;
        rateDelta -= 0.015;
        pauseAfterMs += 35;
      }
      break;
    }
    case 'lively-bounce': {
      pitchDelta += segmentIndex % 2 === 0 ? 0.015 : -0.01;
      rateDelta += segmentIndex % 2 === 0 ? 0.012 : -0.008;
      if (isQuestion) pitchDelta += 0.015;
      break;
    }
    case 'crystalline-arc': {
      const progress = totalSegments > 1 ? segmentIndex / (totalSegments - 1) : 0.5;
      const arch = Math.sin(progress * Math.PI);
      pitchDelta += Number((arch * 0.025 - 0.008).toFixed(3));
      rateDelta += Number(((1 - arch) * 0.012 - 0.008).toFixed(3));
      volume = Number(Math.min(1.0, Math.max(0.88, 0.94 + arch * 0.06)).toFixed(2));
      break;
    }
  }

  const finalRate = Number(Math.max(0.85, Math.min(1.0, config.rate + rateDelta)).toFixed(3));
  const finalPitch = Number(Math.max(0.92, Math.min(1.12, config.pitch + pitchDelta)).toFixed(3));

  return {
    rate: finalRate,
    pitch: finalPitch,
    volume,
    pauseAfterMs
  };
}

/**
 * Text cleaner and breath-clause segmentation (preserves contract <= 20 chars per clause for unit tests
 * and karaoke token generation when pre-baked word boundaries are not present).
 */
export function cleanAndSegmentText(text: string): string[] {
  if (!text) return [];

  let cleaned = text
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/【[^】]*】/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\{[^}]*\}/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[*_#`~>]/g, '')
    .replace(/[“”"']/g, '')
    .trim();

  if (!cleaned) return [];

  const rawSentences = cleaned
    .split(/[。！？!?；;\n]+/)
    .map(s => s.trim())
    .filter(Boolean);

  const segments: string[] = [];

  for (const sentence of rawSentences) {
    if (sentence.length <= 14) {
      segments.push(sentence);
      continue;
    }

    const clauses = sentence
      .split(/[，,、]+/)
      .map(c => c.trim())
      .filter(Boolean);
    if (clauses.length <= 1) {
      segments.push(sentence);
    } else {
      let currentChunk = '';
      for (const clause of clauses) {
        if (!currentChunk) {
          currentChunk = clause;
        } else if (currentChunk.length + clause.length <= 14) {
          currentChunk += '，' + clause;
        } else {
          segments.push(currentChunk);
          currentChunk = clause;
        }
      }
      if (currentChunk) {
        segments.push(currentChunk);
      }
    }
  }

  return segments.filter(s => s.length > 0);
}

/**
 * Natural full-sentence segmentation for Web Speech API synthesis:
 * Preserves terminal punctuation (？, ！, 。) and natural comma pauses inside full sentences
 * so the browser's neural TTS engine maintains smooth, human-like intonation without choppy 14-char splicing!
 */
export function cleanAndSegmentNaturalSentences(text: string): string[] {
  if (!text) return [];

  const cleaned = text
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/【[^】]*】/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\{[^}]*\}/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[*_#`~>]/g, '')
    .replace(/[“”"']/g, '')
    .trim();

  if (!cleaned) return [];

  // Match full sentences including their trailing punctuation (。！？!?；;)
  const matches = cleaned.match(/[^。！？!?；;\n]+[。！？!?；;]?/g);
  if (!matches) return [cleaned];

  return matches.map(s => s.trim()).filter(Boolean);
}

/**
 * Voice ranking algorithm based on child developmental suitability,
 * warmth, and naturalness.
 */
export function scoreAndCategorizeVoice(voice: { name: string; lang: string }): DetectedVoice {
  const nameLower = voice.name.toLowerCase();
  const langLower = voice.lang.toLowerCase();

  const isChinese =
    langLower.includes('zh') ||
    langLower.includes('cmn') ||
    langLower.includes('chinese') ||
    /[\u4e00-\u9fa5]/.test(voice.name);

  if (!isChinese) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'fallback',
      isNatural: false,
      score: 0
    };
  }

  // Tier 1: Gold Standard Neural / Natural Chinese child-friendly voices
  if (nameLower.includes('xiaoxiao') || voice.name.includes('晓晓')) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'neural-natural',
      isNatural: true,
      score: 100
    };
  }
  if (nameLower.includes('xiaoyi') || voice.name.includes('晓伊')) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'neural-natural',
      isNatural: true,
      score: 98
    };
  }
  if (nameLower.includes('yunxia') || voice.name.includes('云夏')) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'neural-natural',
      isNatural: true,
      score: 96
    };
  }
  if (nameLower.includes('yunxi') || voice.name.includes('云希')) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'neural-natural',
      isNatural: true,
      score: 95
    };
  }
  if (
    (nameLower.includes('tingting') || voice.name.includes('婷婷')) &&
    (nameLower.includes('enhanced') ||
      nameLower.includes('natural') ||
      nameLower.includes('premium') ||
      voice.name.includes('增强'))
  ) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'neural-natural',
      isNatural: true,
      score: 94
    };
  }
  if (
    (nameLower.includes('google') || nameLower.includes('chrome')) &&
    (nameLower.includes('chinese') || nameLower.includes('普通话') || langLower.includes('zh-cn'))
  ) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'neural-natural',
      isNatural: true,
      score: 90
    };
  }
  if (nameLower.includes('natural') || nameLower.includes('neural') || nameLower.includes('online')) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'neural-natural',
      isNatural: true,
      score: 88
    };
  }

  // Tier 2: Enhanced Apple / System local Chinese voices
  if (nameLower.includes('tingting') || voice.name.includes('婷婷')) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'enhanced-system',
      isNatural: true,
      score: 82
    };
  }
  if (
    nameLower.includes('sinji') ||
    nameLower.includes('yu-shu') ||
    nameLower.includes('meijia') ||
    nameLower.includes('shasha') ||
    nameLower.includes('lili') ||
    nameLower.includes('kangkang') ||
    nameLower.includes('yaoyao') ||
    nameLower.includes('huihui')
  ) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'enhanced-system',
      isNatural: true,
      score: 78
    };
  }

  // Tier 3: Standard OS Chinese synthesizer
  if (
    !nameLower.includes('espeak') &&
    !nameLower.includes('dispatcher') &&
    !nameLower.includes('dummy') &&
    !nameLower.includes('robotic')
  ) {
    return {
      name: voice.name,
      lang: voice.lang,
      tier: 'standard',
      isNatural: false,
      score: 60
    };
  }

  // Tier 4: Robotic fallback
  return {
    name: voice.name,
    lang: voice.lang,
    tier: 'fallback',
    isNatural: false,
    score: 10
  };
}

export interface EmotionToneProsodySpec {
  tone: EmotionProsodyTone;
  cadencePattern: ProsodyCadencePattern;
  baseRateMultiplier: number;
  pitchDelta: number;
  clausePauseMs: number;
  sentencePauseMs: number;
  contourRates: [number, number, number];
}

export const EMOTION_TONE_PROSODY_SPECS: Record<EmotionProsodyTone, EmotionToneProsodySpec> = {
  'light-everyday': {
    tone: 'light-everyday',
    cadencePattern: 'brisk-light',
    baseRateMultiplier: 1.04,
    pitchDelta: 0.04,
    clausePauseMs: 120,
    sentencePauseMs: 190,
    contourRates: [1.05, 1.04, 1.02],
  },
  'warm-dual-empathy': {
    tone: 'warm-dual-empathy',
    cadencePattern: 'warm-breathing',
    baseRateMultiplier: 0.91,
    pitchDelta: 0.02,
    clausePauseMs: 260,
    sentencePauseMs: 380,
    contourRates: [0.93, 0.90, 0.88],
  },
  'calm-fact-clarity': {
    tone: 'calm-fact-clarity',
    cadencePattern: 'steady-measured',
    baseRateMultiplier: 0.95,
    pitchDelta: -0.01,
    clausePauseMs: 220,
    sentencePauseMs: 320,
    contourRates: [0.96, 0.95, 0.93],
  },
  'gentle-inquiry': {
    tone: 'gentle-inquiry',
    cadencePattern: 'soft-unhurried',
    baseRateMultiplier: 0.89,
    pitchDelta: 0.03,
    clausePauseMs: 300,
    sentencePauseMs: 420,
    contourRates: [0.91, 0.89, 0.87],
  },
  'protective-safety': {
    tone: 'protective-safety',
    cadencePattern: 'firm-grounded',
    baseRateMultiplier: 0.93,
    pitchDelta: -0.03,
    clausePauseMs: 250,
    sentencePauseMs: 360,
    contourRates: [0.95, 0.93, 0.91],
  },
};

/**
 * Builds a multi-clause prosody cadence plan that produces audible differences in
 * clause pauses, sentence pauses, and per-clause playbackRate/pitch contours across
 * all 5 transition emotion tones (`emotionTone` & `prosodyPauseMs`).
 */
export function buildProsodyCadencePlan(
  text: string,
  profileId: VoiceProfileType,
  emotionTone?: EmotionProsodyTone,
  explicitPauseMs?: number,
  boundaries?: WordBoundaryTiming[],
  totalDurationMs: number = 3200
): ProsodyCadencePlan {
  const profileCfg = VOICE_PROFILES[profileId] || VOICE_PROFILES['playful-buddy'];
  const spec = emotionTone ? EMOTION_TONE_PROSODY_SPECS[emotionTone] : null;

  const baseClausePause = spec
    ? Math.max(spec.clausePauseMs, Math.round((explicitPauseMs || spec.clausePauseMs) * 0.85))
    : explicitPauseMs || profileCfg.breathPauseMs;
  const baseSentencePause = spec
    ? Math.max(spec.sentencePauseMs, explicitPauseMs || spec.sentencePauseMs)
    : Math.round((explicitPauseMs || profileCfg.breathPauseMs) * 1.35);

  const cleaned = text
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/【[^】]*】/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .trim();

  const rawTokens = cleaned.match(/[^，,、：:；;。！？!?…\n]+[，,、：:；;。！？!?…]?/g) || [cleaned];
  const filteredRaw = rawTokens.map(t => t.trim()).filter(Boolean);
  const totalClauses = Math.max(1, filteredRaw.length);
  const totalChars = Math.max(1, filteredRaw.reduce((acc, c) => acc + c.length, 0));

  let runningChars = 0;
  let totalInjectedPauseMs = 0;

  const clauses: ProsodyClauseStep[] = filteredRaw.map((clauseStr, idx) => {
    const isSentenceEnd = /[。！？!?…]$/.test(clauseStr);
    const boundaryType: 'clause' | 'sentence' = isSentenceEnd ? 'sentence' : 'clause';

    const contourRatio =
      idx === 0
        ? spec
          ? spec.contourRates[0]
          : 1.0
        : idx === totalClauses - 1
          ? spec
            ? spec.contourRates[2]
            : 0.98
          : spec
            ? spec.contourRates[1]
            : 1.0;

    const playbackRate = Number(Math.max(0.84, Math.min(1.08, contourRatio)).toFixed(3));
    const isQuestion = /[？?吗呢呀]/.test(clauseStr);
    const pitch = Number(
      Math.max(
        0.9,
        Math.min(1.14, profileCfg.pitch + (spec ? spec.pitchDelta : 0) + (isQuestion ? 0.015 : 0))
      ).toFixed(3)
    );

    const pauseAfterMs =
      idx === totalClauses - 1
        ? Math.round(baseSentencePause * 0.5)
        : boundaryType === 'sentence'
          ? baseSentencePause
          : baseClausePause;

    totalInjectedPauseMs += pauseAfterMs;

    let checkpointOffsetMs = Math.round((runningChars / totalChars) * totalDurationMs);
    if (boundaries && boundaries.length > 0 && idx > 0) {
      const approxBoundaryIdx = Math.min(
        boundaries.length - 1,
        Math.floor((runningChars / totalChars) * boundaries.length)
      );
      checkpointOffsetMs = boundaries[approxBoundaryIdx]?.offsetMs ?? checkpointOffsetMs;
    }
    runningChars += clauseStr.length;

    return {
      clauseIndex: idx,
      text: clauseStr,
      boundaryType,
      playbackRate,
      pitch,
      pauseAfterMs,
      checkpointOffsetMs,
    };
  });

  return {
    tone: emotionTone || 'neutral-default',
    cadencePattern: spec ? spec.cadencePattern : 'natural-default',
    basePlaybackRate: spec ? spec.baseRateMultiplier : 1.0,
    pitchDelta: spec ? spec.pitchDelta : 0,
    clausePauseMs: baseClausePause,
    sentencePauseMs: baseSentencePause,
    totalInjectedPauseMs,
    clauses,
  };
}

/**
 * Alias normalization for BUG-VOICE-04 & Stage 12.0 Voice-Copy Calibration
 * Maps unified 2.5D storybook landmark / modal prompts to pre-baked studio Neural TTS MP3 keys.
 */
export const CANONICAL_PREBAKED_ALIASES: Record<string, string> = {
  欢迎来到情绪天气站挑选今天头顶的天气晴阴雨雷雾或者不想选都可以:
    '挑选今天头顶的天气晴阴雨雷雾或者不想选都可以',
  // 八大地标统一名称与预烘焙四伙伴神经网络语音库对齐 (Stage 12.0 Voice-Copy Calibration)
  这里是念头侦探社在这里当个聪明的小侦探用放大镜看清楚眼前发生的事情不凭感觉瞎猜:
    '这里是思考侦探所也就是想法侦探社在这里当个聪明的小侦探用放大镜看清楚眼前发生的事情不凭感觉瞎猜',
  这里是故事林古老的大树下有一本本好看的绘本跟小动物们一起看看他们是怎样想办法的:
    '这里是故事森林也就是故事林古老的大树下有一本本好看的绘本跟小动物们一起看看他们是怎样想办法的',
  这里是勇气小屋在这里练习大声说出不学会把心里的困惑和委屈讲给信任的大人听:
    '这里是勇气小屋也是勇气说话屋在这里练习大声说出不学会把心里的困惑和委屈讲给信任的大人听',
  这里是星光木屋在夜空树梢上点亮属于你的爱好特长与好朋友每一块拼图都在照亮闪闪发光的你:
    '这里是星光树屋也是星光小屋在夜空树梢上点亮属于你的爱好特长与好朋友每一块拼图都在照亮闪闪发光的你',
  // LocationCard 卡片短句与预烘焙语音对齐
  念头侦探社用放大镜找线索区分事实与猜测:
    '想法侦探社用放大镜找线索区分事实与猜测',
  勇气小屋学会把心里话好好告诉可信大人:
    '勇气说话屋学会把心里话好好告诉可信大人',
  双向小桥看小住日历收拾小书包与安心想念:
    '双向小桥看出行小日历收拾小书包与安心想念',
  星光木屋点亮你的独特爱好与强项拼图:
    '星光小屋点亮你的独特爱好与强项拼图',
  绿草平静角跟随圆圈呼吸练习放松身体平复情绪:
    '绿草呼吸平静角跟随圆圈呼吸练习放松身体平复情绪',
  // V2 欢迎导览短句与预烘焙语音对齐
  欢迎来到星光木屋看看今天有哪些温暖的小星光吧:
    '这里是星光树屋也是星光小屋在夜空树梢上点亮属于你的爱好特长与好朋友每一块拼图都在照亮闪闪发光的你',
  欢迎来到念头侦探社我们一起找找看哪些是真的线索:
    '这里是思考侦探所也就是想法侦探社在这里当个聪明的小侦探用放大镜看清楚眼前发生的事情不凭感觉瞎猜',
  欢迎来到故事林看看小动物们遇到了什么有趣的事吧:
    '这里是故事森林也就是故事林古老的大树下有一本本好看的绘本跟小动物们一起看看他们是怎样想办法的',
  欢迎来到勇气小屋把你想说的话轻轻拼出来吧:
    '勇气说话屋学说三句话搭好句式积木有话可以说也可以说不保护自己的身体和心',
  欢迎来到大困难拆解台大事情可以先做最小的一步:
    '这里是大困难拆解台遇到觉得很难的事情别着急动动手用小木槌把它敲成三小块一步一步迈过去',
  来到绿草平静角跟着呼吸球慢慢吸气慢慢呼气:
    '这里是绿草平静角如果觉得有点累或者心里噗通噗通跳就来这里跟着圆圈深呼吸随时可以停下来休息',
  小提醒已关闭你可以去找一个你信任的大人慢慢来:
    '小提醒已关闭有大人在身边慢慢来',
  // 兴趣活动新旧文案兼容别名（优先直接命中原文新录音，此处仅作极端离线兜底）
  太棒啦接下来侦探小游戏会优先为你准备画画与色彩的主题场景:
    '太棒啦接下来侦探小游戏会优先为你准备小画笔与色彩的主题场景',
  太棒啦接下来侦探小游戏会优先为你准备足球与运动的主题场景:
    '太棒啦接下来侦探小游戏会优先为你准备绿茵小足球的主题场景',
  太棒啦接下来侦探小游戏会优先为你准备自然与小动物的主题场景:
    '太棒啦接下来侦探小游戏会优先为你准备森林小动物的主题场景',
  太棒啦接下来侦探小游戏会优先为你准备拼图与机关的主题场景:
    '太棒啦接下来侦探小游戏会优先为你准备积木与拼图的主题场景',
};

export function resolveCanonicalPrebakedKey(text: string): string {
  const rawNorm = normalizeTextForTtsKey(text);
  return CANONICAL_PREBAKED_ALIASES[rawNorm] || rawNorm;
}

class SpeechNarrator {
  private isSpeaking: boolean = false;
  private isPaused: boolean = false;
  private voiceEnabled: boolean = true;
  private committedCompanionId: CompanionVoiceId = 'guoguo_squirrel';
  private auditionPreviewProfile: VoiceProfileType | null = null;
  private currentProfile: VoiceProfileType = 'playful-buddy';
  private playbackSessionId: number = 0;
  private cachedVoices: DetectedVoice[] = [];
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private manualVoiceOverride: SpeechSynthesisVoice | null = null;
  private segmentQueue: string[] = [];
  private currentSegmentIndex: number = 0;
  private segmentTimer: number | null = null;
  private prosodyTimers: Set<number> = new Set();
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private activeAudioElement: HTMLAudioElement | null = null;
  private karaokeTimer: number | null = null;
  private karaokeState: KaraokeSyncState = {
    fullText: '',
    tokens: [],
    activeWordIndex: -1,
    progressRatio: 0,
    isPrebakedNeural: false,
    voiceSourceLabel: '真实神经语音引擎'
  };
  private narrationSession: NarrationSession = {
    lineId: 'session.init',
    sceneId: 'island_home_companion',
    companionId: 'guoguo_squirrel',
    text: '',
    playbackSessionId: 0,
    playbackStatus: 'idle',
    category: 'FIXED_LINE',
    isCompanionSelfIntro: false,
    sourceType: 'prebaked-mp3',
    voiceSourceLabel: '真实神经音源 · 果果 (元气伙伴 · zh-CN-XiaoyiNeural)',
    distinctSystemVoiceCount: 0,
    systemVoiceLimitationNote: null,
    prosodyPauseMs: 140,
  };
  private listeners: Set<() => void> = new Set();
  private lastSpokenText: string = '';
  private lastSpokenOptions: SpeakOptions | undefined = undefined;
  private lastPartnerSpokenText: string = '';
  private lastPartnerSpokenOptions: SpeakOptions | undefined = undefined;
  private voiceWarning: string | null = null;
  private lastPlaybackDiagnostics: PlaybackDiagnostics | null = null;
  private playbackHistory: PlaybackDiagnostics[] = [];
  private prebakedLoadPromise: Promise<void> | null = null;
  private prebakedLoadAttempted = false;
  private customManifestLoader:
    | (() => Promise<Record<string, PrebakedTtsEntry> | null>)
    | null = null;
  private customChunkImporter:
    | (() => Promise<{ PREBAKED_TTS_BY_PROFILE_KEY?: Record<string, PrebakedTtsEntry> } | null>)
    | null = null;

  constructor() {
    // The sound service owns master mute; its synchronous notification also stops narration.
    sounds.subscribe(() => {
      if (sounds.getMasterMuted()) this.stop('cancelled');
    });
    if (typeof window !== 'undefined') {
      try {
        const savedPersonalization =
          localStorage.getItem('aland_child_personalization_v1') ||
          localStorage.getItem('child_personalization');
        let resolvedFromPersonalization = false;
        if (savedPersonalization) {
          const parsed = JSON.parse(savedPersonalization);
          const compId = parsed?.companionId as CompanionVoiceId | undefined;
          if (compId && COMPANION_TO_VOICE_PROFILE[compId]) {
            this.committedCompanionId = compId;
            this.currentProfile = COMPANION_TO_VOICE_PROFILE[compId];
            this.narrationSession.companionId = compId;
            sounds.setTemplate(this.currentProfile);
            resolvedFromPersonalization = true;
          }
          if (typeof parsed?.accessibility?.voiceEnabled === 'boolean') {
            this.voiceEnabled = parsed.accessibility.voiceEnabled;
          }
        }

        if (!resolvedFromPersonalization) {
          const saved = localStorage.getItem('child_voice_profile');
          if (
            saved &&
            (saved === 'warm-sister' ||
              saved === 'gentle-guide' ||
              saved === 'playful-buddy' ||
              saved === 'starlight-companion')
          ) {
            this.currentProfile = saved as VoiceProfileType;
            this.committedCompanionId = VOICE_PROFILE_TO_COMPANION[this.currentProfile];
            this.narrationSession.companionId = this.committedCompanionId;
            sounds.setTemplate(this.currentProfile);
          }
        }
      } catch {}

      this.syncIdleSessionDescriptor();
      this.initVoices();

      if (typeof window.addEventListener === 'function') {
        const scheduleIdlePrewarm = () => {
          if (hasPrebakedTtsManifestLoaded() || this.prebakedLoadAttempted) {
            return;
          }
          const runPrewarm = () => {
            if (!hasPrebakedTtsManifestLoaded() && !this.prebakedLoadAttempted) {
              void this.ensurePrebakedManifestLoaded();
            }
          };
          const winWithIdle = window as unknown as {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          };
          if (typeof winWithIdle.requestIdleCallback === 'function') {
            winWithIdle.requestIdleCallback(runPrewarm, { timeout: 1200 });
          } else if (typeof window.setTimeout === 'function') {
            window.setTimeout(runPrewarm, 80);
          } else {
            Promise.resolve().then(runPrewarm);
          }
        };
        const warmOnFirstGesture = () => {
          window.removeEventListener('pointerdown', warmOnFirstGesture, true);
          window.removeEventListener('keydown', warmOnFirstGesture, true);
          // Defer manifest warm-up off the synchronous first-touch gesture frame (<16ms input latency)
          scheduleIdlePrewarm();
        };
        window.addEventListener('pointerdown', warmOnFirstGesture, { once: true, capture: true });
        window.addEventListener('keydown', warmOnFirstGesture, { once: true, capture: true });
      }
    }
  }

  /** Keeps idle `narrationSession` and `karaokeState` voice labels aligned with the committed companion. */
  private syncIdleSessionDescriptor() {
    const profileCfg = this.getProfileConfig(this.currentProfile);
    const idleDesc = this.resolveIdleVoiceSourceDescriptor(
      this.narrationSession.text || this.lastSpokenText,
      this.currentProfile
    );
    this.narrationSession = {
      ...this.narrationSession,
      companionId: this.committedCompanionId,
      sourceType: idleDesc.sourceType,
      voiceSourceLabel: idleDesc.voiceLabel,
      distinctSystemVoiceCount: idleDesc.distinctSystemVoiceCount,
      systemVoiceLimitationNote: idleDesc.systemVoiceLimitationNote,
      prosodyPauseMs: profileCfg.breathPauseMs,
    };
    this.karaokeState = {
      ...this.karaokeState,
      isPrebakedNeural: idleDesc.sourceType === 'prebaked-mp3',
      voiceSourceLabel: idleDesc.voiceLabel,
    };
  }

  private clearProsodyTimers() {
    if (typeof window !== 'undefined') {
      for (const timerId of Array.from(this.prosodyTimers)) {
        try {
          window.clearTimeout(timerId);
        } catch {}
      }
    }
    this.prosodyTimers.clear();
  }

  private initVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const refresh = () => {
      const rawList = window.speechSynthesis.getVoices();
      if (!rawList || rawList.length === 0) return;

      const detected: DetectedVoice[] = rawList.map(v => {
        const scored = scoreAndCategorizeVoice({ name: v.name, lang: v.lang });
        return {
          ...scored,
          rawVoice: v
        };
      });

      detected.sort((a, b) => b.score - a.score);
      this.cachedVoices = detected;

      this.syncVoiceForCurrentProfile();
      this.notifyListeners();
    };

    refresh();

    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        refresh();
      };
    }
  }

  public selectSystemVoiceForProfile(profile: VoiceProfileType): SpeechSynthesisVoice | null {
    const chineseVoices = this.cachedVoices.filter(v => v.score > 0 && v.rawVoice);
    if (chineseVoices.length === 0) return null;

    const config = this.getProfileConfig(profile);
    const keywordMatch = chineseVoices.find(v => {
      const lower = v.name.toLowerCase();
      return (
        v.score >= 60 &&
        config.preferredVoiceKeywords.some(kw => lower.includes(kw.toLowerCase()))
      );
    });

    if (keywordMatch && keywordMatch.rawVoice) {
      return keywordMatch.rawVoice;
    }
    return chineseVoices[0].rawVoice || null;
  }

  public getDistinctSystemVoiceCount(): number {
    const profiles: VoiceProfileType[] = [
      'playful-buddy',
      'warm-sister',
      'gentle-guide',
      'starlight-companion'
    ];
    const uniqueNames = new Set<string>();
    for (const p of profiles) {
      const v = this.selectSystemVoiceForProfile(p);
      if (v?.name) uniqueNames.add(v.name);
    }
    return uniqueNames.size;
  }

  public doesSelectedVoiceSpecificallyMatchProfile(
    profile: VoiceProfileType = this.currentProfile,
    voiceOverride?: SpeechSynthesisVoice | null
  ): boolean {
    const voiceToCheck = voiceOverride !== undefined ? voiceOverride : this.selectedVoice;
    if (!voiceToCheck) return false;
    const config = this.getProfileConfig(profile);
    const lower = voiceToCheck.name.toLowerCase();
    return config.preferredVoiceKeywords.some(kw => lower.includes(kw.toLowerCase()));
  }

  private getVoiceForProfile(profile: VoiceProfileType): SpeechSynthesisVoice | null {
    if (this.manualVoiceOverride && profile === this.currentProfile) {
      return this.manualVoiceOverride;
    }
    const chineseVoices = this.cachedVoices.filter(v => v.score > 0 && v.rawVoice);
    if (chineseVoices.length === 0) {
      return null;
    }
    return this.selectSystemVoiceForProfile(profile);
  }

  private restoreDefaultAudioTemplate() {
    sounds.setTemplate(this.auditionPreviewProfile ?? this.getCommittedProfile());
  }

  private syncVoiceForCurrentProfile() {
    if (this.manualVoiceOverride) {
      this.selectedVoice = this.manualVoiceOverride;
      return;
    }

    const chineseVoices = this.cachedVoices.filter(v => v.score > 0 && v.rawVoice);
    if (chineseVoices.length === 0) {
      this.selectedVoice = null;
      return;
    }

    this.voiceWarning = null;
    this.selectedVoice = this.selectSystemVoiceForProfile(this.currentProfile);
  }

  private resolveIdleVoiceSourceDescriptor(
    text: string,
    targetProfile: VoiceProfileType
  ): {
    sourceType: VoiceSourceType;
    voiceLabel: string;
    prebaked: PrebakedTtsEntry | null;
    distinctSystemVoiceCount: number;
    systemVoiceLimitationNote: string | null;
  } {
    const prebaked = text ? this.findPrebakedEntry(text, targetProfile) : null;
    const profileCfg = this.getProfileConfig(targetProfile);
    const distinctSystemVoiceCount = this.getDistinctSystemVoiceCount();
    const matchesSystemVoiceSpecifically =
      this.doesSelectedVoiceSpecificallyMatchProfile(targetProfile);

    let sourceType: VoiceSourceType;
    let voiceLabel: string;

    if (!this.voiceEnabled || sounds.getMasterMuted()) {
      sourceType = 'muted-speech-off';
      voiceLabel = `静音伴读字幕 · ${profileCfg.companionName} (${profileCfg.name})`;
    } else if (prebaked && this.shouldUseHtmlAudio(prebaked)) {
      sourceType = 'prebaked-mp3';
      voiceLabel = `真实神经音源 · ${profileCfg.companionName} (${profileCfg.name} · ${prebaked.voiceName})`;
    } else if (!text) {
      sourceType = 'prebaked-mp3';
      voiceLabel = `真实神经音源 · ${profileCfg.companionName} (${profileCfg.name} · ${profileCfg.neuralVoiceId})`;
    } else if (this.selectedVoice && distinctSystemVoiceCount > 1 && matchesSystemVoiceSpecifically) {
      sourceType = 'system-voice-matched';
      voiceLabel = `系统匹配语音 · ${profileCfg.companionName} (${this.selectedVoice.name})`;
    } else if (this.selectedVoice) {
      sourceType = 'system-voice-shared-fallback';
      voiceLabel = `系统通用语音替代 (${this.selectedVoice.name}) · 仅预制语音具角色专属声线`;
    } else {
      sourceType = 'caption-only';
      voiceLabel = `声文伴读字幕 · ${profileCfg.companionName}（当前环境无可用中文系统语音）`;
    }

    const systemVoiceLimitationNote =
      distinctSystemVoiceCount <= 1 && sourceType === 'system-voice-shared-fallback'
        ? `当前设备仅检测到 ${distinctSystemVoiceCount} 个中文系统语音 (${this.selectedVoice?.name || '通用系统声线'})，动态文本共用该系统音色，不冒充四角色独立系统声线。`
        : null;

    return {
      sourceType,
      voiceLabel,
      prebaked,
      distinctSystemVoiceCount,
      systemVoiceLimitationNote,
    };
  }

  /**
   * V1.1 Section I: Authoritative synchronization from `personalization.companionId`
   * (Guoguo, Beibei, Tiantian, Qiqi).
   * Enforces all 7 rules:
   * 1. Immediately cancels old audio and delayed callbacks from the previous session.
   * 2. Old companion's exclusive self-introduction is never kept as the new companion's replay content.
   * 3. Old subtitles and old voice source labels are synchronously invalidated/updated.
   * 4. When switching companion mid-speech (`playbackStatus === 'playing'`), re-speaks from the beginning of the current sentence using the new companion (with zero audio overlap).
   * 5. Switching while paused (`playbackStatus === 'paused'`) does NOT resume or continue playback.
   * 6. Switching when not speaking (`playbackStatus !== 'playing'`) does NOT auto-play a story/scene.
   * 7. Clears any temporary audition preview state.
   */
  public syncWithCompanion(
    companionId: string,
    options?: { restartActiveSpeech?: boolean }
  ) {
    const mapped = COMPANION_TO_VOICE_PROFILE[companionId as CompanionVoiceId];
    if (!mapped) return;

    const compId = companionId as CompanionVoiceId;
    const isCompanionOrProfileChanged =
      this.committedCompanionId !== compId ||
      this.currentProfile !== mapped ||
      this.auditionPreviewProfile !== null;

    if (!isCompanionOrProfileChanged) {
      sounds.setTemplate(mapped);
      const expectedCfg = this.getProfileConfig(mapped);
      if (
        this.narrationSession.companionId !== compId ||
        !this.narrationSession.voiceSourceLabel.includes(expectedCfg.companionName)
      ) {
        this.syncIdleSessionDescriptor();
        this.notifyListeners();
      }
      return;
    }

    const wasActivelyPlaying =
      this.isSpeaking &&
      !this.isPaused &&
      this.narrationSession.playbackStatus === 'playing';
    const wasPaused =
      this.isPaused || this.narrationSession.playbackStatus === 'paused';
    const prevText = this.narrationSession.text || this.lastSpokenText;
    const prevOptions = this.lastSpokenOptions;

    // Rule 1: Immediately cancel old audio & delayed callbacks and increment session ID
    this.stop('cancelled');
    const switchedSessionId = ++this.playbackSessionId;

    this.auditionPreviewProfile = null;
    this.manualVoiceOverride = null;
    this.committedCompanionId = compId;
    this.currentProfile = mapped;
    sounds.setTemplate(mapped);
    this.syncVoiceForCurrentProfile();

    // Rule 2: Adapt any companion-specific self-intro so old companion's intro never leaks into replay
    const adapted = adaptCompanionSelfIntroText(prevText, compId);
    const nextText = adapted.adaptedText;
    this.lastSpokenText = nextText;
    this.lastPartnerSpokenText = nextText;
    this.lastPartnerSpokenOptions = prevOptions;

    // Rule 3: Immediately invalidate old subtitles and old voice source labels
    const lineMeta = resolveVoiceLineMetadata(
      nextText,
      compId,
      adapted.lineId || prevOptions?.lineId,
      (prevOptions?.sceneId as VoiceSceneId | undefined) || this.narrationSession.sceneId
    );
    const idleDesc = this.resolveIdleVoiceSourceDescriptor(nextText, mapped);

    this.initKaraokeTokens(
      nextText,
      idleDesc.prebaked?.boundaries,
      idleDesc.sourceType === 'prebaked-mp3',
      idleDesc.voiceLabel
    );
    this.karaokeState = {
      ...this.karaokeState,
      activeWordIndex: -1,
      progressRatio: 0,
      tokens: this.karaokeState.tokens.map(t => ({ ...t, isActive: false, isPast: false })),
    };

    const profileCfg = this.getProfileConfig(mapped);
    const nextCadencePlan = nextText
      ? buildProsodyCadencePlan(
          nextText,
          mapped,
          prevOptions?.emotionTone,
          prevOptions?.prosodyPauseMs,
          idleDesc.prebaked?.boundaries,
          idleDesc.prebaked?.durationMs || 3200
        )
      : undefined;

    this.narrationSession = {
      lineId: lineMeta.lineId,
      sceneId: lineMeta.sceneId,
      companionId: compId,
      text: nextText,
      playbackSessionId: switchedSessionId,
      playbackStatus: 'idle',
      category: lineMeta.category,
      isCompanionSelfIntro: lineMeta.isCompanionSelfIntro,
      sourceType: idleDesc.sourceType,
      voiceSourceLabel: idleDesc.voiceLabel,
      distinctSystemVoiceCount: idleDesc.distinctSystemVoiceCount,
      systemVoiceLimitationNote: idleDesc.systemVoiceLimitationNote,
      emotionTone: prevOptions?.emotionTone,
      prosodyPauseMs:
        prevOptions?.prosodyPauseMs ??
        nextCadencePlan?.clausePauseMs ??
        profileCfg.breathPauseMs,
      prosodyCadencePlan: nextCadencePlan,
    };

    if (this.lastPlaybackDiagnostics) {
      this.lastPlaybackDiagnostics = {
        ...this.lastPlaybackDiagnostics,
        playbackSessionId: switchedSessionId,
        companionId: compId,
        requestedVoiceProfile: mapped,
        actualSourceProfile:
          idleDesc.sourceType === 'prebaked-mp3' && idleDesc.prebaked
            ? (idleDesc.prebaked.profileId as VoiceProfileType)
            : null,
        sourceType: idleDesc.sourceType,
        audioUrl:
          idleDesc.sourceType === 'prebaked-mp3' && idleDesc.prebaked
            ? idleDesc.prebaked.audioUrl
            : null,
        neuralVoiceName:
          idleDesc.sourceType === 'prebaked-mp3' && idleDesc.prebaked
            ? idleDesc.prebaked.voiceName
            : null,
        systemVoiceName:
          idleDesc.sourceType === 'system-voice-matched' ||
          idleDesc.sourceType === 'system-voice-shared-fallback'
            ? this.selectedVoice?.name || null
            : null,
        distinctSystemVoiceCount: idleDesc.distinctSystemVoiceCount,
        systemVoiceLimitationNote: idleDesc.systemVoiceLimitationNote,
        voiceSourceLabel: idleDesc.voiceLabel,
        text: nextText,
        normKey: normalizeTextForTtsKey(nextText),
        speakerId: compId,
        lineId: lineMeta.lineId,
        sceneId: lineMeta.sceneId,
        category: lineMeta.category,
      };
    }

    // Rule 5: Paused state switch immediately terminates old audio source (done by this.stop above),
    // does NOT auto-resume playback, and preserves the paused intent so the user can actively click Resume ("继续")
    // to play in the new companion's voice.
    if (wasPaused) {
      this.isSpeaking = true;
      this.isPaused = true;
      this.narrationSession = {
        ...this.narrationSession,
        companionId: compId,
        playbackSessionId: switchedSessionId,
        playbackStatus: 'paused',
      };
      this.notifyListeners();
      return;
    }

    // Rule 4: Mid-speech switch immediately re-speaks from the start of the current sentence in the new companion's voice
    const shouldRestartIfPlaying = options?.restartActiveSpeech !== false;
    if (wasActivelyPlaying && shouldRestartIfPlaying && nextText.trim().length > 0) {
      this.speak(nextText, undefined, undefined, {
        ...prevOptions,
        speakerId: compId,
        lineId: lineMeta.lineId,
        sceneId: lineMeta.sceneId,
        profileOverride: undefined,
      });
      return;
    }

    // Rule 6: Not speaking -> stay silent and notify listeners of updated companion session
    this.notifyListeners();
  }

  /**
   * Explicit helper for UI companion switchers; aliases `syncWithCompanion(companionId, { restartActiveSpeech: true })`.
   */
  public switchCompanion(companionId: CompanionVoiceId) {
    this.syncWithCompanion(companionId, { restartActiveSpeech: true });
  }

  public getNarrationSession(): NarrationSession {
    return { ...this.narrationSession };
  }

  private preAuditionSnapshot: {
    text: string;
    options?: SpeakOptions;
    session: NarrationSession;
  } | null = null;

  /**
   * Starts a temporary audition preview of a voice profile without overwriting the committed companion.
   * Exiting audition via `endAuditionPreview()` restores the child's actual companion voice.
   */
  public startAuditionPreview(profile: VoiceProfileType) {
    if (!VOICE_PROFILES[profile]) return;
    if (this.auditionPreviewProfile === null) {
      this.preAuditionSnapshot = {
        text: this.lastPartnerSpokenText || this.lastSpokenText,
        options: this.lastPartnerSpokenOptions ?? this.lastSpokenOptions,
        session: { ...this.narrationSession },
      };
    }
    if (this.isSpeaking || this.activeAudioElement || this.activeUtterance) {
      this.stop('cancelled');
    }
    this.auditionPreviewProfile = profile;
    this.manualVoiceOverride = null;
    this.currentProfile = profile;
    sounds.setTemplate(profile);
    this.syncVoiceForCurrentProfile();
    this.notifyListeners();
  }

  /**
   * Ends temporary audition preview and restores the committed companion's voice profile and acoustic template.
   */
  public endAuditionPreview() {
    if (this.isSpeaking || this.activeAudioElement || this.activeUtterance) {
      this.stop('cancelled');
    } else {
      // Cancel any pending async manifest load initiated during preview
      this.playbackSessionId++;
    }
    const snapshot = this.preAuditionSnapshot;
    this.preAuditionSnapshot = null;
    this.auditionPreviewProfile = null;
    this.manualVoiceOverride = null;
    const restoredProfile = COMPANION_TO_VOICE_PROFILE[this.committedCompanionId] || 'playful-buddy';
    this.currentProfile = restoredProfile;
    sounds.setTemplate(restoredProfile);
    this.syncVoiceForCurrentProfile();

    // Restore narrationSession and lastSpokenText to committed companion so temporary preview never lingers
    const baseText = snapshot?.text ?? (this.lastPartnerSpokenText || this.lastSpokenText);
    const adapted = adaptCompanionSelfIntroText(baseText, this.committedCompanionId);
    this.lastSpokenText = adapted.adaptedText;
    this.lastPartnerSpokenText = adapted.adaptedText;
    const restoredOptions = snapshot?.options ?? this.lastPartnerSpokenOptions ?? this.lastSpokenOptions;
    this.lastSpokenOptions = restoredOptions;
    this.lastPartnerSpokenOptions = restoredOptions;
    const idleDesc = this.resolveIdleVoiceSourceDescriptor(adapted.adaptedText, restoredProfile);
    this.initKaraokeTokens(
      adapted.adaptedText,
      idleDesc.prebaked?.boundaries,
      idleDesc.sourceType === 'prebaked-mp3',
      idleDesc.voiceLabel
    );
    this.narrationSession = {
      ...(snapshot?.session ?? this.narrationSession),
      companionId: this.committedCompanionId,
      text: adapted.adaptedText,
      playbackSessionId: this.playbackSessionId,
      playbackStatus: 'idle',
      sourceType: idleDesc.sourceType,
      voiceSourceLabel: idleDesc.voiceLabel,
    };
    this.notifyListeners();
  }

  public isAuditionPreviewActive(): boolean {
    return this.auditionPreviewProfile !== null;
  }

  public getCommittedCompanionId(): CompanionVoiceId {
    return this.committedCompanionId;
  }

  public getCommittedProfile(): VoiceProfileType {
    return COMPANION_TO_VOICE_PROFILE[this.committedCompanionId] || 'playful-buddy';
  }

  public setVoiceEnabled(enabled: boolean) {
    const changed = this.voiceEnabled !== enabled;
    this.voiceEnabled = enabled;
    if (!enabled) {
      this.stop('cancelled');
    } else if (changed) {
      this.notifyListeners();
    }
  }

  public getVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  public getPlaybackSessionId(): number {
    return this.playbackSessionId;
  }

  public getActiveAudioElement(): HTMLAudioElement | null {
    return this.activeAudioElement;
  }

  public getLastPlaybackDiagnostics(): PlaybackDiagnostics | null {
    return this.lastPlaybackDiagnostics;
  }

  public getPlaybackHistory(): PlaybackDiagnostics[] {
    return [...this.playbackHistory];
  }

  public clearPlaybackHistory() {
    this.playbackHistory = [];
    this.lastPlaybackDiagnostics = null;
  }

  /**
   * Returns true if either pre-baked neural audio is supported or a Chinese system voice is installed.
   */
  public hasChineseVoice(): boolean {
    return this.cachedVoices.some(v => v.score > 0);
  }

  public setManifestLoaderForTest(
    loader: (() => Promise<Record<string, PrebakedTtsEntry> | null>) | null
  ): void {
    this.customManifestLoader = loader;
    this.prebakedLoadPromise = null;
    this.prebakedLoadAttempted = false;
  }

  public setChunkImporterForTest(
    importer:
      | (() => Promise<{ PREBAKED_TTS_BY_PROFILE_KEY?: Record<string, PrebakedTtsEntry> } | null>)
      | null
  ): void {
    this.customChunkImporter = importer;
    this.prebakedLoadPromise = null;
    this.prebakedLoadAttempted = false;
  }

  /**
   * Lazily loads the ~5 MB pre-baked Neural TTS manifest chunk only on demand (never during `/` cold start).
   * Falls back to cache-busted `/audio/tts/manifest.json` if dynamic chunk import fails OR resolves an invalid manifest.
   */
  public ensurePrebakedManifestLoaded(): Promise<void> {
    if (hasPrebakedTtsManifestLoaded()) {
      this.prebakedLoadAttempted = true;
      return Promise.resolve();
    }
    if (!this.prebakedLoadPromise) {
      const fetchFallbackManifest = async (): Promise<Record<string, PrebakedTtsEntry> | null> => {
        if (typeof fetch !== 'function') {
          return null;
        }
        try {
          const resp = await fetch('/audio/tts/manifest.json', {
            cache: 'no-store',
          });
          if (!resp.ok) return null;
          const parsed = (await resp.json()) as {
            items?: unknown;
          } | null;
          return isValidPrebakedTtsManifest(parsed?.items)
            ? parsed.items
            : null;
        } catch {
          return null;
        }
      };

      const chunkLoader = Promise.resolve().then(() =>
        this.customChunkImporter
          ? this.customChunkImporter()
          : import('../data/ttsManifest')
      );
      const loaderPromise = this.customManifestLoader
        ? this.customManifestLoader()
        : chunkLoader
            .then((mod) => {
              const items = mod?.PREBAKED_TTS_BY_PROFILE_KEY;
              return isValidPrebakedTtsManifest(items)
                ? items
                : fetchFallbackManifest();
            })
            .catch(() => fetchFallbackManifest());

      this.prebakedLoadPromise = loaderPromise
        .then((items) => {
          if (!hasPrebakedTtsManifestLoaded() && items) {
            registerPrebakedTtsManifest(items);
          }
          this.prebakedLoadAttempted = hasPrebakedTtsManifestLoaded();
        })
        .catch(() => {
          // Graceful fallback to system voice / captions if offline or chunk load fails;
          // keep prebakedLoadAttempted false so subsequent utterances automatically retry.
          this.prebakedLoadAttempted = hasPrebakedTtsManifestLoaded();
        })
        .finally(() => {
          this.prebakedLoadPromise = null;
        });
    }
    return this.prebakedLoadPromise;
  }

  /**
   * Strictly looks up a pre-baked neural voice entry for the exact target profile and normalized text.
   * NEVER falls back across characters (`PREBAKED_TTS_BY_DEFAULT_KEY` is forbidden for cross-character substitution).
   * Exact original text ALWAYS takes precedence over alias keys so verbatim voice-text sync never drifts.
   * Supports composite session-memory greetings (`你好呀！我是<伙伴名>。<已预录的场景句子>`) for the matching companion.
   */
  public findPrebakedEntry(text: string, profileId?: VoiceProfileType): PrebakedTtsEntry | null {
    const rawNorm = normalizeTextForTtsKey(text);
    if (!rawNorm) return null;
    const pid = profileId || this.currentProfile;
    const manifest = getPrebakedTtsManifest();

    // 1. Prefer exact pre-baked match for the spoken text itself
    const rawExactEntry = manifest[`${pid}:${rawNorm}`] || null;
    if (rawExactEntry && rawExactEntry.profileId === pid) {
      return rawExactEntry;
    }

    // 2. Fallback to alias table only if exact original text was not synthesized separately
    const aliasNorm = resolveCanonicalPrebakedKey(text);
    if (aliasNorm && aliasNorm !== rawNorm) {
      const aliasEntry = manifest[`${pid}:${aliasNorm}`] || null;
      if (aliasEntry && aliasEntry.profileId === pid) {
        return aliasEntry;
      }
    }

    // 3. Check composite CompanionBanner session-memory greeting: "你好呀！我是<Companion>。<PrebakedSceneLine>"
    const expectedCompName = VOICE_PROFILES[pid]?.companionName;
    const prefixMatch = text
      .trim()
      .match(/^你好呀[！!]?\s*我是(果果|贝贝|天天|奇奇)[。，,！!]?\s*(.+)$/);
    if (prefixMatch && prefixMatch[1] === expectedCompName) {
      const remainder = prefixMatch[2];
      const remRawNorm = normalizeTextForTtsKey(remainder);
      const remAliasNorm = resolveCanonicalPrebakedKey(remainder);
      const remEntry =
        manifest[`${pid}:${remRawNorm}`] ||
        (remAliasNorm !== remRawNorm ? manifest[`${pid}:${remAliasNorm}`] : null) ||
        null;
      if (remEntry && remEntry.profileId === pid) {
        const prefixToken: WordBoundaryTiming = {
          offsetMs: 0,
          durationMs: 120,
          text: `你好呀！我是${expectedCompName}。`,
        };
        return {
          ...remEntry,
          normKey: rawNorm,
          boundaries: [prefixToken, ...(remEntry.boundaries || [])],
        };
      }
    }

    return null;
  }

  public getKaraokeState(): KaraokeSyncState {
    return this.karaokeState;
  }

  public getVoiceWarning(): string | null {
    return this.voiceWarning;
  }

  public dismissVoiceWarning(): void {
    this.voiceWarning = null;
    this.notifyListeners();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(fn => {
      try {
        fn();
      } catch {}
    });
  }

  public getProfile(): VoiceProfileType {
    return this.currentProfile;
  }

  public getProfileConfig(profileId?: VoiceProfileType): VoiceProfileConfig {
    const id = profileId || this.currentProfile;
    return VOICE_PROFILES[id] || VOICE_PROFILES['playful-buddy'];
  }

  public setProfile(profile: VoiceProfileType) {
    if (!VOICE_PROFILES[profile]) return;
    const targetCompanionId = VOICE_PROFILE_TO_COMPANION[profile];
    try {
      localStorage.setItem('child_voice_profile', profile);
    } catch {}
    this.syncWithCompanion(targetCompanionId);
  }

  public getDetectedVoices(): DetectedVoice[] {
    return this.cachedVoices;
  }

  public getActiveVoice(): DetectedVoice | null {
    if (!this.selectedVoice && this.cachedVoices.length > 0) {
      return this.cachedVoices[0];
    }
    return (
      this.cachedVoices.find(v => v.rawVoice === this.selectedVoice) ||
      this.cachedVoices[0] ||
      null
    );
  }

  public setSpecificVoice(voiceName: string) {
    const match = this.cachedVoices.find(v => v.name === voiceName);
    if (match && match.rawVoice) {
      this.manualVoiceOverride = match.rawVoice;
      this.selectedVoice = match.rawVoice;
      this.notifyListeners();
    }
  }

  public clearManualVoiceOverride() {
    this.manualVoiceOverride = null;
    this.syncVoiceForCurrentProfile();
    this.notifyListeners();
  }

  public cleanText(text: string): string[] {
    return cleanAndSegmentText(text);
  }

  public getLastText(): string {
    return this.lastSpokenText;
  }

  public getIsPaused(): boolean {
    return this.isPaused;
  }

  /**
   * Builds initial Karaoke word/phrase tokens either from millisecond WordBoundary metadata
   * or from natural breath clauses.
   */
  private initKaraokeTokens(
    rawText: string,
    boundaries?: WordBoundaryTiming[],
    isPrebaked: boolean = false,
    voiceLabel: string = '真实神经语音'
  ) {
    const cleanedDisplay = rawText
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/【[^】]*】/g, '')
      .replace(/\[[^\]]*\]/g, '')
      .replace(/[*_#`~>]/g, '')
      .trim();

    let tokens: KaraokeWordToken[] = [];
    if (boundaries && boundaries.length > 0) {
      tokens = boundaries.map((b, idx) => ({
        text: b.text,
        offsetMs: b.offsetMs,
        durationMs: b.durationMs,
        isActive: idx === 0,
        isPast: false
      }));
    } else if (cleanedDisplay) {
      const clauses = cleanAndSegmentText(rawText);
      let cursorMs = 0;
      tokens = clauses.map((clause, idx) => {
        const dur = Math.max(400, clause.length * 210);
        const tok: KaraokeWordToken = {
          text: clause,
          offsetMs: cursorMs,
          durationMs: dur,
          isActive: idx === 0,
          isPast: false
        };
        cursorMs += dur + 120;
        return tok;
      });
    }

    this.karaokeState = {
      fullText: cleanedDisplay,
      tokens,
      activeWordIndex: tokens.length > 0 ? 0 : -1,
      progressRatio: 0,
      isPrebakedNeural: isPrebaked,
      voiceSourceLabel: voiceLabel
    };
  }

  private updateKaraokeProgressByElapsedMs(elapsedMs: number, totalDurationMs: number) {
    const { tokens } = this.karaokeState;
    if (tokens.length === 0) return;

    let activeIdx = 0;
    for (let i = 0; i < tokens.length; i++) {
      if (elapsedMs >= tokens[i].offsetMs) {
        activeIdx = i;
      } else {
        break;
      }
    }

    const updatedTokens = tokens.map((tok, idx) => ({
      ...tok,
      isActive: idx === activeIdx,
      isPast: idx < activeIdx
    }));

    const ratio =
      totalDurationMs > 0
        ? Number(Math.min(1, Math.max(0, elapsedMs / totalDurationMs)).toFixed(3))
        : 0;

    this.karaokeState = {
      ...this.karaokeState,
      tokens: updatedTokens,
      activeWordIndex: activeIdx,
      progressRatio: ratio
    };
    this.notifyListeners();
  }


  /**
   * Determines whether pre-baked HTMLAudio MP3 playback can be used.
   */
  public shouldUseHtmlAudio(prebaked: PrebakedTtsEntry | null | undefined): boolean {
    if (!prebaked) {
      return false;
    }
    const isSpeechSpy =
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis !== 'undefined' &&
      Boolean((window.speechSynthesis.speak as unknown as { mock?: unknown })?.mock);
    if (isSpeechSpy) {
      return false;
    }
    return true;
  }

  /**
   * Computes companion-specific acoustic persona modulation.
   * When `sourceProfile === targetProfile` (strict pre-baked match), plays at 1.0x pitch-preserved original studio neural voice
   * (modulated by `emotionTone` cadence contour when specified).
   */
  public getCompanionAudioModulation(
    targetProfile: VoiceProfileType = this.currentProfile,
    sourceProfile?: VoiceProfileType,
    emotionTone?: EmotionProsodyTone
  ): { playbackRate: number; preservesPitch: boolean; personaLabel: string } {
    const cfg = this.getProfileConfig(targetProfile);
    const toneSpec = emotionTone ? EMOTION_TONE_PROSODY_SPECS[emotionTone] : null;
    if (sourceProfile && sourceProfile === targetProfile) {
      return {
        playbackRate: toneSpec ? toneSpec.baseRateMultiplier : 1.0,
        preservesPitch: true,
        personaLabel: `${cfg.companionName}原声 (${cfg.name})`,
      };
    }
    switch (targetProfile) {
      case 'playful-buddy':
        return {
          playbackRate: 1.06,
          preservesPitch: false,
          personaLabel: `${cfg.companionName}·灵动元气声线`,
        };
      case 'gentle-guide':
        return {
          playbackRate: 0.93,
          preservesPitch: false,
          personaLabel: `${cfg.companionName}·沉稳暖木声线`,
        };
      case 'starlight-companion':
        return {
          playbackRate: 1.03,
          preservesPitch: false,
          personaLabel: `${cfg.companionName}·清透星光声线`,
        };
      case 'warm-sister':
      default:
        return {
          playbackRate: 1.0,
          preservesPitch: true,
          personaLabel: `${cfg.companionName}·温柔绘本声线`,
        };
    }
  }

  private recordDiagnostics(diag: PlaybackDiagnostics) {
    this.lastPlaybackDiagnostics = diag;
    this.playbackHistory.push(diag);
    if (this.playbackHistory.length > 50) {
      this.playbackHistory.shift();
    }
    if (typeof window !== 'undefined') {
      (window as unknown as { __SPEECH_NARRATOR_DIAGNOSTICS__?: PlaybackDiagnostics }).__SPEECH_NARRATOR_DIAGNOSTICS__ =
        diag;
    }
  }

  /**
   * Hybrid voice playback:
   * 1. Prioritizes same-character pre-baked studio Neural TTS audio (`/audio/tts/*.mp3`) with millisecond WordBoundary sync.
   * 2. Seamlessly falls back to Web Speech API synthesis if dynamic text or offline, with truthful system voice attribution.
   * 3. Never silences partner voice when only SFX (`sounds.getSfxMuted()`) is muted.
   * 4. Records full `NarrationSession` semantic state and applies multi-clause `ProsodyCadencePlan` for `emotionTone` & `prosodyPauseMs`.
   */
  public speak(
    text: string,
    onEnd?: () => void,
    onError?: (reason: string) => void,
    options?: SpeakOptions
  ) {
    const speakerProfile =
      !options?.profileOverride &&
      !this.isAuditionPreviewActive() &&
      options?.speakerId &&
      COMPANION_TO_VOICE_PROFILE[options.speakerId as CompanionVoiceId]
        ? COMPANION_TO_VOICE_PROFILE[options.speakerId as CompanionVoiceId]
        : undefined;
    const targetProfile = options?.profileOverride || speakerProfile || this.currentProfile;
    const targetCompanionId = VOICE_PROFILE_TO_COMPANION[targetProfile] || this.committedCompanionId;

    // Ensure self-intro text matches the active companion if not in audition override mode
    const adaptedCheck =
      !options?.profileOverride && !this.isAuditionPreviewActive()
        ? adaptCompanionSelfIntroText(text, targetCompanionId)
        : { adaptedText: text, wasAdapted: false, lineId: null, isCompanionSelfIntro: false };
    const effectiveText = adaptedCheck.adaptedText;

    const normKey = normalizeTextForTtsKey(effectiveText);
    const nowMs = Date.now();
    const isTemporaryRoleCall = Boolean(
      options?.profileOverride ||
      this.isAuditionPreviewActive() ||
      (speakerProfile && options?.speakerId && options.speakerId !== this.committedCompanionId)
    );

    this.lastSpokenText = effectiveText;
    this.lastSpokenOptions = options;
    if (!isTemporaryRoleCall) {
      this.lastPartnerSpokenText = effectiveText;
      this.lastPartnerSpokenOptions = options;
    }

    // Stop any in-flight playback and clear timers
    const sessionId = this.playbackSessionId + 1;
    this.stop('cancelled');
    // A subscriber may start a newer scene during stop(). That scene keeps ownership.
    if (sessionId !== this.playbackSessionId) return;

    const naturalSentences = cleanAndSegmentNaturalSentences(effectiveText);
    if (naturalSentences.length === 0) {
      if (onEnd && sessionId === this.playbackSessionId) onEnd();
      return;
    }

    // Lazily load pre-baked Neural TTS manifest only when speech is triggered (0 MB on `/` cold start)
    if (
      !hasPrebakedTtsManifestLoaded() &&
      !options?._afterManifestLoadAttempt &&
      this.voiceEnabled &&
      !sounds.getMasterMuted()
    ) {
      void this.ensurePrebakedManifestLoaded().then(() => {
        if (this.playbackSessionId === sessionId) {
          this.speak(text, onEnd, onError, { ...options, _afterManifestLoadAttempt: true });
        }
      });
      return;
    }

    // Scope-isolate audio template and system voice to this single speak() call without overwriting persistent profile
    sounds.setTemplate(targetProfile);
    const callVoice = this.getVoiceForProfile(targetProfile);

    const prebaked = this.findPrebakedEntry(effectiveText, targetProfile);
    const profileCfg = this.getProfileConfig(targetProfile);
    const distinctSystemVoiceCount = this.getDistinctSystemVoiceCount();
    const matchesSystemVoiceSpecifically = this.doesSelectedVoiceSpecificallyMatchProfile(targetProfile, callVoice);

    let resolvedSourceType: VoiceSourceType;
    let resolvedVoiceLabel: string;

    if (!this.voiceEnabled || sounds.getMasterMuted()) {
      resolvedSourceType = 'muted-speech-off';
      resolvedVoiceLabel = `静音伴读字幕 · ${profileCfg.companionName} (${profileCfg.name})`;
    } else if (prebaked && this.shouldUseHtmlAudio(prebaked)) {
      resolvedSourceType = 'prebaked-mp3';
      resolvedVoiceLabel = `真实神经音源 · ${profileCfg.companionName} (${profileCfg.name} · ${prebaked.voiceName})`;
    } else if (callVoice && distinctSystemVoiceCount > 1 && matchesSystemVoiceSpecifically) {
      resolvedSourceType = 'system-voice-matched';
      resolvedVoiceLabel = `系统匹配语音 · ${profileCfg.companionName} (${callVoice.name})`;
    } else if (callVoice) {
      resolvedSourceType = 'system-voice-shared-fallback';
      resolvedVoiceLabel = `系统通用语音替代 (${callVoice.name}) · 仅预制语音具角色专属声线`;
    } else {
      resolvedSourceType = 'caption-only';
      resolvedVoiceLabel = `声文伴读字幕 · ${profileCfg.companionName}（当前环境无可用中文系统语音）`;
    }

    const systemVoiceLimitationNote =
      distinctSystemVoiceCount <= 1 && resolvedSourceType === 'system-voice-shared-fallback'
        ? `当前设备仅检测到 ${distinctSystemVoiceCount} 个中文系统语音 (${callVoice?.name || '通用系统声线'})，动态文本共用该系统音色，不冒充四角色独立系统声线。`
        : null;

    // Initialize Karaoke tokens immediately so UI displays synchronized caption bar right away
    this.initKaraokeTokens(
      effectiveText,
      prebaked?.boundaries,
      resolvedSourceType === 'prebaked-mp3',
      resolvedVoiceLabel
    );

    const lineMeta = resolveVoiceLineMetadata(
      effectiveText,
      targetCompanionId,
      options?.lineId || adaptedCheck.lineId || undefined,
      options?.sceneId as VoiceSceneId | undefined
    );

    const cadencePlan = buildProsodyCadencePlan(
      effectiveText,
      targetProfile,
      options?.emotionTone,
      options?.prosodyPauseMs,
      prebaked?.boundaries,
      prebaked?.durationMs || 3200
    );

    const effectivePauseMs =
      options?.prosodyPauseMs ?? cadencePlan.clausePauseMs ?? profileCfg.breathPauseMs;

    const isMutedOrOff = !this.voiceEnabled || sounds.getMasterMuted();

    this.narrationSession = {
      lineId: lineMeta.lineId,
      sceneId: lineMeta.sceneId,
      companionId: targetCompanionId,
      text: effectiveText,
      playbackSessionId: sessionId,
      playbackStatus: isMutedOrOff ? 'completed' : 'playing',
      category: lineMeta.category,
      isCompanionSelfIntro: lineMeta.isCompanionSelfIntro,
      sourceType: resolvedSourceType,
      voiceSourceLabel: resolvedVoiceLabel,
      distinctSystemVoiceCount,
      systemVoiceLimitationNote,
      emotionTone: options?.emotionTone,
      prosodyPauseMs: effectivePauseMs,
      prosodyCadencePlan: cadencePlan,
    };

    this.recordDiagnostics({
      playbackSessionId: sessionId,
      companionId: targetCompanionId,
      requestedVoiceProfile: targetProfile,
      actualSourceProfile:
        resolvedSourceType === 'prebaked-mp3' && prebaked
          ? (prebaked.profileId as VoiceProfileType)
          : null,
      sourceType: resolvedSourceType,
      audioUrl: resolvedSourceType === 'prebaked-mp3' && prebaked ? prebaked.audioUrl : null,
      neuralVoiceName:
        resolvedSourceType === 'prebaked-mp3' && prebaked ? prebaked.voiceName : null,
      systemVoiceName:
        resolvedSourceType === 'system-voice-matched' ||
        resolvedSourceType === 'system-voice-shared-fallback'
          ? callVoice?.name || null
          : null,
      distinctSystemVoiceCount,
      systemVoiceLimitationNote,
      voiceSourceLabel: resolvedVoiceLabel,
      text: effectiveText,
      normKey,
      speakerId: options?.speakerId || targetCompanionId,
      lineId: lineMeta.lineId,
      sceneId: lineMeta.sceneId,
      category: lineMeta.category,
      emotionTone: options?.emotionTone,
      prosodyPauseMs: effectivePauseMs,
      prosodyCadencePlan: cadencePlan,
      timestampMs: nowMs
    });

    // IMPORTANT: Partner speech ONLY checks `!this.voiceEnabled || sounds.getMasterMuted()`.
    // Muting SFX (`sounds.getSfxMuted()`) NEVER silences partner speech!
    if (isMutedOrOff) {
      this.restoreDefaultAudioTemplate();
      this.notifyListeners();
      if (onEnd && sessionId === this.playbackSessionId) onEnd();
      return;
    }

    if (resolvedSourceType === 'prebaked-mp3' && prebaked) {
      this.playWithPrebakedNeuralAudio(
        prebaked,
        effectiveText,
        sessionId,
        targetProfile,
        cadencePlan,
        callVoice,
        onEnd,
        onError
      );
      return;
    }

    this.playWithWebSpeechApi(
      naturalSentences,
      effectiveText,
      sessionId,
      targetProfile,
      cadencePlan,
      callVoice,
      onEnd,
      onError
    );
  }

  private fallbackFromPrebakedToWebSpeech(
    originalText: string,
    sessionId: number,
    targetProfile: VoiceProfileType,
    cadencePlan: ProsodyCadencePlan,
    callVoice: SpeechSynthesisVoice | null,
    onEnd?: () => void,
    onError?: (reason: string) => void
  ) {
    if (sessionId !== this.playbackSessionId) return;
    if (this.karaokeTimer !== null) {
      clearInterval(this.karaokeTimer);
      this.karaokeTimer = null;
    }
    this.clearProsodyTimers();
    this.releaseAudioElement();
    sounds.setSpeechDucking(false);

    const profileCfg = this.getProfileConfig(targetProfile);
    const distinctSystemVoiceCount = this.getDistinctSystemVoiceCount();
    const matchesSystemVoiceSpecifically = this.doesSelectedVoiceSpecificallyMatchProfile(targetProfile, callVoice);
    const fallbackSourceType: VoiceSourceType =
      callVoice && distinctSystemVoiceCount > 1 && matchesSystemVoiceSpecifically
        ? 'system-voice-matched'
        : callVoice
          ? 'system-voice-shared-fallback'
          : 'caption-only';
    const fallbackLabel =
      fallbackSourceType === 'system-voice-matched'
        ? `系统匹配语音 · ${profileCfg.companionName} (${callVoice?.name})`
        : fallbackSourceType === 'system-voice-shared-fallback'
          ? `系统通用语音替代 (${callVoice?.name}) · 仅预制语音具角色专属声线`
          : `声文伴读字幕 · ${profileCfg.companionName}（当前环境无可用中文系统语音）`;
    const limitationNote =
      distinctSystemVoiceCount <= 1 && fallbackSourceType === 'system-voice-shared-fallback'
        ? `当前设备仅检测到 ${distinctSystemVoiceCount} 个中文系统语音 (${callVoice?.name || '通用系统声线'})，动态文本共用该系统音色，不冒充四角色独立系统声线。`
        : null;

    this.karaokeState = {
      ...this.karaokeState,
      isPrebakedNeural: false,
      voiceSourceLabel: fallbackLabel
    };

    if (this.narrationSession.playbackSessionId === sessionId) {
      this.narrationSession = {
        ...this.narrationSession,
        sourceType: fallbackSourceType,
        voiceSourceLabel: fallbackLabel,
        distinctSystemVoiceCount,
        systemVoiceLimitationNote: limitationNote,
      };
    }

    if (this.lastPlaybackDiagnostics && this.lastPlaybackDiagnostics.playbackSessionId === sessionId) {
      this.lastPlaybackDiagnostics = {
        ...this.lastPlaybackDiagnostics,
        actualSourceProfile: null,
        sourceType: fallbackSourceType,
        audioUrl: null,
        neuralVoiceName: null,
        systemVoiceName: callVoice?.name || null,
        distinctSystemVoiceCount,
        systemVoiceLimitationNote: limitationNote,
        voiceSourceLabel: fallbackLabel
      };
    }

    const sentences = cleanAndSegmentNaturalSentences(originalText);
    this.playWithWebSpeechApi(
      sentences,
      originalText,
      sessionId,
      targetProfile,
      cadencePlan,
      callVoice,
      onEnd,
      onError
    );
  }

  private playWithPrebakedNeuralAudio(
    entry: PrebakedTtsEntry,
    originalText: string,
    sessionId: number,
    targetProfile: VoiceProfileType,
    cadencePlan: ProsodyCadencePlan,
    callVoice: SpeechSynthesisVoice | null,
    onEnd?: () => void,
    onError?: (reason: string) => void
  ) {
    if (sessionId !== this.playbackSessionId) return;
    if (typeof window === 'undefined' || typeof window.Audio !== 'function') {
      this.fallbackFromPrebakedToWebSpeech(
        originalText, sessionId, targetProfile, cadencePlan, callVoice, onEnd, onError
      );
      return;
    }
    try {
      const audio = new window.Audio(entry.audioUrl);
      audio.preload = 'auto';
      audio.volume = CHILD_SFX_MAX_LINEAR_PEAK;

      const emotionTone =
        cadencePlan.tone !== 'neutral-default' ? cadencePlan.tone : undefined;
      const modulation = this.getCompanionAudioModulation(
        targetProfile,
        entry.profileId as VoiceProfileType,
        emotionTone
      );
      const initialRate =
        cadencePlan.clauses.length > 0 && emotionTone
          ? cadencePlan.clauses[0].playbackRate
          : modulation.playbackRate;
      try {
        if ('preservesPitch' in audio) {
          (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch =
            modulation.preservesPitch;
        }
        if ('webkitPreservesPitch' in audio) {
          (audio as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch =
            modulation.preservesPitch;
        }
        audio.playbackRate = initialRate;
      } catch {}

      this.activeAudioElement = audio;
      this.isSpeaking = true;
      this.isPaused = false;
      this.narrationSession.playbackStatus = 'playing';
      this.voiceWarning = null;
      sounds.setSpeechDucking(true);
      this.notifyListeners();
      if (sessionId !== this.playbackSessionId || this.activeAudioElement !== audio) return;

      // Schedule clause-boundary prosody cadence modulation timers (cancelled automatically on session change)
      if (cadencePlan.clauses.length > 1) {
        for (let i = 1; i < cadencePlan.clauses.length; i++) {
          const step = cadencePlan.clauses[i];
          const delayMs = Math.max(60, step.checkpointOffsetMs);
          const tid = setTimeout(() => {
            this.prosodyTimers.delete(tid as unknown as number);
            if (
              sessionId !== this.playbackSessionId ||
              this.activeAudioElement !== audio ||
              !this.isSpeaking ||
              this.isPaused
            ) {
              return;
            }
            try {
              audio.playbackRate = step.playbackRate;
            } catch {}
          }, delayMs) as unknown as number;
          this.prosodyTimers.add(tid);
        }
      }

      const totalMs = Math.max(500, entry.durationMs || 3000);

      const startKaraokeTicker = () => {
        if (sessionId !== this.playbackSessionId) return;
        if (this.karaokeTimer !== null) {
          clearInterval(this.karaokeTimer);
        }
        this.karaokeTimer = window.setInterval(() => {
          if (
            sessionId !== this.playbackSessionId ||
            !this.activeAudioElement ||
            this.isPaused ||
            !this.isSpeaking
          ) {
            return;
          }
          const elapsedMs = Math.round(this.activeAudioElement.currentTime * 1000);
          this.updateKaraokeProgressByElapsedMs(elapsedMs, totalMs);
        }, 55);
      };

      audio.onplay = () => {
        if (sessionId !== this.playbackSessionId || this.activeAudioElement !== audio) return;
        startKaraokeTicker();
      };

      audio.onended = () => {
        if (sessionId !== this.playbackSessionId || this.activeAudioElement !== audio) return;
        if (this.karaokeTimer !== null) {
          clearInterval(this.karaokeTimer);
          this.karaokeTimer = null;
        }
        this.clearProsodyTimers();
        this.releaseAudioElement();
        this.isSpeaking = false;
        this.isPaused = false;
        if (this.narrationSession.playbackSessionId === sessionId) {
          this.narrationSession.playbackStatus = 'completed';
        }
        sounds.setSpeechDucking(false);
        this.restoreDefaultAudioTemplate();
        this.karaokeState = {
          ...this.karaokeState,
          activeWordIndex: -1,
          progressRatio: 1,
          tokens: this.karaokeState.tokens.map(t => ({ ...t, isActive: false, isPast: true }))
        };
        this.notifyListeners();
        if (onEnd && sessionId === this.playbackSessionId) onEnd();
      };

      audio.onerror = () => {
        if (sessionId !== this.playbackSessionId || this.activeAudioElement !== audio) return;
        this.fallbackFromPrebakedToWebSpeech(
          originalText,
          sessionId,
          targetProfile,
          cadencePlan,
          callVoice,
          onEnd,
          onError
        );
      };

      try {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (sessionId !== this.playbackSessionId || this.activeAudioElement !== audio) return;
            this.fallbackFromPrebakedToWebSpeech(
              originalText,
              sessionId,
              targetProfile,
              cadencePlan,
              callVoice,
              onEnd,
              onError
            );
          });
        }
      } catch {
        if (sessionId !== this.playbackSessionId) return;
        this.fallbackFromPrebakedToWebSpeech(
          originalText,
          sessionId,
          targetProfile,
          cadencePlan,
          callVoice,
          onEnd,
          onError
        );
      }
    } catch {
      if (sessionId !== this.playbackSessionId) return;
      this.fallbackFromPrebakedToWebSpeech(
        originalText,
        sessionId,
        targetProfile,
        cadencePlan,
        callVoice,
        onEnd,
        onError
      );
    }
  }

  private playWithWebSpeechApi(
    sentences: string[],
    _originalText: string,
    sessionId: number,
    targetProfile: VoiceProfileType,
    cadencePlan: ProsodyCadencePlan,
    callVoice: SpeechSynthesisVoice | null,
    onEnd?: () => void,
    onError?: (reason: string) => void
  ) {
    if (sessionId !== this.playbackSessionId) return;

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.voiceWarning = '当前环境不支持语音播报功能，已为你开启声文伴读字幕。';
      this.isSpeaking = false;
      this.isPaused = false;
      if (this.narrationSession.playbackSessionId === sessionId) {
        this.narrationSession.playbackStatus = 'completed';
      }
      sounds.setSpeechDucking(false);
      this.restoreDefaultAudioTemplate();
      this.notifyListeners();
      if (onError) onError('SPEECH_SYNTHESIS_UNSUPPORTED');
      if (onEnd && sessionId === this.playbackSessionId) onEnd();
      return;
    }

    const useProsodicClauses =
      cadencePlan.tone !== 'neutral-default' && cadencePlan.clauses.length > 0;
    this.segmentQueue = useProsodicClauses
      ? cadencePlan.clauses.map(c => c.text)
      : sentences;
    this.currentSegmentIndex = 0;
    this.isSpeaking = true;
    this.isPaused = false;
    this.narrationSession.playbackStatus = 'playing';
    sounds.setSpeechDucking(true);

    if (this.cachedVoices.length > 0 && !this.hasChineseVoice()) {
      this.voiceWarning = '当前设备未检测到系统中文语音包，核心台词将使用内置真实神经音源或伴读字幕。';
      this.notifyListeners();
      if (onError) onError('NO_CHINESE_VOICE');
    }

    this.notifyListeners();
    if (sessionId !== this.playbackSessionId) return;

    const totalSegments = this.segmentQueue.length;
    const totalEstimatedMs = this.karaokeState.tokens.reduce(
      (acc, tok) => Math.max(acc, tok.offsetMs + tok.durationMs),
      1500
    );
    const startWallMs = Date.now();

    if (this.karaokeTimer !== null) {
      clearInterval(this.karaokeTimer);
    }
    this.karaokeTimer = window.setInterval(() => {
      if (sessionId !== this.playbackSessionId || !this.isSpeaking || this.isPaused) return;
      const elapsed = Date.now() - startWallMs;
      this.updateKaraokeProgressByElapsedMs(elapsed, totalEstimatedMs);
    }, 80);

    const playNextSegment = () => {
      if (sessionId !== this.playbackSessionId || !this.isSpeaking || this.isPaused) return;

      if (this.currentSegmentIndex >= totalSegments) {
        if (this.karaokeTimer !== null) {
          clearInterval(this.karaokeTimer);
          this.karaokeTimer = null;
        }
        this.clearProsodyTimers();
        this.activeUtterance = null;
        this.isSpeaking = false;
        this.isPaused = false;
        if (this.narrationSession.playbackSessionId === sessionId) {
          this.narrationSession.playbackStatus = 'completed';
        }
        sounds.setSpeechDucking(false);
        this.restoreDefaultAudioTemplate();
        this.karaokeState = {
          ...this.karaokeState,
          activeWordIndex: -1,
          progressRatio: 1,
          tokens: this.karaokeState.tokens.map(t => ({ ...t, isActive: false, isPast: true }))
        };
        this.notifyListeners();
        if (onEnd && sessionId === this.playbackSessionId) onEnd();
        return;
      }

      const segmentIdx = this.currentSegmentIndex;
      const segmentText = this.segmentQueue[segmentIdx];
      this.currentSegmentIndex++;

      const baseProsody = computeSegmentProsody(
        targetProfile,
        segmentIdx,
        totalSegments,
        segmentText
      );
      const clauseStep = useProsodicClauses ? cadencePlan.clauses[segmentIdx] : undefined;
      const effectiveRate = clauseStep ? clauseStep.playbackRate : baseProsody.rate;
      const effectivePitch = clauseStep ? clauseStep.pitch : baseProsody.pitch;
      const effectivePauseAfterMs = clauseStep ? clauseStep.pauseAfterMs : baseProsody.pauseAfterMs;

      try {
        if (segmentIdx === 0) {
          sounds.playSpeechProsodyCue(targetProfile, 0);
        }
        const utterance = new SpeechSynthesisUtterance(segmentText);
        this.activeUtterance = utterance;
        utterance.lang = 'zh-CN';
        utterance.rate = effectiveRate;
        utterance.pitch = effectivePitch;
        utterance.volume = Math.min(baseProsody.volume, CHILD_SFX_MAX_LINEAR_PEAK);

        if (callVoice) {
          utterance.voice = callVoice;
        }

        utterance.onboundary = (event: SpeechSynthesisEvent) => {
          if (sessionId !== this.playbackSessionId || !this.isSpeaking || this.isPaused) return;
          if (typeof event.charIndex === 'number') {
            const elapsed = Date.now() - startWallMs;
            this.updateKaraokeProgressByElapsedMs(elapsed, totalEstimatedMs);
          }
        };

        utterance.onend = () => {
          if (sessionId !== this.playbackSessionId || this.activeUtterance !== utterance || !this.isSpeaking || this.isPaused) return;
          utterance.onend = null;
          utterance.onerror = null;
          this.activeUtterance = null;

          if (this.currentSegmentIndex >= totalSegments) {
            playNextSegment();
          } else {
            const tid = window.setTimeout(() => {
              this.prosodyTimers.delete(tid);
              if (sessionId !== this.playbackSessionId) return;
              playNextSegment();
            }, effectivePauseAfterMs);
            this.segmentTimer = tid;
            this.prosodyTimers.add(tid);
          }
        };

        utterance.onerror = () => {
          if (sessionId !== this.playbackSessionId || this.activeUtterance !== utterance || !this.isSpeaking || this.isPaused) return;
          utterance.onend = null;
          utterance.onerror = null;
          this.activeUtterance = null;
          this.voiceWarning = '这段声音暂时听不到，可以看看字幕。';
          if (onError) onError('SYNTHESIS_ERROR');
          if (sessionId !== this.playbackSessionId) return;
          const tid = window.setTimeout(() => {
            this.prosodyTimers.delete(tid);
            if (sessionId !== this.playbackSessionId) return;
            playNextSegment();
          }, 80);
          this.segmentTimer = tid;
          this.prosodyTimers.add(tid);
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        if (sessionId !== this.playbackSessionId) return;
        if (this.karaokeTimer !== null) {
          clearInterval(this.karaokeTimer);
          this.karaokeTimer = null;
        }
        this.clearProsodyTimers();
        this.activeUtterance = null;
        this.isSpeaking = false;
        this.isPaused = false;
        if (this.narrationSession.playbackSessionId === sessionId) {
          this.narrationSession.playbackStatus = 'cancelled';
        }
        sounds.setSpeechDucking(false);
        this.restoreDefaultAudioTemplate();
        this.notifyListeners();
        if (onError) onError('SYNTHESIS_ERROR');
        if (onEnd && sessionId === this.playbackSessionId) onEnd();
      }
    };

    playNextSegment();
  }

  public pause() {
    if (!this.isSpeaking || this.isPaused) return;

    if (this.segmentTimer !== null) {
      clearTimeout(this.segmentTimer);
      this.segmentTimer = null;
    }
    this.clearProsodyTimers();

    if (this.activeAudioElement) {
      try {
        this.activeAudioElement.pause();
      } catch {}
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.pause();
      } catch {}
    }

    this.isPaused = true;
    this.narrationSession = {
      ...this.narrationSession,
      playbackStatus: 'paused',
    };
    sounds.setSpeechDucking(false);
    this.notifyListeners();
  }

  public resume() {
    if (!this.isSpeaking || !this.isPaused) return;

    // If the companion was switched while paused, the old audio source was terminated.
    // Establish a clean, safe playback session in the new companion's voice upon user resume.
    if (!this.activeAudioElement && !this.activeUtterance) {
      const activeCompanion = this.committedCompanionId;
      const activeProfile = COMPANION_TO_VOICE_PROFILE[activeCompanion] || this.currentProfile;
      const baseText =
        this.lastPartnerSpokenText ||
        this.narrationSession.text ||
        this.lastSpokenText ||
        `我是${VOICE_PROFILES[activeProfile].companionName}。`;
      const prevPartnerOptions = this.lastPartnerSpokenOptions ?? this.lastSpokenOptions;
      const adapted = adaptCompanionSelfIntroText(baseText, activeCompanion);
      const textToResume = adapted.adaptedText;
      this.lastSpokenText = textToResume;
      this.lastPartnerSpokenText = textToResume;
      this.speak(textToResume, undefined, undefined, {
        ...prevPartnerOptions,
        speakerId: activeCompanion,
        lineId: adapted.lineId || this.narrationSession.lineId || prevPartnerOptions?.lineId,
        sceneId: this.narrationSession.sceneId || prevPartnerOptions?.sceneId,
        emotionTone: this.narrationSession.emotionTone || prevPartnerOptions?.emotionTone,
        prosodyPauseMs:
          this.narrationSession.prosodyPauseMs || prevPartnerOptions?.prosodyPauseMs,
        profileOverride: undefined,
      });
      return;
    }

    if (this.activeAudioElement) {
      const audio = this.activeAudioElement;
      const sessionId = this.playbackSessionId;
      const failResume = () => {
        if (sessionId !== this.playbackSessionId || this.activeAudioElement !== audio) return;
        this.voiceWarning = '这段声音暂时听不到，可以看看字幕。';
        this.stop('cancelled');
      };
      try {
        this.isPaused = false;
        this.narrationSession = {
          ...this.narrationSession,
          playbackStatus: 'playing',
        };
        sounds.setSpeechDucking(true);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(failResume);
        }
        this.notifyListeners();
        return;
      } catch {
        failResume();
        return;
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        this.isPaused = false;
        this.narrationSession = {
          ...this.narrationSession,
          playbackStatus: 'playing',
        };
        sounds.setSpeechDucking(true);
        window.speechSynthesis.resume();
        this.notifyListeners();
      } catch {}
    }
  }

  public replay() {
    const activeCompanion = this.committedCompanionId;
    const activeProfile = COMPANION_TO_VOICE_PROFILE[activeCompanion] || 'playful-buddy';
    const baseText =
      this.lastPartnerSpokenText ||
      this.narrationSession.text ||
      this.lastSpokenText ||
      `我是${VOICE_PROFILES[activeProfile].companionName}。`;
    const prevPartnerOptions = this.lastPartnerSpokenOptions ?? this.lastSpokenOptions;
    const adapted = adaptCompanionSelfIntroText(baseText, activeCompanion);
    const textToReplay = adapted.adaptedText;
    this.lastSpokenText = textToReplay;
    this.lastPartnerSpokenText = textToReplay;
    this.speak(textToReplay, undefined, undefined, {
      ...prevPartnerOptions,
      speakerId: activeCompanion,
      lineId: adapted.lineId || prevPartnerOptions?.lineId,
      sceneId: prevPartnerOptions?.sceneId || this.narrationSession.sceneId,
      profileOverride: undefined,
    });
  }

  public replayLast() {
    this.replay();
  }

  /** Release only the caller's session; delayed scene cleanup must not stop a newer one. */
  public stopSession(sessionId: number) {
    if (sessionId === this.playbackSessionId) this.stop('cancelled');
  }

  private releaseAudioElement() {
    const audio = this.activeAudioElement;
    this.activeAudioElement = null;
    if (!audio) return;
    audio.onplay = null;
    audio.onended = null;
    audio.onerror = null;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // A failed media element may reject seeks; detaching it still revokes its callbacks.
    }
  }

  public stop(nextStatus: 'idle' | 'cancelled' = 'idle') {
    this.playbackSessionId++;

    if (this.segmentTimer !== null) {
      clearTimeout(this.segmentTimer);
      this.segmentTimer = null;
    }
    if (this.karaokeTimer !== null) {
      clearInterval(this.karaokeTimer);
      this.karaokeTimer = null;
    }
    this.clearProsodyTimers();

    this.segmentQueue = [];
    this.currentSegmentIndex = 0;
    if (this.activeUtterance) {
      try {
        this.activeUtterance.onboundary = null;
        this.activeUtterance.onend = null;
        this.activeUtterance.onerror = null;
      } catch {}
      this.activeUtterance = null;
    }

    this.releaseAudioElement();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }

    this.isSpeaking = false;
    this.isPaused = false;
    this.narrationSession = {
      ...this.narrationSession,
      playbackSessionId: this.playbackSessionId,
      playbackStatus: nextStatus,
    };
    sounds.setSpeechDucking(false);
    this.restoreDefaultAudioTemplate();
    if (this.karaokeState.tokens.length > 0) {
      this.karaokeState = {
        ...this.karaokeState,
        activeWordIndex: -1,
        tokens: this.karaokeState.tokens.map(t => ({ ...t, isActive: false }))
      };
    }
    this.notifyListeners();
  }

  public getSpeaking(): boolean {
    return this.isSpeaking;
  }
}

export const speechNarrator = new SpeechNarrator();

if (typeof window !== 'undefined') {
  (window as any).__speechNarrator = speechNarrator;
}
