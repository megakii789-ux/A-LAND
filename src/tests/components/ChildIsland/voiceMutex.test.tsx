import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Exercise the control's actual handlers without installing a DOM test dependency.
// Narration and sound are real singletons; only browser APIs and React hooks are replaced.
vi.mock('react', async importOriginal => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useState: <T,>(initial: T | (() => T)) => [
      typeof initial === 'function' ? (initial as () => T)() : initial,
      () => {},
    ],
    useEffect: () => {},
  };
});

class TestUtterance {
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onboundary: ((event: { charIndex: number }) => void) | null = null;
  constructor(public text: string) {}
}

class TestAudio {
  static instances: TestAudio[] = [];
  static nextPlay: (() => Promise<void>) | null = null;
  onplay: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  currentTime = 0;
  playbackRate = 1;
  paused = true;
  play = vi.fn(() => {
    const next = TestAudio.nextPlay;
    TestAudio.nextPlay = null;
    this.paused = false;
    this.onplay?.();
    return next ? next() : Promise.resolve();
  });
  pause = vi.fn(() => { this.paused = true; });
  constructor(public src: string) { TestAudio.instances.push(this); }
}

const fixedText = '你好呀！我是果果。我是小松鼠果果，我喜欢收捡森林里的每一片小树叶和秘密线索！';
const dynamicText = '小河旁有一块圆石头。树上有两片小叶子。';
let narrator: typeof import('../../../utils/speech')['speechNarrator'];
let sounds: typeof import('../../../utils/sound')['sounds'];
let utterances: TestUtterance[];
let cancel: ReturnType<typeof vi.fn<() => void>>;
let synth: { speak: (utterance: TestUtterance) => void; cancel: () => void; getVoices: () => SpeechSynthesisVoice[]; pause: () => void; resume: () => void };

function latestAudio() { return TestAudio.instances[TestAudio.instances.length - 1]; }
function deferredPlay() {
  let reject!: (reason: Error) => void;
  let resolve!: () => void;
  const promise = new Promise<void>((ok, fail) => { resolve = ok; reject = fail; });
  TestAudio.nextPlay = () => promise;
  return { resolve, reject };
}

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  TestAudio.instances = [];
  TestAudio.nextPlay = null;
  utterances = [];
  cancel = vi.fn();
  synth = {
    // A plain browser function exercises the production MP3 path, not the legacy spy bypass.
    speak: utterance => { utterances.push(utterance); },
    cancel,
    getVoices: () => [{ name: 'English', lang: 'en-US', default: true, localService: true, voiceURI: 'english' }],
    pause: () => {},
    resume: () => {},
  };
  vi.stubGlobal('SpeechSynthesisUtterance', TestUtterance);
  vi.stubGlobal('window', {
    Audio: TestAudio,
    speechSynthesis: synth,
    setTimeout, clearTimeout, setInterval, clearInterval,
    addEventListener: () => {}, removeEventListener: () => {},
  });
  ({ speechNarrator: narrator } = await import('../../../utils/speech'));
  ({ sounds } = await import('../../../utils/sound'));
  sounds.setSfxMuted(true);
  sounds.setMasterMuted(false);
  narrator.setVoiceEnabled(true);
});

