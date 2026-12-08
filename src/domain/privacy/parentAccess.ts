/**
 * 家长端温和本地数字密码墙（Product ADR-016）。
 * 用于防止 6 岁儿童误入家长教练端或修改家长设置，非云端身份认证或远程授权凭据。
 * 密码仅以加盐哈希形式保存于当前浏览器的 localStorage（绝不存明文），
 * 已解锁状态仅驻留当前页面内存并在切回孩子端时自动上锁。
 */

export const PARENT_PASSCODE_STORAGE_KEY = 'sunny_rain_island_v1_parent_passcode';
export const PASSCODE_MIN_LENGTH = 4;
export const PASSCODE_MAX_LENGTH = 6;

const PBKDF2_ITERATIONS = 100_000;
const FALLBACK_SHA256_ROUNDS = 2_000;

export interface PasscodeRecord {
  readonly version: 1;
  readonly alg: 'pbkdf2-sha256' | 'sha256-iter';
  readonly salt: string;
  readonly hash: string;
  readonly iterations: number;
}

export interface PasscodeActionResult {
  readonly success: boolean;
  readonly error?: string;
}

type ParentAccessListener = () => void;

let parentConfirmed = false;
let verificationEpoch = 0;
const accessListeners = new Set<ParentAccessListener>();

function notifyAccessListeners(): void {
  for (const listener of Array.from(accessListeners)) {
    try {
      listener();
    } catch {
      // Ignore individual subscriber errors
    }
  }
}

export function isValidParentPasscodeFormat(code: string): boolean {
  const cleaned = typeof code === 'string' ? code.trim() : '';
  return /^\d{4,6}$/.test(cleaned);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hexStr: string): Uint8Array<ArrayBuffer> {
  const pairs = hexStr.match(/.{2}/g);
  if (!pairs) return new Uint8Array(new ArrayBuffer(0));
  const out = new Uint8Array(new ArrayBuffer(pairs.length));
  for (let i = 0; i < pairs.length; i += 1) {
    out[i] = parseInt(pairs[i], 16);
  }
  return out;
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    try {
      cryptoObj.getRandomValues(bytes);
      return bytesToHex(bytes);
    } catch {
      // Fall back below if getRandomValues throws in a restricted runtime
    }
  }
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(bytes);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * RFC 6234 SHA-256 pure-JS fallback when WebCrypto SubtleCrypto is unavailable (e.g. non-HTTPS LAN preview).
 */
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(value: number, shift: number): number {
  return (value >>> shift) | (value << (32 - shift));
}

