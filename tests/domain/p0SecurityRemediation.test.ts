import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  PARENT_PASSCODE_STORAGE_KEY,
  changeParentPasscode,
  hasConfiguredParentPasscode,
  hasParentAccess,
  lockParentAccess,
  grantParentAccess,
  confirmParentAccess,
  resetParentPasscode,
  setParentPasscode,
  subscribeParentAccess,
  verifyParentPasscode,
} from '../../src/domain/privacy/parentAccess';
import {
  OfflineHugController,
  HugSubmitOptions
} from '../../src/domain/hug/offlineHugService';
import {
  HugRequestType,
  CommunicationStatus,
  CareResponsibility,
  CoPresenceStatus,
  HugDomainState
} from '../../src/domain/hug/types';
import { mapHugStateToChildPresentation } from '../../src/domain/hug/hugStateMapper';
import {
  uploadDriveFile,
  listDriveFiles,
  getDriveFileContent,
  deleteDriveFile
} from '../../src/services/googleDrive';
import { googleSignIn, SCOPES } from '../../src/services/googleAuth';
import { calculateWeeklyMetrics, generateLocalWeeklyReport } from '../../src/services/weeklyReportService';

// Storage shim for Node environment
const memoryStore = new Map<string, string>();
const mockStorage = {
  getItem: (key: string) => memoryStore.get(key) || null,
  setItem: (key: string, val: string) => memoryStore.set(key, String(val)),
  removeItem: (key: string) => memoryStore.delete(key),
  clear: () => memoryStore.clear()
};

if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as unknown as { localStorage: typeof mockStorage }).localStorage = mockStorage;
}
if (typeof globalThis.sessionStorage === 'undefined') {
  (globalThis as unknown as { sessionStorage: typeof mockStorage }).sessionStorage = mockStorage;
}

