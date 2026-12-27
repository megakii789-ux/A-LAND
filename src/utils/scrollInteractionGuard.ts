export const SCROLL_LOCK_COOLDOWN_MS = 180;
export const TOUCH_SCROLL_DRIFT_THRESHOLD_PX = 6;

const registeredWindows = new WeakSet<object>();
const lastScrollByWindow = new WeakMap<object, number>();
const lastWheelByWindow = new WeakMap<object, number>();
const scrollResetListeners = new Set<(fromExplicitOrWheel?: boolean) => void>();

let fallbackLastScrollAt = 0;
let fallbackLastWheelAt = 0;

function getLastScrollActivityAt(): number {
  if (typeof window === 'undefined') {
    return fallbackLastScrollAt;
  }
  return lastScrollByWindow.get(window as unknown as object) ?? 0;
}

function setLastScrollActivityAt(timestamp: number): void {
  if (typeof window === 'undefined') {
    fallbackLastScrollAt = timestamp;
    return;
  }
  lastScrollByWindow.set(window as unknown as object, timestamp);
}

function getLastWheelActivityAt(): number {
  if (typeof window === 'undefined') {
    return fallbackLastWheelAt;
  }
  return lastWheelByWindow.get(window as unknown as object) ?? 0;
}

function setLastWheelActivityAt(timestamp: number): void {
  if (typeof window === 'undefined') {
    fallbackLastWheelAt = timestamp;
    return;
  }
  lastWheelByWindow.set(window as unknown as object, timestamp);
}

function notifyScrollResetListeners(fromExplicitOrWheel: boolean): void {
  for (const listener of Array.from(scrollResetListeners)) {
    try {
      listener(fromExplicitOrWheel);
    } catch {
      // Ignore individual subscriber cleanup errors so one listener never blocks others
    }
  }
}

export function markScrollActivity(): void {
  const now = Date.now();
  setLastScrollActivityAt(now);
  setLastWheelActivityAt(now);
  notifyScrollResetListeners(true);
}

export function ensureGlobalScrollListeners(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const winObj = window as unknown as object;
  if (registeredWindows.has(winObj)) {
    return;
  }
  if (typeof window.addEventListener !== 'function') {
    return;
  }

  registeredWindows.add(winObj);

  const handleWheel = () => {
    markScrollActivity();
  };

  const handleScroll = () => {
    setLastScrollActivityAt(Date.now());
    notifyScrollResetListeners(false);
  };

  window.addEventListener('scroll', handleScroll, {
    capture: true,
    passive: true,
  });
  window.addEventListener('wheel', handleWheel, {
    passive: true,
  });
}

export function isScrollActivityLocked(
  cooldownMs: number = SCROLL_LOCK_COOLDOWN_MS
): boolean {
  const lastAt = getLastScrollActivityAt();
  if (lastAt <= 0) {
    return false;
  }
  const safeCooldown = Number.isFinite(cooldownMs) && cooldownMs >= 0 ? cooldownMs : SCROLL_LOCK_COOLDOWN_MS;
  const elapsed = Date.now() - lastAt;
  return elapsed >= 0 && elapsed < safeCooldown;
}

export function isWheelActivityLocked(
  cooldownMs: number = SCROLL_LOCK_COOLDOWN_MS
): boolean {
  const lastAt = getLastWheelActivityAt();
  if (lastAt <= 0) {
    return false;
  }
  const safeCooldown = Number.isFinite(cooldownMs) && cooldownMs >= 0 ? cooldownMs : SCROLL_LOCK_COOLDOWN_MS;
  const elapsed = Date.now() - lastAt;
  return elapsed >= 0 && elapsed < safeCooldown;
}

export function subscribeScrollReset(
  listener: (fromExplicitOrWheel?: boolean) => void
): () => void {
  ensureGlobalScrollListeners();
  scrollResetListeners.add(listener);
  return () => {
    scrollResetListeners.delete(listener);
  };
}

export function isTouchPointerEvent(
  e: { pointerType?: string } | null | undefined
): boolean {
  return Boolean(e && e.pointerType === 'touch');
}

export function hasTouchExceededTapThreshold(
  origin: { x: number; y: number } | null,
  clientX: number,
  clientY: number,
  thresholdPx: number = TOUCH_SCROLL_DRIFT_THRESHOLD_PX
): boolean {
  if (!origin) {
    return false;
  }
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) {
    return false;
  }
  const dx = clientX - origin.x;
  const dy = clientY - origin.y;
  const safeThreshold =
    Number.isFinite(thresholdPx) && thresholdPx >= 0
      ? thresholdPx
      : TOUCH_SCROLL_DRIFT_THRESHOLD_PX;
  return dx * dx + dy * dy > safeThreshold * safeThreshold;
}