function sha256Bytes(input: Uint8Array): Uint8Array {
  const bitLen = input.length * 8;
  const paddedLen = Math.ceil((input.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(input, 0);
  padded[input.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function iteratedSha256Hex(code: string, saltHex: string, rounds: number): string {
  const initial = new TextEncoder().encode(`qy_parent:${saltHex}:${code}`);
  let digest = sha256Bytes(initial);
  for (let i = 1; i < rounds; i += 1) {
    const next = new Uint8Array(digest.length + initial.length);
    next.set(digest, 0);
    next.set(initial, digest.length);
    digest = sha256Bytes(next);
  }
  return bytesToHex(digest);
}

async function derivePasscodeRecord(
  code: string,
  saltHex?: string,
  preferredAlg?: PasscodeRecord['alg'],
  explicitIterations?: number
): Promise<PasscodeRecord> {
  const salt = saltHex || generateSaltHex();
  const subtle = globalThis.crypto?.subtle;
  const shouldUsePbkdf2 =
    Boolean(subtle) && (preferredAlg === undefined || preferredAlg === 'pbkdf2-sha256');

  if (preferredAlg === 'pbkdf2-sha256' && !subtle) {
    throw new Error('PBKDF2_UNAVAILABLE');
  }

  if (shouldUsePbkdf2 && subtle) {
    const iterations = explicitIterations || PBKDF2_ITERATIONS;
    const keyMaterial = await subtle.importKey(
      'raw',
      new TextEncoder().encode(`qy_parent:${code}`),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derived = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt: hexToBytes(salt),
        iterations,
      },
      keyMaterial,
      256
    );
    return {
      version: 1,
      alg: 'pbkdf2-sha256',
      salt,
      hash: bytesToHex(new Uint8Array(derived)),
      iterations,
    };
  }

  const rounds = explicitIterations || FALLBACK_SHA256_ROUNDS;
  return {
    version: 1,
    alg: 'sha256-iter',
    salt,
    hash: iteratedSha256Hex(code, salt, rounds),
    iterations: rounds,
  };
}

function readPasscodeRecord(): PasscodeRecord | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PARENT_PASSCODE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PasscodeRecord> | null;
    if (
      !parsed ||
      parsed.version !== 1 ||
      (parsed.alg !== 'pbkdf2-sha256' && parsed.alg !== 'sha256-iter') ||
      typeof parsed.salt !== 'string' ||
      !/^[0-9a-f]{16,64}$/i.test(parsed.salt) ||
      typeof parsed.hash !== 'string' ||
      !/^[0-9a-f]{64}$/i.test(parsed.hash) ||
      typeof parsed.iterations !== 'number' ||
      !Number.isFinite(parsed.iterations) ||
      parsed.iterations < 100
    ) {
      return null;
    }
    return parsed as PasscodeRecord;
  } catch {
    return null;
  }
}

function writePasscodeRecord(record: PasscodeRecord): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(PARENT_PASSCODE_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function subscribeParentAccess(listener: ParentAccessListener): () => void {
  accessListeners.add(listener);
  return () => {
    accessListeners.delete(listener);
  };
}

export function cancelPendingPinVerification(): void {
  verificationEpoch += 1;
}

export function hasParentAccess(): boolean {
  return parentConfirmed;
}

export function hasConfiguredParentPasscode(): boolean {
  return readPasscodeRecord() !== null;
}

async function verifyAgainstStoredRecord(
  code: string,
  stored: PasscodeRecord,
  epoch: number
): Promise<PasscodeActionResult> {
  let candidate: PasscodeRecord;
  try {
    candidate = await derivePasscodeRecord(code, stored.salt, stored.alg, stored.iterations);
  } catch (err) {
    if (epoch !== verificationEpoch) {
      return { success: false };
    }
    const isPbkdf2Missing = err instanceof Error && err.message === 'PBKDF2_UNAVAILABLE';
    return {
      success: false,
      error: isPbkdf2Missing
        ? '当前浏览器环境暂不支持校验原有密码，请在安全页面中打开，或点下方重新设置密码。'
        : '密码校验未完成，请再试一次。',
    };
  }
  if (epoch !== verificationEpoch) {
    return { success: false };
  }
  if (!timingSafeEqualHex(candidate.hash, stored.hash)) {
    return {
      success: false,
      error: '密码不太对，请再试一次；如果忘了，可以点下方重新设置。',
    };
  }
  return { success: true };
}

export async function setParentPasscode(code: string): Promise<PasscodeActionResult> {
  const cleaned = typeof code === 'string' ? code.trim() : '';
  if (!isValidParentPasscodeFormat(cleaned)) {
    return {
      success: false,
      error: `请输入 ${PASSCODE_MIN_LENGTH} 到 ${PASSCODE_MAX_LENGTH} 位数字密码。`,
    };
  }
  const epoch = ++verificationEpoch;
  let record: PasscodeRecord;
  try {
    record = await derivePasscodeRecord(cleaned);
  } catch {
    if (epoch !== verificationEpoch) {
      return { success: false };
    }
    return {
      success: false,
      error: '当前浏览器未能生成密码校验信息，请再试一次。',
    };
  }
  if (epoch !== verificationEpoch) {
    return { success: false };
  }
  if (!writePasscodeRecord(record)) {
    return {
      success: false,
      error: '当前浏览器未能保存密码设置，请检查本地存储权限后重试。',
    };
  }
  parentConfirmed = true;
  notifyAccessListeners();
  return { success: true };
}

export async function verifyParentPasscode(code: string): Promise<PasscodeActionResult> {
  const cleaned = typeof code === 'string' ? code.trim() : '';
  const stored = readPasscodeRecord();
  if (!stored) {
    return {
      success: false,
      error: '尚未设置家长密码，请先设置新密码。',
    };
  }
  if (!isValidParentPasscodeFormat(cleaned)) {
    return {
      success: false,
      error: `请输入 ${PASSCODE_MIN_LENGTH} 到 ${PASSCODE_MAX_LENGTH} 位数字密码。`,
    };
  }

  const epoch = verificationEpoch;
  const matched = await verifyAgainstStoredRecord(cleaned, stored, epoch);
  if (!matched.success) {
    return matched;
  }

  parentConfirmed = true;
  notifyAccessListeners();
  return { success: true };
}

export async function changeParentPasscode(
  currentCode: string,
  nextCode: string
): Promise<PasscodeActionResult> {
  const stored = readPasscodeRecord();
  if (!stored) {
    return {
      success: false,
      error: '尚未设置家长密码，请先设置新密码。',
    };
  }
  const cleanedCurrent = typeof currentCode === 'string' ? currentCode.trim() : '';
  if (!isValidParentPasscodeFormat(cleanedCurrent)) {
    return {
      success: false,
      error: `请输入 ${PASSCODE_MIN_LENGTH} 到 ${PASSCODE_MAX_LENGTH} 位数字原密码。`,
    };
  }
  const cleanedNext = typeof nextCode === 'string' ? nextCode.trim() : '';
  if (!isValidParentPasscodeFormat(cleanedNext)) {
    return {
      success: false,
      error: `新密码需要为 ${PASSCODE_MIN_LENGTH} 到 ${PASSCODE_MAX_LENGTH} 位数字。`,
    };
  }

  const epoch = ++verificationEpoch;
  const currentCheck = await verifyAgainstStoredRecord(cleanedCurrent, stored, epoch);
  if (epoch !== verificationEpoch) {
    return { success: false };
  }
  if (!currentCheck.success) {
    return {
      success: false,
      error: currentCheck.error || '原密码不太对，请核对后再试一次。',
    };
  }

  let nextRecord: PasscodeRecord;
  try {
    nextRecord = await derivePasscodeRecord(cleanedNext);
  } catch {
    if (epoch !== verificationEpoch) {
      return { success: false };
    }
    return {
      success: false,
      error: '当前浏览器未能保存新密码，请再试一次。',
    };
  }
  if (epoch !== verificationEpoch) {
    return { success: false };
  }
  if (!writePasscodeRecord(nextRecord)) {
    return {
      success: false,
      error: '当前浏览器未能保存密码设置，请检查本地存储权限后重试。',
    };
  }
  parentConfirmed = true;
  notifyAccessListeners();
  return { success: true };
}

export function resetParentPasscode(): PasscodeActionResult {
  verificationEpoch += 1;
  parentConfirmed = false;
  let cleared = true;
  let error: string | undefined;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(PARENT_PASSCODE_STORAGE_KEY);
      if (localStorage.getItem(PARENT_PASSCODE_STORAGE_KEY) !== null) {
        cleared = false;
        error = '当前浏览器暂未能清除旧密码，请再试一次。';
      }
    }
  } catch {
    cleared = false;
    error = '当前浏览器暂未能清除旧密码，请再试一次。';
  }
  notifyAccessListeners();
  return cleared ? { success: true } : { success: false, error };
}

export function grantParentAccess(): void {
  parentConfirmed = true;
  notifyAccessListeners();
}

export function confirmParentAccess(): void {
  grantParentAccess();
}

export function lockParentAccess(): void {
  verificationEpoch += 1;
  parentConfirmed = false;
  notifyAccessListeners();
}

export function resetParentAccessForTesting(): void {
  resetParentPasscode();
}
