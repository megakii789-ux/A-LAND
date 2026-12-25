import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as vm from 'vm';
import { onRequest as onHealthRequest } from '../../functions/api/health';
import { onRequest as onCatchAllApiRequest } from '../../functions/api/[[path]]';

describe('Gate D3, D4 & D6: Cloudflare Pages Static & Functions Security Adapter', () => {
  it('D6-01: GET /api/health Pages Function returns 200 OK with local-only-verified and ENGINEERING_PREVIEW_NOT_RELEASE_APPROVED', async () => {
    const req = new Request('https://preview.qingyu-island-preview.pages.dev/api/health', {
      method: 'GET',
    });
    const res = await onHealthRequest({ request: req });

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    expect(res.headers.get('X-Release-Gate-Status')).toBe('ENGINEERING_PREVIEW_NOT_RELEASE_APPROVED');

    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.mode).toBe('local-only-verified');
    expect(body.releaseApprovalStatus).toBe('ENGINEERING_PREVIEW_NOT_RELEASE_APPROVED');
    expect(body.remoteRelayEnabled).toBe(false);
    expect(body.cloudSyncEnabled).toBe(false);
  });

  it('D6-01: POST /api/health Pages Function rejects non-GET requests with 405 JSON (never HTML)', async () => {
    const req = new Request('https://preview.qingyu-island-preview.pages.dev/api/health', {
      method: 'POST',
    });
    const res = await onHealthRequest({ request: req });

    expect(res.status).toBe(405);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    const body = await res.json();
    expect(body.code).toBe('METHOD_NOT_ALLOWED');
  });

  it('D6-01: Unknown /api/* business routes (GET & POST) return standard HTTP 404 JSON with mode="local-first"', async () => {
    const endpoints = [
      { url: 'https://preview.qingyu-island-preview.pages.dev/api/caregiver/sync', method: 'POST' },
      { url: 'https://preview.qingyu-island-preview.pages.dev/api/caregiver/sync', method: 'GET' },
      { url: 'https://preview.qingyu-island-preview.pages.dev/api/hug/relay', method: 'POST' },
      { url: 'https://preview.qingyu-island-preview.pages.dev/api/family/101/caregiver-notes', method: 'GET' },
      { url: 'https://preview.qingyu-island-preview.pages.dev/api/nonexistent', method: 'GET' },
    ];

    for (const ep of endpoints) {
      const req = new Request(ep.url, { method: ep.method });
      const res = await onCatchAllApiRequest({ request: req });

      expect(res.status).toBe(404);
      expect(res.headers.get('Content-Type')).toContain('application/json');
      expect(res.headers.get('Cache-Control')).toContain('no-store');

      const text = await res.text();
      expect(text).not.toContain('<!doctype html>');
      const data = JSON.parse(text);
      expect(data.success).toBe(false);
      expect(data.error).toBe('API_NOT_FOUND');
      expect(data.mode).toBe('local-first');
      expect(data.remoteRelayEnabled).toBe(false);
      expect(data.cloudSyncEnabled).toBe(false);
    }
  });

  it('public/_routes.json routes /api/* exclusively to Cloudflare Pages Functions', () => {
    const routesPath = path.resolve(process.cwd(), 'public/_routes.json');
    expect(fs.existsSync(routesPath)).toBe(true);
    const routes = JSON.parse(fs.readFileSync(routesPath, 'utf-8'));
    expect(routes.version).toBe(1);
    expect(routes.include).toContain('/api/*');
  });

  it('D6-02: Rollback whitelist revokes unsafe f8c74019 baseline and rollback script enforces clean worktree + full quality gate', () => {
    const whitelistPath = path.resolve(process.cwd(), 'scripts/rollback-whitelist.json');
    expect(fs.existsSync(whitelistPath)).toBe(true);
    const whitelist = JSON.parse(fs.readFileSync(whitelistPath, 'utf-8'));
    expect(whitelist.policy).toBe('FAIL_CLOSED_WHITELIST_ONLY');

    const revokedShas = (whitelist.revokedUnsafeTargets || []).map((item: { sha: string }) => item.sha);
    expect(revokedShas).toContain('f8c7401907b3fe5831c343b995b777254fdfe45d');

    const approvedShas = (whitelist.approvedSafeTargets || []).map((item: string | { sha: string }) =>
      typeof item === 'string' ? item : item.sha,
    );
    expect(approvedShas).not.toContain('f8c7401907b3fe5831c343b995b777254fdfe45d');

    const rollbackScriptPath = path.resolve(process.cwd(), 'scripts/rollback-preview.sh');
    const scriptContent = fs.readFileSync(rollbackScriptPath, 'utf-8');
    // Must not default TARGET_SHA to f8c74019
    expect(scriptContent).not.toContain('TARGET_SHA="f8c74019');
    // D7-01: Must NOT rely on `if ! run_post_rollback_gate` which disables `set -e` inside the function
    expect(scriptContent).not.toContain('if ! run_post_rollback_gate');
    // D7-03: Must NOT amend version.json into the same commit
    expect(scriptContent).not.toContain('commit --amend');
    // Must check working tree cleanliness before rollback
    expect(scriptContent).toContain('status --porcelain');
    // Must explicitly check step_rc for each gate step before pushing
    expect(scriptContent).toContain('[GATE-FAIL] Step 1/4 TypeScript');
    expect(scriptContent).toContain('[GATE-FAIL] Step 2/4 Vitest');
    expect(scriptContent).toContain('[GATE-FAIL] Step 3/4 Pages /api/* 503');
    expect(scriptContent).toContain('[GATE-FAIL] Step 4/4 Vite');
  });

  it('D6-04 & D7-03: Separates GIT_COMMIT_TEMPLATE (public/version.json) from RUNTIME_DEPLOYMENT_METADATA, requires --gates-passed, and evaluates ContentAuditRegistry at runtime', async () => {
    const { execSync } = await import('child_process');
    const { ContentAuditRegistry } = await import('../../src/domain/cognitive/ContentAuditRegistry');
    const os = await import('os');

    const headersPath = path.resolve(process.cwd(), 'public/_headers');
    expect(fs.existsSync(headersPath)).toBe(true);
    const headersContent = fs.readFileSync(headersPath, 'utf-8');
    expect(headersContent).toContain('X-Release-Gate-Status: ENGINEERING_PREVIEW_NOT_RELEASE_APPROVED');
    expect(headersContent).toContain('X-Content-Type-Options: nosniff');
    expect(headersContent).toContain('/sw.js');

    // 1. Verify Git-tracked public/version.json reflects OPEN_ALL_PLAYABLE + LOCAL_READY + offline-capable PWA
    const versionPath = path.resolve(process.cwd(), 'public/version.json');
    expect(fs.existsSync(versionPath)).toBe(true);
    const templateData = JSON.parse(fs.readFileSync(versionPath, 'utf-8'));
    expect(templateData.metadataKind).toBe('GIT_COMMIT_TEMPLATE');
    expect(templateData.buildStatus).toBe('TEMPLATE_PENDING_GATE_VERIFICATION');
    expect(templateData.commitSha).toBe('RESOLVED_AT_BUILD_TIME_VIA_CF_PAGES_OR_GITHUB_SHA');
    expect(templateData.releaseGateStatus).toBe('LOCAL_READY');
    expect(templateData.releaseApprovalStatus).toBe('LOCAL_READY');
    expect(templateData.contentAuditGate).toBe('OPEN_ALL_PLAYABLE');
    expect(templateData.mode).toBe('local-first');
    expect(templateData.offlineCacheEnabled).toBe(true);
    expect(templateData.remoteHelpRelayStatus).toBe('LOCAL_ONLY');
    expect(templateData.contentAuditSummary.evaluationMethod).toBe('RUNTIME_REGISTRY_EXECUTION');
    expect(templateData.contentAuditSummary.totalRegisteredItems).toBe(ContentAuditRegistry.getAllRecords().length);
    expect(templateData.contentAuditSummary.pendingReviewCount).toBe(0);
    expect(templateData.contentAuditSummary.passedCount).toBe(16);
    expect(templateData.contentAuditSummary.renderableInChildModeCount).toBe(16);
    expect(templateData.contentAuditSummary.defaultChildModePolicy).toBe('OPEN_DEFAULT_PLAYABLE');
    expect(templateData.rollbackPolicy).toBe('WHITELIST_ONLY_F8C74019_REVOKED');
    expect(templateData.rollbackTargetSha).not.toBe('f8c7401907b3fe5831c343b995b777254fdfe45d');

    // 2. Verify --mode runtime WITHOUT --gates-passed is rejected (cannot mark build passed before gates run)
    let rejectedWithoutGates = false;
    try {
      execSync('node scripts/generate-version-json.mjs --mode runtime', { stdio: 'pipe' });
    } catch {
      rejectedWithoutGates = true;
    }
    expect(rejectedWithoutGates).toBe(true);

    // 3. Verify --mode runtime --gates-passed resolves exact CF_PAGES_COMMIT_SHA / GITHUB_SHA
    const tmpOut = path.join(os.tmpdir(), `d7-runtime-version-${Date.now()}.json`);
    const testSha = '55ef145ab5fe9cd9a55363e450320834943cf7e3';
    execSync(`node scripts/generate-version-json.mjs --mode runtime --gates-passed --out "${tmpOut}"`, {
      env: { ...process.env, CF_PAGES_COMMIT_SHA: testSha },
      stdio: 'pipe',
    });
    const runtimeData = JSON.parse(fs.readFileSync(tmpOut, 'utf-8'));
    fs.unlinkSync(tmpOut);

    expect(runtimeData.metadataKind).toBe('RUNTIME_DEPLOYMENT_METADATA');
    expect(runtimeData.commitSha).toBe(testSha);
    expect(runtimeData.commitIdentitySource).toBe('CF_PAGES_COMMIT_SHA');
    expect(runtimeData.buildStatus).toBe('VERIFIED_QUALITY_GATE_PASSED');
    expect(runtimeData.deploymentTimestamp).toBeTruthy();
    expect(runtimeData.contentAuditSummary.evaluationMethod).toBe('RUNTIME_REGISTRY_EXECUTION');
    expect(runtimeData.contentAuditSummary.totalRegisteredItems).toBe(16);
  });

  it('D7-04: DebouncedGatedSyncController coalesces rapid file saves and blocks preview push on gate failure', async () => {
    // @ts-ignore
    const { DebouncedGatedSyncController } = await import('../../scripts/watch-and-sync-preview.mjs');
    const executedBatches: string[][] = [];
    let nextExitCode = 0;

    const controller = new DebouncedGatedSyncController({
      debounceMs: 30,
      onLog: () => {},
      executor: async (files: string[]) => {
        executedBatches.push(files);
        return { exitCode: nextExitCode };
      },
    });

    // Ignored paths must not trigger debounce timer
    expect(controller.recordFileChange('dist/index.html')).toBe(false);
    expect(controller.recordFileChange('node_modules/vite/index.js')).toBe(false);
    expect(controller.recordFileChange('.git/HEAD')).toBe(false);

    // Rapid consecutive file saves must coalesce into 1 single batch after debounce window
    expect(controller.recordFileChange('src/App.tsx')).toBe(true);
    expect(controller.recordFileChange('src/main.tsx')).toBe(true);
    expect(controller.recordFileChange('functions/api/[[path]].ts')).toBe(true);

    expect(executedBatches.length).toBe(0);
    await new Promise((r) => setTimeout(r, 60));
    expect(executedBatches.length).toBe(1);
    expect(executedBatches[0]).toEqual(['src/App.tsx', 'src/main.tsx', 'functions/api/[[path]].ts']);
    expect(controller.completedRuns.length).toBe(1);
    expect(controller.rejectedRuns.length).toBe(0);

    // Gate failure must record rejected run and block deployment
    nextExitCode = 1;
    controller.recordFileChange('src/broken.ts');
    await new Promise((r) => setTimeout(r, 60));
    expect(controller.completedRuns.length).toBe(1);
    expect(controller.rejectedRuns.length).toBe(1);
    expect(controller.rejectedRuns[0].exitCode).toBe(1);
  });

  it('D6-03: public/sw.js enables offline PWA shell caching and serves cached page when offline without 503', async () => {
    const swPath = path.resolve(process.cwd(), 'public/sw.js');
    const swContent = fs.readFileSync(swPath, 'utf-8');
    expect(swContent).toContain('qingyu-island-offline-v2');
    expect(swContent).toContain('sunny-island-offline-v1');
    expect(swContent).toContain("PRECACHE_URLS = ['/', '/index.html']");
    expect(swContent).not.toContain('PRIVATE_PREVIEW_REAUTH_REQUIRED');

    const listeners: Record<string, Function> = {};
    const storedCacheEntries = new Map<string, Response>();
    const deletedCaches: string[] = [];

    const mockCache = {
      addAll: vi.fn(async (urls: string[]) => {
        for (const u of urls) {
          storedCacheEntries.set(
            u,
            new Response(`<!doctype html><html><body>Precached ${u}</body></html>`, {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          );
        }
      }),
      put: vi.fn(async (req: Request, res: Response) => {
        storedCacheEntries.set(req.url, res);
      }),
    };

    const mockCaches = {
      open: vi.fn(async () => mockCache),
      keys: vi.fn(async () => ['sunny-island-app-shell-v2', 'sunny-island-offline-v1', 'qingyu-island-offline-v2']),
      delete: vi.fn(async (key: string) => {
        deletedCaches.push(key);
        return true;
      }),
      match: vi.fn(async (req: Request | string) => {
        const key = typeof req === 'string' ? req : req.url;
        return storedCacheEntries.get(key)?.clone() || undefined;
      }),
    };

    let currentFetchImpl: (input: Request, init?: RequestInit) => Promise<Response> = async () => {
      const live = new Response('<!doctype html><html><body>Online App</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
      Object.defineProperty(live, 'type', { value: 'basic' });
      return live;
    };

    const sandbox = {
      self: {
        location: { origin: 'https://preview.qingyu-island-preview.pages.dev' },
        skipWaiting: vi.fn(),
        clients: { claim: vi.fn() },
        addEventListener: (type: string, handler: Function) => {
          listeners[type] = handler;
        },
      },
      caches: mockCaches,
      fetch: (req: Request, init?: RequestInit) => currentFetchImpl(req, init),
      URL,
      Response,
    };

    vm.createContext(sandbox);
    vm.runInContext(swContent, sandbox);

    expect(typeof listeners.fetch).toBe('function');

    const installPromises: Promise<unknown>[] = [];
    listeners.install({ waitUntil: (p: Promise<unknown>) => installPromises.push(p) });
    await Promise.all(installPromises);

    const activatePromises: Promise<unknown>[] = [];
    listeners.activate({ waitUntil: (p: Promise<unknown>) => activatePromises.push(p) });
    await Promise.all(activatePromises);
    expect(deletedCaches.slice().sort()).toEqual(['sunny-island-app-shell-v2', 'sunny-island-offline-v1']);
    expect(deletedCaches).not.toContain('qingyu-island-offline-v2');

    let capturedResponsePromise: Promise<Response> | null = null;
    listeners.fetch({
      request: {
        method: 'GET',
        mode: 'navigate',
        url: 'https://preview.qingyu-island-preview.pages.dev/',
        headers: { get: (h: string) => (h.toLowerCase() === 'accept' ? 'text/html' : null) },
      },
      respondWith: (p: Promise<Response>) => {
        capturedResponsePromise = p;
      },
    });

    const onlineRes = await capturedResponsePromise!;
    expect(onlineRes.status).toBe(200);
    expect(mockCache.put).toHaveBeenCalledTimes(1);

    currentFetchImpl = async () => {
      throw new TypeError('Failed to fetch (offline)');
    };

    listeners.fetch({
      request: {
        method: 'GET',
        mode: 'navigate',
        url: 'https://preview.qingyu-island-preview.pages.dev/',
        headers: { get: (h: string) => (h.toLowerCase() === 'accept' ? 'text/html' : null) },
      },
      respondWith: (p: Promise<Response>) => {
        capturedResponsePromise = p;
      },
    });

    const offlineRes = await capturedResponsePromise!;
    expect(offlineRes.status).toBe(200);
    const offlineHtml = await offlineRes.text();
    expect(offlineHtml).toContain('Online App');
  });
});

