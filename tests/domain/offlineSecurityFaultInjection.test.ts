import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createContext, runInContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CareResponsibility,
  CoPresenceStatus,
  CommunicationStatus,
  HugRequestType,
  OfflineHugController,
  mapHugStateToChildPresentation,
  type HugDomainState,
} from '../../src/domain/hug';
import {
  CONTENT_AUDIT_STORAGE_KEY,
  ContentAuditRegistryClass,
  type ContentAuditRecord,
} from '../../src/domain/cognitive/ContentAuditRegistry';
import { getCanonicalContentPayload } from '../../src/domain/cognitive/contentPayloads';
import { computeCanonicalSha256 } from '../../src/domain/cognitive/sha256';

const swSource = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');
const origin = 'https://preview.example.test';
type WorkerRequest = Pick<Request, 'url' | 'method' | 'mode' | 'destination'>;
interface WorkerEvent {
  request?: WorkerRequest;
  data?: { type: string };
  waitUntil?: (work: Promise<unknown>) => void;
  respondWith?: (response: Promise<Response>) => void;
}
interface WorkerContract {
  cacheName: string;
  precacheUrls: string[];
}

// Execute the unmodified offline-capable PWA worker in a lightweight VM host.
function createWorkerHarness() {
  const listeners = new Map<string, (event: WorkerEvent) => void>();
  const cacheNames = new Set(['legacy-private-html', 'sunny-island-offline-v1']);
  const storedCache = new Map<string, Response>();
  const cache = {
    match: vi.fn(async (req: Request | string) => {
      const key = typeof req === 'string' ? req : req.url;
      return storedCache.get(key)?.clone();
    }),
    put: vi.fn(async (req: Request | string, res: Response) => {
      const key = typeof req === 'string' ? req : req.url;
      storedCache.set(key, res);
    }),
    addAll: vi.fn(async (urls: string[]) => {
      for (const u of urls) {
        storedCache.set(u, new Response(`<!doctype html><html>cached:${u}</html>`, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }));
      }
    }),
  };
  const caches = {
    keys: vi.fn(async () => [...cacheNames]),
    delete: vi.fn(async (key: string) => cacheNames.delete(key)),
    match: vi.fn(async (req: Request | string) => {
      const key = typeof req === 'string' ? req : req.url;
      if (storedCache.has(key)) return storedCache.get(key)!.clone();
      try {
        const pathname = new URL(key, origin).pathname;
        return storedCache.get(pathname)?.clone();
      } catch {
        return undefined;
      }
    }),
    open: vi.fn(async (name: string) => {
      cacheNames.add(name);
      return cache;
    }),
  };
  const fetch = vi.fn<(request: WorkerRequest, options?: RequestInit) => Promise<Response>>()
    .mockRejectedValue(new TypeError('Network disconnected'));
  const skipWaiting = vi.fn(async () => undefined);
  const claim = vi.fn(async () => undefined);
  const context = createContext({
    Response, URL, caches, fetch,
    self: {
      location: { origin },
      addEventListener: (type: string, listener: (event: WorkerEvent) => void) => listeners.set(type, listener),
      skipWaiting,
      clients: { claim },
    },
  });
  runInContext(swSource, context, { filename: 'public/sw.js', timeout: 1000 });
  const contract = runInContext(`({
    cacheName: CACHE_NAME,
    precacheUrls: PRECACHE_URLS,
  })`, context) as WorkerContract;

  function dispatch(type: string, event: WorkerEvent) {
    const listener = listeners.get(type);
    if (!listener) throw new Error(`Missing worker listener: ${type}`);
    listener(event);
  }

  async function request(path: string, options: Partial<WorkerRequest> = {}) {
    const input: WorkerRequest = {
      url: new URL(path, origin).href, method: 'GET', mode: 'cors', destination: '', ...options,
    };
    const respondWith = vi.fn<(response: Promise<Response>) => void>();
    dispatch('fetch', { request: input, respondWith });
    expect(respondWith.mock.calls.length).toBeLessThanOrEqual(1);
    const response = respondWith.mock.calls.length ? await respondWith.mock.calls[0][0] : undefined;
    return { input, response, respondWith };
  }

  async function lifecycle(type: string) {
    const work: Promise<unknown>[] = [];
    dispatch(type, { waitUntil: promise => work.push(promise) });
    await Promise.all(work);
  }

  return { contract, caches, cacheNames, storedCache, fetch, skipWaiting, claim, request, lifecycle };
}

