export interface WordBoundaryTiming {
  offsetMs: number;
  durationMs: number;
  text: string;
}

export interface PrebakedTtsEntry {
  id: string;
  normKey: string;
  profileId: string;
  voiceName: string;
  audioUrl: string;
  durationMs: number;
  boundaries: WordBoundaryTiming[];
}

const GLOBAL_MANIFEST_KEY = '__QY_PREBAKED_TTS_BY_PROFILE__';

type GlobalWithTts = typeof globalThis & {
  [GLOBAL_MANIFEST_KEY]?: Record<string, PrebakedTtsEntry>;
};

const VALID_VOICE_PROFILES = new Set([
  'warm-sister',
  'gentle-guide',
  'playful-buddy',
  'starlight-companion',
]);

const EMPTY_MANIFEST: Record<string, PrebakedTtsEntry> = Object.freeze({});

let cachedManifest: Record<string, PrebakedTtsEntry> | null = null;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function isValidWordBoundaryTiming(value: unknown): value is WordBoundaryTiming {
  if (!isPlainObject(value)) {
    return false;
  }
  return (
    typeof value.offsetMs === 'number' &&
    Number.isFinite(value.offsetMs) &&
    value.offsetMs >= 0 &&
    typeof value.durationMs === 'number' &&
    Number.isFinite(value.durationMs) &&
    value.durationMs >= 0 &&
    typeof value.text === 'string' &&
    value.text.length > 0
  );
}

export function isValidPrebakedTtsEntry(
  key: string,
  value: unknown
): value is PrebakedTtsEntry {
  if (key.length === 0 || !isPlainObject(value)) {
    return false;
  }
  if (
    typeof value.profileId !== 'string' ||
    !VALID_VOICE_PROFILES.has(value.profileId) ||
    typeof value.normKey !== 'string' ||
    value.normKey.length === 0
  ) {
    return false;
  }
  const expectedKey = `${value.profileId}:${value.normKey}`;
  if (key !== expectedKey || value.id !== expectedKey) {
    return false;
  }
  if (
    typeof value.voiceName !== 'string' ||
    value.voiceName.length === 0 ||
    typeof value.audioUrl !== 'string' ||
    !value.audioUrl.startsWith('/') ||
    value.audioUrl.length <= 1 ||
    typeof value.durationMs !== 'number' ||
    !Number.isFinite(value.durationMs) ||
    value.durationMs <= 0 ||
    !Array.isArray(value.boundaries)
  ) {
    return false;
  }
  return value.boundaries.every((b) => isValidWordBoundaryTiming(b));
}

export function isValidPrebakedTtsManifest(
  manifest: unknown
): manifest is Record<string, PrebakedTtsEntry> {
  if (!isPlainObject(manifest)) {
    return false;
  }
  const entries = Object.entries(manifest);
  if (entries.length === 0) {
    return false;
  }
  return entries.every(([key, entry]) => isValidPrebakedTtsEntry(key, entry));
}

function cloneAndDeepFreezeManifest(
  manifest: Record<string, PrebakedTtsEntry>
): Record<string, PrebakedTtsEntry> {
  const snapshot: Record<string, PrebakedTtsEntry> = {};
  for (const [key, entry] of Object.entries(manifest)) {
    const frozenBoundaries = Object.freeze(
      entry.boundaries.map((b) =>
        Object.freeze({
          offsetMs: b.offsetMs,
          durationMs: b.durationMs,
          text: b.text,
        })
      )
    ) as unknown as WordBoundaryTiming[];
    snapshot[key] = Object.freeze({
      id: entry.id,
      normKey: entry.normKey,
      profileId: entry.profileId,
      voiceName: entry.voiceName,
      audioUrl: entry.audioUrl,
      durationMs: entry.durationMs,
      boundaries: frozenBoundaries,
    });
  }
  return Object.freeze(snapshot);
}

function resolveTrustedManifest(): Record<string, PrebakedTtsEntry> | null {
  const globalManifest = (globalThis as GlobalWithTts)[GLOBAL_MANIFEST_KEY];
  if (
    cachedManifest !== null &&
    globalManifest === cachedManifest &&
    Object.isFrozen(cachedManifest)
  ) {
    return cachedManifest;
  }
  if (isValidPrebakedTtsManifest(globalManifest)) {
    const snapshot = cloneAndDeepFreezeManifest(globalManifest);
    cachedManifest = snapshot;
    (globalThis as GlobalWithTts)[GLOBAL_MANIFEST_KEY] = snapshot;
    return snapshot;
  }
  cachedManifest = null;
  if (globalManifest !== undefined) {
    delete (globalThis as GlobalWithTts)[GLOBAL_MANIFEST_KEY];
  }
  return null;
}

export function registerPrebakedTtsManifest(
  manifest: Record<string, PrebakedTtsEntry>
): void {
  if (!isValidPrebakedTtsManifest(manifest)) {
    return;
  }
  const snapshot = cloneAndDeepFreezeManifest(manifest);
  cachedManifest = snapshot;
  (globalThis as GlobalWithTts)[GLOBAL_MANIFEST_KEY] = snapshot;
}

export function hasPrebakedTtsManifestLoaded(): boolean {
  return resolveTrustedManifest() !== null;
}

export function getPrebakedTtsManifest(): Record<string, PrebakedTtsEntry> {
  return resolveTrustedManifest() ?? EMPTY_MANIFEST;
}

export function clearPrebakedTtsManifestForTest(): void {
  cachedManifest = null;
  delete (globalThis as GlobalWithTts)[GLOBAL_MANIFEST_KEY];
}
