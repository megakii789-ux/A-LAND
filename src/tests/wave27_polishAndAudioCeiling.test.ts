import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CHILD_SFX_MAX_LINEAR_PEAK, CHILD_SFX_NEG_6DB_LINEAR } from '../utils/sound';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import type { AnimalCompanionId } from '../domain/personalization';

class MockAudioElement {
  static instances: MockAudioElement[] = [];
  onplay: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  preload = 'none';
  currentTime = 0;
  playbackRate = 1;
  preservesPitch = true;
  paused = true;
  // Mirror real browser HTMLAudioElement default volume = 1.0
  volume = 1.0;

  play = vi.fn(() => {
    this.paused = false;
    this.onplay?.();
    return Promise.resolve();
  });

  pause = vi.fn(() => {
    this.paused = true;
  });

  constructor(public src: string) {
    MockAudioElement.instances.push(this);
  }
}

class MockSpeechSynthesisUtterance {
  lang = '';
  rate = 1;
  pitch = 1;
  // Mirror real browser SpeechSynthesisUtterance default volume = 1.0
  volume = 1.0;
  voice: SpeechSynthesisVoice | null = null;
  onboundary: ((event: { charIndex: number }) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(public text: string) {}
}

function collectTsFiles(dirRel: string): string[] {
  const absDir = path.resolve(process.cwd(), dirRel);
  if (!fs.existsSync(absDir)) return [];
  const results: string[] = [];
  const stack = [absDir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

describe('Wave 27 Polish, -6dBFS TTS Ceiling & Child Redline Regression Suite', () => {
  describe('1. -6dBFS Ear-Safe Audio Ceiling across Prebaked Neural MP3 & WebSpeech Fallback', () => {
    let spokenUtterances: MockSpeechSynthesisUtterance[];
    let speechNarrator: typeof import('../utils/speech')['speechNarrator'];
    let computeSegmentProsody: typeof import('../utils/speech')['computeSegmentProsody'];
    let sounds: typeof import('../utils/sound')['sounds'];
    let registerPrebakedTtsManifest: typeof import('../domain/voice/ttsTypes')['registerPrebakedTtsManifest'];
    let PREBAKED_TTS_BY_PROFILE_KEY: typeof import('../data/ttsManifest')['PREBAKED_TTS_BY_PROFILE_KEY'];

    beforeEach(async () => {
      vi.resetModules();
      vi.useFakeTimers();
      MockAudioElement.instances = [];
      spokenUtterances = [];

      const synthMock = {
        // Plain function (not vi.fn) so shouldUseHtmlAudio exercises the production MP3 path
        speak: (u: MockSpeechSynthesisUtterance) => {
          spokenUtterances.push(u);
        },
        cancel: vi.fn(),
        getVoices: () => [
          {
            name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)',
            lang: 'zh-CN',
            default: true,
            localService: false,
            voiceURI: 'xiaoxiao',
          } as SpeechSynthesisVoice,
        ],
        pause: vi.fn(),
        resume: vi.fn(),
      };

      vi.stubGlobal('Audio', MockAudioElement);
      vi.stubGlobal('SpeechSynthesisUtterance', MockSpeechSynthesisUtterance);
      vi.stubGlobal('window', {
        Audio: MockAudioElement,
        speechSynthesis: synthMock,
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
        addEventListener: () => {},
        removeEventListener: () => {},
      });

      ({ speechNarrator, computeSegmentProsody } = await import('../utils/speech'));
      ({ sounds } = await import('../utils/sound'));
      ({ registerPrebakedTtsManifest } = await import('../domain/voice/ttsTypes'));
      ({ PREBAKED_TTS_BY_PROFILE_KEY } = await import('../data/ttsManifest'));

      registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
      sounds.setSfxMuted(true);
      sounds.setMasterMuted(false);
      speechNarrator.setVoiceEnabled(true);
    });

    afterEach(() => {
      speechNarrator.stop();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    });

    it('caps HTMLAudioElement.volume <= CHILD_SFX_MAX_LINEAR_PEAK (0.495, <= -6 dBFS) across all 4 companions in playWithPrebakedNeuralAudio', () => {
      expect(CHILD_SFX_MAX_LINEAR_PEAK).toBeLessThan(CHILD_SFX_NEG_6DB_LINEAR);
      expect(CHILD_SFX_MAX_LINEAR_PEAK).toBeCloseTo(0.495, 5);

      const companionIntros: Array<{ companionId: AnimalCompanionId; line: string }> = [
        { companionId: 'guoguo_squirrel', line: '我是果果。' },
        { companionId: 'beibei_otter', line: '我是贝贝。' },
        { companionId: 'tiantian_raccoon', line: '我是天天。' },
        { companionId: 'qiqi_deer', line: '我是奇奇。' },
      ];

      for (const { companionId, line } of companionIntros) {
        const beforeCount = MockAudioElement.instances.length;
        speechNarrator.speak(line, undefined, undefined, { speakerId: companionId });
        expect(
          MockAudioElement.instances.length,
          `${companionId} must trigger prebaked HTMLAudioElement`
        ).toBe(beforeCount + 1);

        const audio = MockAudioElement.instances[MockAudioElement.instances.length - 1];
        expect(audio.src).toContain('/audio/tts/');
        expect(audio.volume).toBeGreaterThan(0);
        expect(audio.volume).toBeLessThanOrEqual(CHILD_SFX_MAX_LINEAR_PEAK);
        expect(20 * Math.log10(audio.volume)).toBeLessThanOrEqual(-6);
      }
    });

    it('caps SpeechSynthesisUtterance.volume <= CHILD_SFX_MAX_LINEAR_PEAK (0.495) in playWithWebSpeechApi while preserving computeSegmentProsody contract', () => {
      const profiles = [
        { companionId: 'guoguo_squirrel' as const, profile: 'playful-buddy' as const },
        { companionId: 'beibei_otter' as const, profile: 'warm-sister' as const },
        { companionId: 'tiantian_raccoon' as const, profile: 'gentle-guide' as const },
        { companionId: 'qiqi_deer' as const, profile: 'starlight-companion' as const },
      ];

      // Preserve existing computeSegmentProsody contract (>= 0.88)
      for (const { profile } of profiles) {
        const prosody = computeSegmentProsody(profile, 1, 3, '今天天气真好呀');
        expect(prosody.volume).toBeGreaterThanOrEqual(0.88);
      }

      // Dynamic non-prebaked sentence hits playWithWebSpeechApi and caps utterance.volume <= 0.495
      for (const { companionId } of profiles) {
        const beforeCount = spokenUtterances.length;
        speechNarrator.speak(
          `动态调试句子用于验证${companionId}护耳音量上限`,
          undefined,
          undefined,
          { speakerId: companionId }
        );
        expect(
          spokenUtterances.length,
          `${companionId} dynamic text must trigger WebSpeech utterance`
        ).toBe(beforeCount + 1);

        const utterance = spokenUtterances[spokenUtterances.length - 1];
        expect(utterance.volume).toBeGreaterThan(0);
        expect(utterance.volume).toBeLessThanOrEqual(CHILD_SFX_MAX_LINEAR_PEAK);
        expect(20 * Math.log10(utterance.volume)).toBeLessThanOrEqual(-6);
      }
    });
  });

  describe('2. React 3-Hook Whitelist, Zero Sub-12px Font Redlines & 19-Item ContentAuditRegistry', () => {
    it('V2_3LayerStageAdapter.tsx and all child components obey the React 3-Hook whitelist and zero sub-12px classes', () => {
      const disallowedHooksRe =
        /\buse(Callback|Memo|Id|LayoutEffect|Reducer|SyncExternalStore|Transition|DeferredValue)\b/;
      const tinyTextRe = /text-\[(?:8|9|10|11)px\]/;

      const adapterPath = path.resolve(
        process.cwd(),
        'src/visual-v2/adapters/V2_3LayerStageAdapter.tsx'
      );
      const adapterSrc = fs.readFileSync(adapterPath, 'utf8');
      expect(adapterSrc, 'V2_3LayerStageAdapter.tsx disallowed hook').not.toMatch(disallowedHooksRe);
      expect(adapterSrc, 'V2_3LayerStageAdapter.tsx sub-12px text class').not.toMatch(tinyTextRe);

      const childDirs = [
        'src/components/ChildIsland',
        'src/components/InteractiveGames',
        'src/components/common',
        'src/design-system',
        'src/visual-v2',
      ];
      for (const dirRel of childDirs) {
        for (const filePath of collectTsFiles(dirRel)) {
          const rel = path.relative(process.cwd(), filePath);
          const src = fs.readFileSync(filePath, 'utf8');
          expect(src, `${rel} disallowed hook`).not.toMatch(disallowedHooksRe);
          expect(src, `${rel} sub-12px text class`).not.toMatch(tinyTextRe);
        }
      }
    });

    it('ContentAuditRegistry preserves 19/19 default PASSED items', () => {
      ContentAuditRegistry.resetToDefault();
      const records = ContentAuditRegistry.getAllRecords();
      expect(records).toHaveLength(19);
      for (const record of records) {
        expect(record.auditStatus).toBe('PASSED');
        expect(record.isRevoked).not.toBe(true);
        expect(ContentAuditRegistry.canRenderContent(record.contentId)).toBe(true);
      }
    });
  });

  describe('3. Repair Iteration 1 Permanent Regression Contracts', () => {
    const readRel = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

    it('WeatherStationModal body hotspots (chest, tummy, hands) include transparent hit-area shapes', () => {
      const src = readRel('src/components/ChildIsland/WeatherStationModal.tsx');
      for (const id of ['chest', 'tummy', 'hands'] as const) {
        const idx = src.indexOf(`data-testid="weather-body-hotspot-${id}"`);
        expect(idx, `missing weather-body-hotspot-${id}`).toBeGreaterThan(-1);
        const snippet = src.slice(idx, idx + 700);
        expect(snippet, `weather-body-hotspot-${id} must include fill="transparent"`).toContain(
          'fill="transparent"'
        );
      }
    });

    it('TwoHomesBridgeModal shore house <g role="button"> hotspots include transparent hit <rect fill="transparent"> areas', () => {
      const src = readRel('src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx');
      for (const label of ['点亮左岸温暖小屋的星灯', '点亮右岸海湾小屋的星灯'] as const) {
        const idx = src.indexOf(label);
        expect(idx, `missing shore house button ${label}`).toBeGreaterThan(-1);
        const endIdx = src.indexOf('</g>', idx);
        const snippet = src.slice(idx, endIdx > idx ? endIdx : idx + 1200);
        expect(snippet, `${label} must include <rect ... fill="transparent"`).toMatch(
          /<rect\b[^>]*fill="transparent"/
        );
      }
    });

    it('CompanionBanner uses min-[560px]:flex-row for single-row 568x320 landscape layout', () => {
      const src = readRel('src/components/ChildIsland/CompanionBanner.tsx');
      expect(src).toContain('min-[560px]:flex-row');
    });

    it('IslandMapV2 keeps v2-stage-companion-display-only mounted in DOM when isLandscapeCompact is true', () => {
      const src = readRel('src/visual-v2/IslandMapV2.tsx');
      const idx = src.indexOf('data-testid="v2-stage-companion-display-only"');
      expect(idx).toBeGreaterThan(-1);
      const snippet = src.slice(Math.max(0, idx - 120), idx + 320);
      expect(snippet).toContain('isLandscapeCompact');
      expect(snippet).toContain("'hidden'");
      expect(snippet).not.toContain(') : null}');
    });

    it('MedalUnlockedToast has qy-medal-toast-wrap and src/index.css compacts it & makes header[role="banner"] non-sticky under max-height: 520px', () => {
      const toastSrc = readRel('src/components/ChildIsland/Medals/MedalUnlockedToast.tsx');
      expect(toastSrc).toContain('qy-medal-toast-wrap');

      const indexCss = readRel('src/index.css');
      const mediaIdx = indexCss.indexOf('@media (max-height: 520px)');
      expect(mediaIdx).toBeGreaterThan(-1);
      const mediaBlock = indexCss.slice(mediaIdx);
      expect(mediaBlock).toContain('header[role="banner"]');
      expect(mediaBlock).toMatch(/header\[role="banner"\][^}]*position:\s*relative\s*!important/);
      expect(mediaBlock).toContain('.qy-medal-toast-wrap');
    });
  });
});
