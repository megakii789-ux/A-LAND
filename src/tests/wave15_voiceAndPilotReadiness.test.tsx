import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PREBAKED_TTS_BY_PROFILE_KEY } from '../data/ttsManifest';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { ANIMAL_COMPANIONS } from '../domain/personalization/constants';
import type { AnimalCompanionId } from '../domain/personalization/types';
import { WIND_DOWN_SPEECH_LINE } from '../domain/caregiver/gentleWindDown';
import {
  clearPrebakedTtsManifestForTest,
  getPrebakedTtsManifest,
  registerPrebakedTtsManifest,
} from '../domain/voice/ttsTypes';
import {
  VOICE_CALL_SITE_CATALOG,
  VOICE_LINE_REGISTRY,
  auditGlobalFourCompanionCoverage,
  normalizeVoiceLookupKey,
} from '../domain/voice/voiceLineRegistry';
import { sounds } from '../utils/sound';
import { speechNarrator } from '../utils/speech';

const PROFILE_BY_COMPANION: Record<AnimalCompanionId, string> = {
  guoguo_squirrel: 'playful-buddy',
  beibei_otter: 'warm-sister',
  tiantian_raccoon: 'gentle-guide',
  qiqi_deer: 'starlight-companion',
};

describe('Wave 15 Four-Companion Neural TTS Coverage & Pilot Readiness Gate', () => {
  beforeEach(() => {
    registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
  });

  afterEach(() => {
    clearPrebakedTtsManifestForTest();
    registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
  });

  it('registers all 34 wave15 lines (>= 1,080 total) with 100% four-companion manifest coverage', () => {
    const wave15Entries = VOICE_LINE_REGISTRY.filter((e) => e.lineId.startsWith('wave15.'));
    expect(wave15Entries).toHaveLength(34);

    const callSiteIds = VOICE_CALL_SITE_CATALOG.map((s) => s.sourceId);
    expect(callSiteIds).toContain('Wave15.windDownLantern');
    expect(callSiteIds).toContain('Wave15.medalsRealCompanionAndPacts');
    expect(callSiteIds).toContain('Wave15.companionLandmarkEchoGreetings');

    const audit = auditGlobalFourCompanionCoverage();
    expect(audit.totalRegisteredLines).toBeGreaterThanOrEqual(1080);
    expect(audit.fullyCoveredLines).toBe(audit.totalRegisteredLines);
    expect(audit.missingEntries).toEqual([]);

    // Confirm Gentle Wind-Down Lantern spoken line is specifically present for all 4 companions
    const windDownKey = normalizeVoiceLookupKey(WIND_DOWN_SPEECH_LINE);
    const manifest = getPrebakedTtsManifest();
    for (const profileId of Object.values(PROFILE_BY_COMPANION)) {
      const hit = manifest[`${profileId}:${windDownKey}`];
      expect(hit, `Missing ${profileId} for WIND_DOWN_SPEECH_LINE`).toBeDefined();
      expect(hit.durationMs).toBeGreaterThan(500);
      expect(hit.boundaries.length).toBeGreaterThan(0);
    }
  });

  it('ships 4 distinct non-empty MP3 files on disk with 4 distinct SHA-256 hashes per wave15 line', () => {
    const manifest = getPrebakedTtsManifest();
    const wave15Entries = VOICE_LINE_REGISTRY.filter((e) => e.lineId.startsWith('wave15.'));
    expect(wave15Entries).toHaveLength(34);

    for (const entry of wave15Entries) {
      const fileHashes = new Set<string>();
      for (const comp of Object.values(ANIMAL_COMPANIONS)) {
        const profileId = PROFILE_BY_COMPANION[comp.id];
        const spokenText = entry.sharedText ?? entry.companionTexts?.[comp.id] ?? '';
        expect(spokenText.length, `Empty text for ${entry.lineId}/${comp.id}`).toBeGreaterThan(0);
        const normKey = normalizeVoiceLookupKey(spokenText);
        const hit = manifest[`${profileId}:${normKey}`];
        expect(hit, `Missing manifest entry ${entry.lineId} (${profileId})`).toBeDefined();
        expect(hit.boundaries.length).toBeGreaterThan(0);
        expect(hit.durationMs).toBeGreaterThan(500);

        const mp3Path = path.resolve(process.cwd(), 'public', hit.audioUrl.replace(/^\//, ''));
        expect(fs.existsSync(mp3Path), `Missing MP3 file ${mp3Path}`).toBe(true);
        const buf = fs.readFileSync(mp3Path);
        expect(buf.byteLength).toBeGreaterThan(1000);
        fileHashes.add(crypto.createHash('sha256').update(buf).digest('hex'));
      }
      expect(fileHashes.size, `Non-distinct companion MP3 hashes for ${entry.lineId}`).toBe(4);
    }
  });

  it('keeps ContentAuditRegistry 16/16 PASSED by default and T-049..051 clean', () => {
    const items = ContentAuditRegistry.getAllRecords();
    expect(items).toHaveLength(16);
    expect(items.filter((i) => i.auditStatus === 'PASSED' && !i.isRevoked)).toHaveLength(16);
    expect(items.filter((i) => ContentAuditRegistry.canRenderContent(i.contentId))).toHaveLength(16);

    const medalsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ChildIsland/Medals/MedalsModal.tsx'),
      'utf8'
    );
    expect(medalsSrc).not.toMatch(/伴伴|甜甜|小水獭/);
  });

  it('resolves all 34 wave15 lines × 4 companions (136 runtime speak calls) to prebaked-mp3 with zero WebSpeech fallback', () => {
    const manifest = getPrebakedTtsManifest();
    const wave15Entries = VOICE_LINE_REGISTRY.filter((e) => e.lineId.startsWith('wave15.'));
    expect(wave15Entries).toHaveLength(34);

    const createdAudioUrls: string[] = [];
    let synthSpeakCalls = 0;
    const g = globalThis as Record<string, unknown>;
    const hadWindow = Object.prototype.hasOwnProperty.call(g, 'window');
    const prevWindow = g.window;

    class MockHtmlAudio {
      public src: string;
      public preload = 'auto';
      public playbackRate = 1;
      public preservesPitch = true;
      public webkitPreservesPitch = true;
      public currentTime = 0;
      public onplay: (() => void) | null = null;
      public onended: (() => void) | null = null;
      public onerror: ((ev?: unknown) => void) | null = null;
      constructor(url: string) {
        this.src = url;
        createdAudioUrls.push(url);
      }
      load() {}
      play() {
        return Promise.resolve();
      }
      pause() {}
      removeAttribute() {}
    }

    g.window = {
      Audio: MockHtmlAudio,
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      speechSynthesis: {
        speak: () => {
          synthSpeakCalls += 1;
        },
        cancel: () => {},
        getVoices: () => [],
      },
    };

    const prevMuted = sounds.getMasterMuted();
    try {
      sounds.setMasterMuted(false);
      speechNarrator.setVoiceEnabled(true);
      let runtimeHits = 0;

      for (const entry of wave15Entries) {
        for (const comp of Object.values(ANIMAL_COMPANIONS)) {
          const profileId = PROFILE_BY_COMPANION[comp.id];
          const spokenText = entry.sharedText ?? entry.companionTexts?.[comp.id] ?? '';
          const hit = manifest[`${profileId}:${normalizeVoiceLookupKey(spokenText)}`];
          expect(hit).toBeDefined();

          speechNarrator.stop();
          speechNarrator.syncWithCompanion(comp.id);
          speechNarrator.speak(spokenText, undefined, undefined, { speakerId: comp.id });

          const diag = speechNarrator.getLastPlaybackDiagnostics();
          expect(diag).not.toBeNull();
          expect(diag?.sourceType).toBe('prebaked-mp3');
          expect(diag?.companionId).toBe(comp.id);
          expect(diag?.requestedVoiceProfile).toBe(profileId);
          expect(diag?.actualSourceProfile).toBe(profileId);
          expect(diag?.audioUrl).toBe(hit.audioUrl);
          runtimeHits += 1;
        }
      }

      expect(runtimeHits).toBe(136);
      expect(createdAudioUrls).toHaveLength(136);
      expect(synthSpeakCalls).toBe(0);
    } finally {
      speechNarrator.stop();
      sounds.setMasterMuted(prevMuted);
      if (hadWindow) {
        g.window = prevWindow;
      } else {
        delete g.window;
      }
    }
  });
});
