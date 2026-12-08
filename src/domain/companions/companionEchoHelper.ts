import { INITIAL_LEAF_SCENARIOS } from '../../data/mockData';
import type { MedalRecord } from '../../types';

export interface LandmarkCompanionEcho {
  placeId: 'detective' | 'courage' | 'breaker';
  childChoiceSummary: string;
  companionReactionText: string;
  eventStage: 'ARRANGED_OR_STARTED' | 'COMPLETED_OBSERVED';
  updatedAt: string;
}

const ECHO_EVENT = 'qy:companion-echo-updated';
const WIPE_EVENT = 'qy:caregiver-storage-wiped';
const CONSENT_KEY = 'sunny_rain_island_v1_consent';
const PACT_KEY = 'sunny_rain_island_v1_offscreen_pacts';
let latestEcho: LandmarkCompanionEcho | null = null;
const echoListeners = new Set<(echo: LandmarkCompanionEcho | null) => void>();

function publishEcho(): void {
  for (const listener of echoListeners) listener(getLatestLandmarkCompanionEcho());
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(ECHO_EVENT, { detail: getLatestLandmarkCompanionEcho() }));
  }
}

export function recordLandmarkCompanionEcho(
  echo: Omit<LandmarkCompanionEcho, 'updatedAt'>
): LandmarkCompanionEcho {
  // Never persist the child's scene activity or any free-form private text.
  latestEcho = { ...echo, updatedAt: new Date().toISOString() };
  publishEcho();
  return { ...latestEcho };
}

export function getLatestLandmarkCompanionEcho(): LandmarkCompanionEcho | null {
  return latestEcho ? { ...latestEcho } : null;
}

export function subscribeLandmarkCompanionEcho(
  cb: (echo: LandmarkCompanionEcho | null) => void
): () => void {
  echoListeners.add(cb);
  return () => { echoListeners.delete(cb); };
}

export function resetLandmarkCompanionEcho(): void {
  latestEcho = null;
  publishEcho();
}

export interface OffscreenPactItem {
  id: string;
  sourceType: 'leaf' | 'medal';
  title: string;
  actionText: string;
  companionTip: string;
  icon: string;
}

export function buildOffscreenPactItems(
  completedLeaves: string[], medals: MedalRecord[]
): OffscreenPactItem[] {
  const completed = new Set(completedLeaves);
  const items = new Map<string, OffscreenPactItem>();
  for (const leaf of INITIAL_LEAF_SCENARIOS) {
    if (!completed.has(leaf.id) || !leaf.offscreenTask?.action?.trim()) continue;
    const id = `leaf-${leaf.id}`;
    items.set(id, {
      id, sourceType: 'leaf', title: leaf.title, actionText: leaf.offscreenTask.action,
      companionTip: leaf.offscreenTask.tipForAdult, icon: '🍃',
    });
  }
  for (const medal of medals) {
    if (!medal.unlocked || !medal.offscreenAction?.trim()) continue;
    const id = `medal-${medal.id}`;
    items.set(id, {
      id, sourceType: 'medal', title: medal.title, actionText: medal.offscreenAction,
      companionTip: medal.meaning, icon: medal.emoji,
    });
  }
  return [...items.values()];
}

// Keep demo/unauthorized activity separate from the durable authorized notebook.
let sessionStamps: string[] = [];
let durableStamps: string[] = [];
let durableHydrated = false;

function authorizedStorage(canPersist: boolean): Storage | null {
  if (!canPersist || typeof window === 'undefined') return null;
  try {
    const storage = window.localStorage;
    return storage.getItem(CONSENT_KEY) !== 'no' ? storage : null;
  } catch {
    return null;
  }
}

function hydrateDurableStamps(storage: Storage): void {
  if (durableHydrated) return;
  try {
    const parsed: unknown = JSON.parse(storage.getItem(PACT_KEY) ?? '[]');
    durableStamps = Array.isArray(parsed)
      ? [...new Set(parsed.filter((id): id is string => typeof id === 'string' && id.length > 0))]
      : [];
  } catch {
    durableStamps = [];
  }
  durableHydrated = true;
}

export function loadStampedPactIds(canPersist = true): string[] {
  const storage = authorizedStorage(canPersist);
  if (!storage) return [...sessionStamps];
  hydrateDurableStamps(storage);
  return [...durableStamps];
}

export function toggleStampedPactId(id: string, canPersist: boolean): string[] {
  const storage = authorizedStorage(canPersist);
  if (storage) hydrateDurableStamps(storage);
  const current = storage ? durableStamps : sessionStamps;
  const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
  if (storage) {
    durableStamps = next;
    try { storage.setItem(PACT_KEY, JSON.stringify(next)); } catch { /* Keep the current session usable. */ }
  } else {
    sessionStamps = next;
  }
  return [...next];
}

export function resetStampedPactIds(): void {
  sessionStamps = [];
  durableStamps = [];
  durableHydrated = false;
  if (typeof window !== 'undefined') {
    try { if (typeof window.localStorage?.removeItem === 'function') window.localStorage.removeItem(PACT_KEY); } catch { /* Storage may be blocked. */ }
  }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener(WIPE_EVENT, () => {
    resetStampedPactIds();
    resetLandmarkCompanionEcho();
  });
}