describe('Wave 17: True-Offline PWA Service Worker', () => {
  it('预缓存根页面并移除 503 工程预览拦截门禁', () => {
    expect(swSource).not.toContain('PRIVATE_PREVIEW_REAUTH_REQUIRED');
    expect(swSource).not.toContain('sw-offline-reauth-required');
    const { contract } = createWorkerHarness();
    expect(contract.cacheName).toBe('qingyu-island-offline-v2');
    expect(contract.precacheUrls).toEqual(['/', '/index.html']);
  });

  it('install 预缓存壳资源，activate 清理旧缓存并接管客户端', async () => {
    const worker = createWorkerHarness();
    await worker.lifecycle('install');
    expect(worker.storedCache.has('/')).toBe(true);
    expect(worker.storedCache.has('/index.html')).toBe(true);
    expect(worker.skipWaiting).toHaveBeenCalledTimes(1);

    await worker.lifecycle('activate');
    expect(worker.caches.delete).toHaveBeenCalledWith('legacy-private-html');
    expect(worker.caches.delete).toHaveBeenCalledWith('sunny-island-offline-v1');
    expect(worker.cacheNames.has('qingyu-island-offline-v2')).toBe(true);
    expect(worker.claim).toHaveBeenCalledTimes(1);
  });

  it('联网导航刷新写入本地缓存，断网后直接从本地缓存恢复页面', async () => {
    const worker = createWorkerHarness();
    await worker.lifecycle('install');

    const live = new Response('<!doctype html><html><body>Live Island</body></html>', { status: 200 });
    Object.defineProperty(live, 'type', { value: 'basic' });
    worker.fetch.mockResolvedValueOnce(live);

    const onlineRes = (await worker.request('/', { mode: 'navigate' })).response!;
    expect(onlineRes.status).toBe(200);
    expect(await onlineRes.text()).toContain('Live Island');

    worker.fetch.mockRejectedValueOnce(new TypeError('Offline'));
    const offlineRes = (await worker.request('/', { mode: 'navigate' })).response!;
    expect(offlineRes.status).toBe(200);
    expect(await offlineRes.text()).toContain('Live Island');
  });

  it('无网情况下导航未知子路径可回退到已缓存的 /index.html，不返回 503', async () => {
    const worker = createWorkerHarness();
    await worker.lifecycle('install');
    const offlineSub = (await worker.request('/parent', { mode: 'navigate' })).response!;
    expect(offlineSub.status).toBe(200);
    expect(await offlineSub.text()).toContain('cached:/index.html');
  });

  it('静默跳过 /api/*、非同源与 POST 请求，交给浏览器/接口层处理', async () => {
    const worker = createWorkerHarness();
    for (const req of [
      { path: '/api/health', options: {} },
      { path: '/api/caregiver/sync', options: { method: 'POST' } },
      { path: 'https://other.example.test/asset.js', options: {} },
      { path: '/', options: { method: 'POST' } },
    ]) {
      const { respondWith } = await worker.request(req.path, req.options);
      expect(respondWith).not.toHaveBeenCalled();
    }
    expect(worker.fetch).not.toHaveBeenCalled();
  });
});

function createMemoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); },
    clear: () => values.clear(),
    key: index => [...values.keys()][index] ?? null,
    get length() { return values.size; },
  };
}