afterEach(() => {
  narrator.stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('T-006 narration session ownership and synchronous mute', () => {
  it('replaces even the same phrase in the same tick and stops the old MP3 first', () => {
    narrator.speak(fixedText);
    const first = latestAudio();
    const oldId = narrator.getPlaybackSessionId();
    narrator.speak(fixedText);
    expect(latestAudio()).not.toBe(first);
    expect(first.paused).toBe(true);
    expect(first.onended).toBeNull();
    expect(narrator.getPlaybackSessionId()).toBeGreaterThan(oldId);
    expect(TestAudio.instances.filter(audio => !audio.paused)).toHaveLength(1);
  });

  it('switches MP3 → synthesis → MP3 with only one engine active', () => {
    narrator.speak(fixedText);
    const audio = latestAudio();
    narrator.speak(dynamicText);
    expect(audio.paused).toBe(true);
    const utterance = utterances[0];
    const staleEnd = utterance.onend;
    cancel.mockClear();
    narrator.speak(fixedText);
    expect(cancel).toHaveBeenCalledOnce();
    expect(utterance.onend).toBeNull();
    staleEnd?.();
    vi.advanceTimersByTime(500);
    expect(utterances).toHaveLength(1);
    expect(latestAudio().paused).toBe(false);
  });

  it('releases a scene, discards its pending segments, and accepts the next scene immediately', () => {
    narrator.speak(dynamicText, undefined, undefined, { sceneId: 'weather_station' });
    const id = narrator.getPlaybackSessionId();
    utterances[0].onend?.();
    narrator.stopSession(id);
    expect(vi.getTimerCount()).toBe(0);
    narrator.speak('接下来看看云朵。', undefined, undefined, { sceneId: 'calm_corner' });
    narrator.stopSession(id); // A late cleanup from the old modal cannot steal the new session.
    vi.advanceTimersByTime(1000);
    expect(utterances).toHaveLength(2);
    expect(narrator.getNarrationSession().sceneId).toBe('calm_corner');
    expect(narrator.getSpeaking()).toBe(true);
  });

  it.each(['mp3', 'synthesis', 'paused', 'between-segments'])('mutes %s synchronously, before the 50ms deadline, and never resumes queued text', mode => {
    narrator.speak(mode === 'mp3' ? fixedText : dynamicText);
    if (mode === 'paused') narrator.pause();
    if (mode === 'between-segments') utterances[0].onend?.();
    const before = Date.now();
    const audio = latestAudio();
    const staleEnd = utterances[0]?.onend;
    narrator.setVoiceEnabled(false);
    expect(Date.now() - before).toBe(0);
    expect(narrator.getSpeaking()).toBe(false);
    expect(narrator.getIsPaused()).toBe(false);
    expect(sounds.getSpeechDucking()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    if (audio) expect(audio.paused).toBe(true);
    const playedCount = utterances.length + TestAudio.instances.length;
    staleEnd?.();
    narrator.setVoiceEnabled(true);
    narrator.resume();
    vi.advanceTimersByTime(1000);
    expect(utterances.length + TestAudio.instances.length).toBe(playedCount);
    expect(narrator.getSpeaking()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('master mute stops narration but SFX-only mute leaves it running', () => {
    narrator.speak(fixedText);
    const audio = latestAudio();
    sounds.setSfxMuted(true);
    expect(audio.paused).toBe(false);
    sounds.setMasterMuted(true);
    expect(audio.paused).toBe(true);
    expect(narrator.getSpeaking()).toBe(false);
    sounds.setMasterMuted(false);
    expect(TestAudio.instances).toHaveLength(1);
    expect(narrator.getSpeaking()).toBe(false);
  });

  it('does not play muted requests when voice is enabled later', () => {
    narrator.setVoiceEnabled(false);
    narrator.speak(dynamicText);
    narrator.setVoiceEnabled(true);
    vi.advanceTimersByTime(1000);
    expect(utterances).toHaveLength(0);
    expect(TestAudio.instances).toHaveLength(0);
    expect(narrator.getNarrationSession().sourceType).toBe('muted-speech-off');
  });

  it('ignores a pending MP3 rejection and late DOM callbacks after mute', async () => {
    const pending = deferredPlay();
    narrator.speak(fixedText);
    const audio = latestAudio();
    const latePlay = audio.onplay;
    const lateError = audio.onerror;
    const lateEnd = audio.onended;
    narrator.setVoiceEnabled(false);
    pending.reject(new Error('network unavailable'));
    await Promise.resolve();
    latePlay?.(); lateError?.(); lateEnd?.();
    narrator.setVoiceEnabled(true);
    vi.advanceTimersByTime(1000);
    expect(utterances).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(audio.paused).toBe(true);
    expect(narrator.getSpeaking()).toBe(false);
  });

  it('pauses and detaches a failed MP3 before fallback, even with duplicate failure signals', async () => {
    const pending = deferredPlay();
    narrator.speak(fixedText);
    const audio = latestAudio();
    const oldError = audio.onerror;
    const oldEnd = audio.onended;
    oldError?.();
    pending.reject(new Error('download failed'));
    await Promise.resolve();
    oldError?.(); oldEnd?.();
    expect(audio.paused).toBe(true);
    expect(audio.onerror).toBeNull();
    expect(utterances).toHaveLength(1);
    expect(narrator.getSpeaking()).toBe(true);
    expect(narrator.getActiveAudioElement()).toBeNull();
    expect(narrator.getKaraokeState().tokens.length).toBeGreaterThan(0);
  });

  it('handles a synchronous play exception using the same fallback', () => {
    TestAudio.nextPlay = () => { throw new Error('decoder unavailable'); };
    expect(() => narrator.speak(fixedText)).not.toThrow();
    expect(latestAudio().paused).toBe(true);
    expect(utterances).toHaveLength(1);
  });

  it('ends gracefully when both audio and speech APIs are absent', () => {
    vi.stubGlobal('window', { setTimeout, clearTimeout, setInterval, clearInterval });
    const error = vi.fn();
    narrator.speak(fixedText, undefined, error);
    expect(error).toHaveBeenCalledWith('SPEECH_SYNTHESIS_UNSUPPORTED');
    expect(narrator.getSpeaking()).toBe(false);
    expect(narrator.getVoiceWarning()).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('warns about absent Chinese voices, catches synthesis failure, and leaves controls usable', () => {
    synth.speak = () => { throw new Error('voice unavailable'); };
    const error = vi.fn();
    expect(() => narrator.speak(dynamicText, undefined, error)).not.toThrow();
    expect(error).toHaveBeenCalledWith('NO_CHINESE_VOICE');
    expect(error).toHaveBeenCalledWith('SYNTHESIS_ERROR');
    expect(narrator.getVoiceWarning()).toBeTruthy();
    expect(narrator.getSpeaking()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    narrator.speak(fixedText);
    expect(latestAudio().paused).toBe(false);
  });

  it('cleans up rejected resume instead of reporting phantom playback', async () => {
    narrator.speak(fixedText);
    narrator.pause();
    TestAudio.nextPlay = () => Promise.reject(new Error('resume blocked'));
    narrator.resume();
    await Promise.resolve();
    expect(narrator.getSpeaking()).toBe(false);
    expect(latestAudio().paused).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(narrator.getVoiceWarning()).toBeTruthy();
  });

  it('honors a newer speak from a stop subscriber instead of overlapping it', () => {
    narrator.speak(fixedText);
    let started = false;
    const unsubscribe = narrator.subscribe(() => {
      if (!started && !narrator.getSpeaking()) {
        started = true;
        narrator.speak('新的场景来了。');
      }
    });
    narrator.speak('已经过时的场景。');
    unsubscribe();
    expect(utterances.map(u => u.text)).toEqual(['新的场景来了。']);
    expect(narrator.getLastText()).toBe('新的场景来了。');
  });

  it.each(['mp3', 'synthesis'])('does not start %s after a subscriber mutes it', mode => {
    const unsubscribe = narrator.subscribe(() => {
      if (narrator.getSpeaking()) narrator.setVoiceEnabled(false);
    });
    narrator.speak(mode === 'mp3' ? fixedText : dynamicText);
    unsubscribe();
    expect(utterances).toHaveLength(0);
    if (latestAudio()) expect(latestAudio().play).not.toHaveBeenCalled();
    expect(narrator.getSpeaking()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not queue the next segment twice when a browser repeats end/error callbacks', () => {
    narrator.speak(dynamicText);
    const utterance = utterances[0];
    const ended = utterance.onend;
    const errored = utterance.onerror;
    ended?.(); errored?.(); ended?.();
    vi.advanceTimersByTime(1000);
    expect(utterances).toHaveLength(2);
  });

  it('ignores a resolved pending play and stale completion after scene replacement', async () => {
    const pending = deferredPlay();
    const oldComplete = vi.fn();
    narrator.speak(fixedText, oldComplete);
    const audio = latestAudio();
    const latePlay = audio.onplay;
    const lateEnd = audio.onended;
    narrator.speak(dynamicText);
    pending.resolve();
    await Promise.resolve();
    latePlay?.(); lateEnd?.();
    expect(oldComplete).not.toHaveBeenCalled();
    expect(audio.paused).toBe(true);
    expect(narrator.getLastText()).toBe(dynamicText);
    expect(utterances).toHaveLength(1);
  });

  it('handles MP3 rejection followed by synthesis failure without an unhandled rejection', async () => {
    TestAudio.nextPlay = () => Promise.reject(new Error('offline'));
    synth.speak = () => { throw new Error('synthesis unavailable'); };
    const error = vi.fn();
    narrator.speak(fixedText, undefined, error);
    await Promise.resolve();
    expect(error).toHaveBeenCalledWith('SYNTHESIS_ERROR');
    expect(narrator.getSpeaking()).toBe(false);
    expect(latestAudio().paused).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('finishes an MP3 once and releases timers, ducking, and its element', () => {
    const complete = vi.fn();
    narrator.speak(fixedText, complete);
    const ended = latestAudio().onended;
    ended?.(); ended?.();
    expect(complete).toHaveBeenCalledOnce();
    expect(narrator.getSpeaking()).toBe(false);
    expect(narrator.getActiveAudioElement()).toBeNull();
    expect(sounds.getSpeechDucking()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    narrator.speak(dynamicText);
    expect(utterances).toHaveLength(1);
  });

  it('audio-bar voice control mutes the actual singleton and re-enable stays quiet', async () => {
    const { ChildAudioBar } = await import('../../../components/ChildIsland/ChildAudioBar');
    type Props = { children?: React.ReactNode; 'data-testid'?: string; onClick?: () => void; 'aria-pressed'?: boolean; className?: string };
    function findButton(node: React.ReactNode): React.ReactElement<Props> | undefined {
      if (!React.isValidElement<Props>(node)) return;
      if (node.props['data-testid'] === 'audio-bar-voice-toggle') return node;
      for (const child of React.Children.toArray(node.props.children)) {
        const found = findButton(child);
        if (found) return found;
      }
    }
    narrator.speak(fixedText);
    let button = findButton(await ChildAudioBar({}));
    expect(button?.props['aria-pressed']).toBe(true);
    expect(button?.props.className).toContain('min-h-[56px]');
    button?.props.onClick?.();
    expect(latestAudio().paused).toBe(true);
    expect(narrator.getVoiceEnabled()).toBe(false);
    button = findButton(await ChildAudioBar({}));
    expect(button?.props['aria-pressed']).toBe(false);
    button?.props.onClick?.();
    expect(narrator.getVoiceEnabled()).toBe(true);
    expect(TestAudio.instances).toHaveLength(1);
  });
});
