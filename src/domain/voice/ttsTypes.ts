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
  const boundaries = value.boundaries;
  for (let i = 0; i < boundaries.length; i++) {
    if (!isValidWordBoundaryTiming(boundaries[i])) {
      return false;
    }
  }
  return true;
}

export function isValidPrebakedTtsManifest(
  manifest: unknown
): manifest is Record<string, PrebakedTtsEntry> {
  if (!isPlainObject(manifest)) {
    return false;
  }
  let entryCount = 0;
  for (const key in manifest) {
    if (!Object.prototype.hasOwnProperty.call(manifest, key)) {
      continue;
    }
    entryCount++;
    if (!isValidPrebakedTtsEntry(key, manifest[key])) {
      return false;
    }
  }
  return entryCount > 0;
}

function validateAndCloneDeepFreezeManifest(
  manifest: unknown
): Record<string, PrebakedTtsEntry> | null {
  if (!isPlainObject(manifest)) {
    return null;
  }
  const snapshot: Record<string, PrebakedTtsEntry> = {};
  let entryCount = 0;
  for (const key in manifest) {
    if (!Object.prototype.hasOwnProperty.call(manifest, key)) {
      continue;
    }
    entryCount++;
    const rawEntry = manifest[key];
    if (key.length === 0 || !isPlainObject(rawEntry)) {
      return null;
    }
    const profileId = rawEntry.profileId;
    const normKey = rawEntry.normKey;
    if (
      typeof profileId !== 'string' ||
      !VALID_VOICE_PROFILES.has(profileId) ||
      typeof normKey !== 'string' ||
      normKey.length === 0
    ) {
      return null;
    }
    const expectedKey = `${profileId}:${normKey}`;
    if (key !== expectedKey || rawEntry.id !== expectedKey) {
      return null;
    }
    const voiceName = rawEntry.voiceName;
    const audioUrl = rawEntry.audioUrl;
    const durationMs = rawEntry.durationMs;
    const rawBoundaries = rawEntry.boundaries;
    if (
      typeof voiceName !== 'string' ||
      voiceName.length === 0 ||
      typeof audioUrl !== 'string' ||
      !audioUrl.startsWith('/') ||
      audioUrl.length <= 1 ||
      typeof durationMs !== 'number' ||
      !Number.isFinite(durationMs) ||
      durationMs <= 0 ||
      !Array.isArray(rawBoundaries)
    ) {
      return null;
    }
    const boundaryCount = rawBoundaries.length;
    const clonedBoundaries = new Array<WordBoundaryTiming>(boundaryCount);
    for (let i = 0; i < boundaryCount; i++) {
      const b = rawBoundaries[i];
      if (!isValidWordBoundaryTiming(b)) {
        return null;
      }
      clonedBoundaries[i] = Object.freeze({
        offsetMs: b.offsetMs,
        durationMs: b.durationMs,
        text: b.text,
      });
    }
    const frozenBoundaries = Object.freeze(clonedBoundaries) as unknown as WordBoundaryTiming[];
    snapshot[key] = Object.freeze({
      id: rawEntry.id as string,
      normKey,
      profileId,
      voiceName,
      audioUrl,
      durationMs,
      boundaries: frozenBoundaries,
    });
  }
  if (entryCount === 0) {
    return null;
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
  const snapshot = validateAndCloneDeepFreezeManifest(globalManifest);
  if (snapshot) {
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
  const snapshot = validateAndCloneDeepFreezeManifest(manifest);
  if (!snapshot) {
    return;
  }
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