describe('T-012: Local-First domains with unavailable network transports', () => {
  let storage: Storage;
  let fetchGuard: ReturnType<typeof vi.fn<typeof fetch>>;
  let transportGuard: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    storage = createMemoryStorage();
    fetchGuard = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Network blocked by test'));
    transportGuard = vi.fn(function unavailableTransport() { throw new Error('Unexpected remote transport'); });
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('sessionStorage', createMemoryStorage());
    vi.stubGlobal('fetch', fetchGuard);
    for (const name of ['XMLHttpRequest', 'WebSocket', 'EventSource']) vi.stubGlobal(name, transportGuard);
    vi.stubGlobal('navigator', { onLine: false, sendBeacon: transportGuard });
  });

  afterEach(() => {
    try {
      expect(fetchGuard).not.toHaveBeenCalled();
      expect(transportGuard).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  function expectHonestFailure(state: HugDomainState) {
    expect(state.communication).toBe(CommunicationStatus.SEND_FAILED);
    expect(state.communication).not.toBe(CommunicationStatus.SENT);
    const presentation = mapHugStateToChildPresentation(state);
    expect(presentation.spokenText).toContain('直接走到身边的大人面前');
    expect(`${presentation.displayText} ${presentation.spokenText}`).not.toMatch(/已送达|已发给|已收到|发送成功|马上就到|一定会来/);
  }

  it.each([
    { label: '断网', isOnline: false, relay: false },
    { label: '断网加伪造中继标记', isOnline: false, relay: true },
    { label: '在线但网络阻断', isOnline: true, relay: true },
    { label: '在线但请求超时', isOnline: true, relay: true },
    { label: '在线但网络永不返回', isOnline: true, relay: true },
  ])('$label：即时抱抱独立于网络立即失败并引导现实求助', async ({ label, isOnline, relay }) => {
    vi.stubGlobal('navigator', { onLine: isOnline, sendBeacon: transportGuard });
    if (label.includes('超时')) fetchGuard.mockRejectedValue(new DOMException('Timeout', 'TimeoutError'));
    if (label.includes('永不返回')) fetchGuard.mockImplementation(() => new Promise<Response>(() => {}));
    // There is no remote relay in this build: all injected transports must remain
    // unused. This tests independence from them, not a nonexistent HTTP retry path.
    const result = await new OfflineHugController().submitHugRequest({
      isOnline, hasVerifiedRemoteRelay: relay,
      targetCaregiverName: '身边信任的大人', requestType: HugRequestType.INSTANT_HELP,
    });
    expectHonestFailure(result);
    expect(result.care).toBe(CareResponsibility.UNASSIGNED);
    expect(result.coPresence).toBe(CoPresenceStatus.NOT_PRESENT);
    expect(OfflineHugController.restoreActiveState()).toEqual(result);
  }, 1000);

  it.each([CommunicationStatus.UNSENT, CommunicationStatus.SENDING, CommunicationStatus.SENT])(
    '%s中途断网降级并持久保存真实失败态', communication => {
      const result = new OfflineHugController().handleNetworkLossDuringHug({
        requestType: HugRequestType.INSTANT_HELP, communication,
        care: CareResponsibility.UNASSIGNED, coPresence: CoPresenceStatus.NOT_PRESENT,
      });
      expectHonestFailure(result);
      expect(OfflineHugController.restoreActiveState()).toEqual(result);
    },
  );

  it('会话存储拒绝写入时仍及时返回SEND_FAILED和现实求助指引', async () => {
    vi.spyOn(sessionStorage, 'setItem').mockImplementation(() => { throw new Error('Quota exceeded'); });
    expectHonestFailure(await new OfflineHugController().submitHugRequest({
      isOnline: false, targetCaregiverName: '妈妈', requestType: HugRequestType.INSTANT_HELP,
    }));
    expect(OfflineHugController.restoreActiveState()).toBeNull();
  });

  // Synthetic syntax-valid fixture, confined to in-memory storage. It proves
  // local loading/hash checks, never reviewer identity or real content approval.
  function seedLocalApproval() {
    const registry = new ContentAuditRegistryClass();
    const payload = getCanonicalContentPayload('game_toy_boat');
    expect(payload).toBeDefined();
    const record: ContentAuditRecord = {
      ...registry.getAuditRecord('game_toy_boat')!,
      auditStatus: 'PASSED',
      versionSha256: computeCanonicalSha256(payload),
      reviewer: '离线契约合成夹具（非真实审批）',
      reviewerQualification: 'CPS-SYNTHETIC-2026-012',
      approvalEvidence: 'APPROVAL-SYNTHETIC-2026-012',
    };
    expect(registry.registerAuditRecord(record, payload)).toBe(true);
    expect(JSON.parse(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)!)).toEqual([record]);
    return { record, payload };
  }

  it('断网冷加载模块及全新实例从localStorage恢复审批并核对规范Payload', async () => {
    const { record, payload } = seedLocalApproval();
    const read = vi.spyOn(storage, 'getItem');
    vi.resetModules();
    const freshModule = await import('../../src/domain/cognitive/ContentAuditRegistry');
    for (const registry of [freshModule.ContentAuditRegistry, new freshModule.ContentAuditRegistryClass()]) {
      expect(registry.getAuditRecord(record.contentId)).toEqual(record);
      expect(registry.canRenderContent(record.contentId, payload)).toBe(true);
      expect(registry.canRenderContent(record.contentId)).toBe(true);
      expect(registry.getPersistenceError()).toBeNull();
    }
    expect(read).toHaveBeenCalledWith(CONTENT_AUDIT_STORAGE_KEY);
  });

  it('离线审批比对同步完成，100次规范Payload检查平均低于10ms', () => {
    const { record, payload } = seedLocalApproval();
    const registry = new ContentAuditRegistryClass();
    const start = performance.now();
    const results = Array.from({ length: 100 }, () => registry.canRenderContent(record.contentId, payload));
    const elapsed = performance.now() - start;
    expect(results.every(result => result === true)).toBe(true);
    expect(elapsed / results.length).toBeLessThan(10);
  });

  it('默认全部 16 项在离线时直接开放，未知资产仍然拒绝放行', () => {
    seedLocalApproval();
    const registry = new ContentAuditRegistryClass();
    expect(registry.getAllRecords()).toHaveLength(16);
    for (const entry of registry.getAllRecords()) {
      expect(entry.auditStatus).toBe('PASSED');
      expect(registry.canRenderContent(entry.contentId)).toBe(true);
    }
    expect(registry.canRenderContent('unregistered-offline-content')).toBe(false);
  });

  it('离线内容或版本改变立即拒绝旧批准，正确内容仍可用', () => {
    const { record, payload } = seedLocalApproval();
    const registry = new ContentAuditRegistryClass();
    expect(registry.canRenderContent(record.contentId, { original: payload, text: 'changed' })).toBe(false);
    expect(registry.canRenderContent(record.contentId, payload, '99.0.0')).toBe(false);
    expect(registry.canRenderContent(record.contentId, payload, record.sceneVersion)).toBe(true);
  });

  it('离线隐藏即时生效，刷新后仍保持隐藏直至显式恢复', () => {
    const { record } = seedLocalApproval();
    const registry = new ContentAuditRegistryClass();
    expect(registry.hideContent(record.contentId, 'Offline parent hide')).toBe(true);
    expect(registry.canRenderContent(record.contentId)).toBe(false);
    const restored = new ContentAuditRegistryClass();
    expect(restored.getAuditRecord(record.contentId)?.isRevoked).toBe(true);
    expect(restored.canRenderContent(record.contentId)).toBe(false);
    expect(restored.openContent(record.contentId)).toBe(true);
    expect(new ContentAuditRegistryClass().canRenderContent(record.contentId)).toBe(true);
  });

  it.each(['corrupt-json', 'wrong-hash'])('离线存储%s清除异常覆盖并回退默认开放', fault => {
    const { record } = seedLocalApproval();
    storage.setItem(CONTENT_AUDIT_STORAGE_KEY, fault === 'corrupt-json'
      ? '{broken' : JSON.stringify([{ ...record, versionSha256: '0'.repeat(64) }]));
    const registry = new ContentAuditRegistryClass();
    expect(registry.getAuditRecord(record.contentId)?.auditStatus).toBe('PASSED');
    expect(registry.canRenderContent(record.contentId)).toBe(true);
    expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
  });

  it('离线localStorage读取抛错保持默认 16 项可用并报告 READ_FAILED', () => {
    const { record } = seedLocalApproval();
    vi.spyOn(storage, 'getItem').mockImplementation(() => { throw new Error('Storage denied'); });
    const registry = new ContentAuditRegistryClass();
    expect(registry.getPersistenceError()).toBe('READ_FAILED');
    expect(registry.getAuditRecord(record.contentId)?.auditStatus).toBe('PASSED');
    expect(registry.canRenderContent(record.contentId)).toBe(true);
  });
});