describe('AG-01A-R2: P0 Security Remediation Comprehensive Verification Suite', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    lockParentAccess();
  });

  // ================= 1 & 2 & 3: Server Local API Contract =================
  describe('SEC-01: Local-first server API contract without forged session middleware', () => {
    it('server.ts returns standard 404 API_NOT_FOUND on unknown /api/* routes', () => {
      const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf-8');
      expect(serverSource).toContain('API_NOT_FOUND');
      expect(serverSource).toContain('res.status(404)');
      // 验证已彻底移除 Base64 解析中间件
      expect(serverSource).not.toMatch(/function\s+extractSession/);
    });

    it('server.ts contains a safe, leak-free /api/health endpoint', () => {
      const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf-8');
      expect(serverSource).toContain("app.get('/api/health'");
      expect(serverSource).not.toContain('childQuotes');
      expect(serverSource).not.toContain('parentObservations');
    });
  });

  // ================= 4 & 5: Firestore Authorization & research_events Isolation =================
  describe('SEC-02: Firestore Authorization Rules & research_events Client Denial', () => {
    it('firestore.rules isolates child_records without loose unauthenticated allow write', () => {
      const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
      const childMatch = rules.match(/match\s+\/child_records\/\{recordId\}\s*\{([\s\S]*?)\}/);
      expect(childMatch).not.toBeNull();
      const content = childMatch![1];
      expect(content).not.toMatch(/allow\s+write:/);
      expect(content).toContain('matchesFamily(familyId)');
      expect(content).toContain('allow delete: if false');
    });

    it('firestore.rules denies all client direct read/write to research_events', () => {
      const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
      expect(rules).toMatch(/match\s+\/research_events\/\{eventId\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/);
    });

    it('firestore.rules default-denies all other paths', () => {
      const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
      expect(rules).toMatch(/match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/);
    });
  });

  // ================= 6 & 7: Hug Communication Reality & Downgrade Contracts =================
  describe('SEC-03: Hug Help Reflects Real Communication & Refresh Downgrade', () => {
    it('Clicking help without verified remote relay returns SEND_FAILED even if online', async () => {
      const controller = new OfflineHugController();
      const state = await controller.submitHugRequest({
        isOnline: true,
        targetCaregiverName: '妈妈',
        requestType: HugRequestType.INSTANT_HELP,
        hasVerifiedRemoteRelay: false
      });

      expect(state.communication).toBe(CommunicationStatus.SEND_FAILED);
      expect(state.communication).not.toBe(CommunicationStatus.SENT);

      // 验证提示文案为诚实文案
      const presentation = mapHugStateToChildPresentation(state);
      expect(presentation.displayText).toContain('这里不会发消息');
      expect(presentation.spokenText).toContain('这里不会发消息');
      expect(presentation.spokenText).toContain('直接走到身边的大人面前');
    });

    it('restoreActiveState forcibly downgrades legacy SENT / ACKNOWLEDGED states to SEND_FAILED', () => {
      // 模拟旧 sessionStorage 留存的模拟已送达状态
      sessionStorage.setItem('active_open_hug_state', JSON.stringify({
        requestType: HugRequestType.INSTANT_HELP,
        communication: CommunicationStatus.SENT,
        care: CareResponsibility.ASSIGNED_SELF,
        coPresence: CoPresenceStatus.NOT_PRESENT,
        targetCaregiverName: '爸爸'
      }));

      const restored = OfflineHugController.restoreActiveState();
      expect(restored).not.toBeNull();
      expect(restored?.communication).toBe(CommunicationStatus.SEND_FAILED);
      expect(restored?.care).toBe(CareResponsibility.ASSIGNED_SELF);
    });

    it('Local completion does not fabricate remote arrival proof', () => {
      const state: HugDomainState = {
        requestType: HugRequestType.INSTANT_HELP,
        communication: CommunicationStatus.SEND_FAILED,
        care: CareResponsibility.UNASSIGNED,
        coPresence: CoPresenceStatus.ARRIVED_CONFIRMED,
        targetCaregiverName: '妈妈'
      };
      const presentation = mapHugStateToChildPresentation(state);
      expect(presentation.shouldStepBack).toBe(true);
      expect(presentation.spokenText).not.toContain('远程送达');
    });
  });

  // ================= 8: Google Drive & Unaudited Cloud Backup Closed =================
  describe('SEC-04: Google Drive OAuth & Cloud Upload Completely Disabled', () => {
    it('Google Drive OAuth scopes are empty and sign-in throws CLOUD_BACKUP_DISABLED', async () => {
      expect(SCOPES.length).toBe(0);
      await expect(googleSignIn()).rejects.toThrow('CLOUD_BACKUP_DISABLED');
    });

    it('Google Drive upload and file functions throw CLOUD_BACKUP_DISABLED', async () => {
      await expect(uploadDriveFile('test.json', '{}')).rejects.toThrow('CLOUD_BACKUP_DISABLED');
      await expect(listDriveFiles()).rejects.toThrow('CLOUD_BACKUP_DISABLED');
      await expect(getDriveFileContent('file_123')).rejects.toThrow('CLOUD_BACKUP_DISABLED');
      await expect(deleteDriveFile('file_123')).rejects.toThrow('CLOUD_BACKUP_DISABLED');
    });
  });

  // ================= 9: Local Data Minimization & Storage Isolation =================
  describe('SEC-05: Child Local Data Minimization & Legacy Isolation', () => {
    it('Local artifacts store provides explicit physical deletion without cloud upload', () => {
      const localStoreSource = fs.readFileSync(path.resolve(process.cwd(), 'src/domain/safety/localChildArtifactStore.ts'), 'utf-8');
      expect(localStoreSource).toContain('deleteArtifact');
      expect(localStoreSource).toContain('clearAllArtifacts');
      expect(localStoreSource).not.toContain('firestore');
      expect(localStoreSource).not.toContain('drive');
    });

    it('AppContext persists only safe non-sensitive settings, leaving private expressions memory-only', () => {
      const appContextSource = fs.readFileSync(path.resolve(process.cwd(), 'src/context/AppContext.tsx'), 'utf-8');
      // 验证写入 safeStateToSave 不包含 childQuotes, missNotes, weatherHistory, parentObservations
      const saveMatch = appContextSource.match(/const safeStateToSave = \{([\s\S]*?)\};/);
      expect(saveMatch).not.toBeNull();
      const saveContent = saveMatch![1];
      expect(saveContent).not.toContain('childQuotes');
      expect(saveContent).not.toContain('missNotes');
      expect(saveContent).not.toContain('todayWeather');
      expect(saveContent).not.toContain('weatherHistory');
      expect(saveContent).not.toContain('parentObservations');
    });
  });

  // ================= 10: Gentle Local Parent Numeric Password Wall (Product ADR-016) =================
  describe('SEC-06: Gentle Local Numeric Password Wall', () => {
    it('sets a 4-6 digit salted hashed passcode without storing plaintext and rejects invalid lengths', async () => {
      expect(hasConfiguredParentPasscode()).toBe(false);
      expect(hasParentAccess()).toBe(false);

      const tooShort = await setParentPasscode('123');
      expect(tooShort.success).toBe(false);
      expect(hasConfiguredParentPasscode()).toBe(false);

      const nonDigits = await setParentPasscode('ab12');
      expect(nonDigits.success).toBe(false);
      expect(hasConfiguredParentPasscode()).toBe(false);

      const valid = await setParentPasscode('2468');
      expect(valid.success).toBe(true);
      expect(hasConfiguredParentPasscode()).toBe(true);
      expect(hasParentAccess()).toBe(true);

      const storedRaw = localStorage.getItem(PARENT_PASSCODE_STORAGE_KEY);
      expect(storedRaw).not.toBeNull();
      const parsed = JSON.parse(storedRaw!);
      expect(Object.keys(parsed).sort()).toEqual(['alg', 'hash', 'iterations', 'salt', 'version']);
      expect(parsed.version).toBe(1);
      expect(typeof parsed.salt).toBe('string');
      expect(parsed.salt).toMatch(/^[0-9a-f]{32}$/);
      expect(typeof parsed.hash).toBe('string');
      expect(parsed.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(parsed.hash).not.toBe('2468');
    });

    it('auto-locks session without deleting stored passcode hash, verifies cleanly without harsh lockout, and supports change & reset', async () => {
      await setParentPasscode('135790');
      lockParentAccess();
      expect(hasParentAccess()).toBe(false);
      expect(hasConfiguredParentPasscode()).toBe(true);

      // Gentle behavior: 6 consecutive wrong attempts never trigger a hard lockout error
      for (let i = 0; i < 6; i += 1) {
        const bad = await verifyParentPasscode('000000');
        expect(bad.success).toBe(false);
        expect(bad.error).toContain('密码不太对');
      }

      const good = await verifyParentPasscode('135790');
      expect(good.success).toBe(true);
      expect(hasParentAccess()).toBe(true);

      const badChange = await changeParentPasscode('999999', '2580');
      expect(badChange.success).toBe(false);
      const okChange = await changeParentPasscode('135790', '2580');
      expect(okChange.success).toBe(true);

      lockParentAccess();
      expect((await verifyParentPasscode('135790')).success).toBe(false);
      expect((await verifyParentPasscode('2580')).success).toBe(true);

      const resetRes = resetParentPasscode();
      expect(resetRes.success).toBe(true);
      expect(hasParentAccess()).toBe(false);
      expect(hasConfiguredParentPasscode()).toBe(false);
      expect(localStorage.getItem(PARENT_PASSCODE_STORAGE_KEY)).toBeNull();
    });

    it('SEC-01..04: converges WebCrypto errors, atomic change cancellation, failed reset reporting, and PBKDF2 subtle mismatch safely', async () => {
      // 1. WebCrypto reject converges to structured failure without throwing
      const importSpy = vi
        .spyOn(globalThis.crypto.subtle, 'importKey')
        .mockRejectedValueOnce(new Error('subtle-import-failed'));
      try {
        const failedSet = await setParentPasscode('2468');
        expect(failedSet.success).toBe(false);
        expect(failedSet.error).toBeTruthy();
        expect(hasParentAccess()).toBe(false);
        expect(hasConfiguredParentPasscode()).toBe(false);
      } finally {
        importSpy.mockRestore();
      }

      // 2. Stored PBKDF2 record cannot silently fall back to sha256-iter if subtle disappears
      expect((await setParentPasscode('2468')).success).toBe(true);
      lockParentAccess();
      const origCrypto = globalThis.crypto;
      vi.stubGlobal('crypto', { getRandomValues: origCrypto.getRandomValues.bind(origCrypto) });
      try {
        const noSubtleVerify = await verifyParentPasscode('2468');
        expect(noSubtleVerify.success).toBe(false);
        expect(noSubtleVerify.error).toContain('重新设置');
        expect(hasParentAccess()).toBe(false);
        expect(hasConfiguredParentPasscode()).toBe(true);
      } finally {
        vi.unstubAllGlobals();
      }

      // 3. Mid-flight lock during changeParentPasscode cancels transaction without partial access or overwriting passcode
      let releaseVerifyBits!: (buf: ArrayBuffer) => void;
      let notifyDeriveStarted!: () => void;
      const deriveStarted = new Promise<void>((r) => {
        notifyDeriveStarted = r;
      });
      const deriveSpy = vi
        .spyOn(globalThis.crypto.subtle, 'deriveBits')
        .mockImplementationOnce(
          () =>
            new Promise<ArrayBuffer>((resolve) => {
              releaseVerifyBits = resolve;
              notifyDeriveStarted();
            })
        );
      try {
        const pendingChange = changeParentPasscode('2468', '1357');
        await deriveStarted;
        lockParentAccess();
        releaseVerifyBits(new ArrayBuffer(32));
        const res = await pendingChange;
        expect(res.success).toBe(false);
        expect(hasParentAccess()).toBe(false);
      } finally {
        deriveSpy.mockRestore();
      }
      expect((await verifyParentPasscode('2468')).success).toBe(true);
      lockParentAccess();

      // 4. Storage removal failure during resetParentPasscode reports failure and locks memory state
      const removeSpy = vi.spyOn(localStorage, 'removeItem').mockImplementationOnce(() => {
        throw new Error('storage-locked');
      });
      try {
        const failedReset = resetParentPasscode();
        expect(failedReset.success).toBe(false);
        expect(failedReset.error).toBeTruthy();
        expect(hasParentAccess()).toBe(false);
        expect(hasConfiguredParentPasscode()).toBe(true);
      } finally {
        removeSpy.mockRestore();
      }
      expect(resetParentPasscode().success).toBe(true);
      expect(hasConfiguredParentPasscode()).toBe(false);
    });

    it('retains test/internal grant/subscribe semantics', () => {
      const events: boolean[] = [];
      const unsubscribe = subscribeParentAccess(() => {
        events.push(hasParentAccess());
      });
      confirmParentAccess();
      lockParentAccess();
      unsubscribe();
      grantParentAccess();
      expect(events).toEqual([true, false]);
      expect(hasParentAccess()).toBe(true);
    });
  });

  // ================= 11: Closure of Psychological Scoring & Pseudo-Inference =================
  describe('SEC-07: Psychological Scoring & Diagnostic Inference Closure', () => {
    it('Weekly metrics sets emotionalStabilityScore to 0 and removes arbitrary score grading', () => {
      const metrics = calculateWeeklyMetrics({
        todayWeather: {
          id: 'w1',
          timestamp: new Date().toISOString(),
          primary: 'sunny',
          intensity: 2,
          bodySensations: ['胸口松松的'],
          calmingMethod: '深呼吸'
        },
        weatherHistory: [],
        parentObservations: [],
        completedLeaves: ['leaf-1', 'leaf-2'],
        medals: [],
        hugCount: 3
      });

      expect(metrics.emotionalStabilityScore).toBe(0);
    });

    it('generateLocalWeeklyReport produces objective factual observations without diagnostic scores', () => {
      const report = generateLocalWeeklyReport({
        todayWeather: null,
        weatherHistory: [],
        parentObservations: [],
        completedLeaves: [],
        medals: [],
        hugCount: 0
      });

      expect(report.executiveSummary).toContain('客观呈现');
      expect(report.executiveSummary).not.toContain('心理评分');
      expect(report.emotionalStabilityScore).toBe(0);
    });
  });
});
