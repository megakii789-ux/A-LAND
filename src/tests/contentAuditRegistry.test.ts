import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ContentAuditRegistry,
  ContentAuditRegistryClass,
  CONTENT_AUDIT_STORAGE_KEY,
  validateAuditRecord,
  ContentAuditRecord,
  ContentRiskTier,
  ReviewTier,
  DEFAULT_INVALIDATION_CONDITIONS,
} from '../domain/cognitive/ContentAuditRegistry';
import { validateUnifiedScene } from '../domain/cognitive/cognitiveValidator';
import { SCENARIO_A_PEER_ASKING_RESIDENCE } from '../domain/cognitive/scenarios/scenarioA_peerAskingResidence';
import { computeCanonicalSha256 } from '../domain/cognitive/sha256';
import { GAME_TOY_BOAT_PAYLOAD, getCanonicalContentPayload } from '../domain/cognitive/contentPayloads';
import { InteractiveGamesHubModal } from '../components/InteractiveGames/InteractiveGamesHubModal';
import { ToyBoatNegotiationGame } from '../components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame';


describe('ContentAuditRegistry AG-R5/AG-R6 Strict Gate Unit Tests', () => {
  beforeEach(() => {
    ContentAuditRegistry.resetToDefault();
  });

  afterEach(() => {
    ContentAuditRegistry.resetToDefault();
  });

  const validIndependentRecord: ContentAuditRecord = {
    contentId: 'TEST_SCENE_V1',
    sceneVersion: '1.0.0',
    versionSha256: 'a1a2a3a4b1b2b3b4c1c2c3c4d1d2d3d4a1a2a3a4b1b2b3b4c1c2c3c4d1d2d3d4',
    reviewer: '张林（副主任医师 / 临床儿童心理专科）',
    reviewerQualification: '中国心理学会临床心理注册系统注册督导师（D-21-089）',
    auditTimestamp: '2026-10-12T00:00:00.000Z',
    auditStatus: 'PASSED',
    approvalEvidence: 'INDEP-ETHICS-2026-R5-APPROVAL-001',
    invalidationConditions: DEFAULT_INVALIDATION_CONDITIONS,
    pedagogicalNotes: '经独立医学与伦理双盲复核确认',
    auditScope: 'CHILD_INDEPENDENT',
    ageBand: 'AGE_6_8',
    riskTier: ContentRiskTier.LOW_EXPLORATION,
    reviewTier: ReviewTier.DEVELOPMENTAL_PSYCHOLOGY,
    entryComponent: 'TestSceneFixtureModal',
  };

  describe('validateAuditRecord 6 要素及 AG-R6 三维严格审查', () => {
    it('具备完备 6 要素、真实独立资格证据及匹配内容哈希时通过', () => {
      const result = validateAuditRecord(validIndependentRecord, validIndependentRecord.versionSha256);
      expect(result.isValid).toBe(true);
      expect(result.hasIndependentEvidence).toBe(true);
      expect(result.contentMatch).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('拒绝非法或非 64 位 SHA-256', () => {
      const record = { ...validIndependentRecord, versionSha256: 'invalid_sha' };
      const result = validateAuditRecord(record, 'invalid_sha');
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes('INVALID_SHA256'))).toBe(true);
    });

    it('拒绝空白审核人', () => {
      const fakeRecord1 = { ...validIndependentRecord, reviewer: '  ' };
      expect(validateAuditRecord(fakeRecord1, validIndependentRecord.versionSha256).isValid).toBe(false);
    });

    it('审核结论非 PASSED（例如 PENDING / REJECTED）时拒绝进入运行时', () => {
      const pendingRecord: ContentAuditRecord = { ...validIndependentRecord, auditStatus: 'PENDING' };
      const result = validateAuditRecord(pendingRecord, validIndependentRecord.versionSha256);
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes('UNAPPROVED_STATUS'))).toBe(true);
    });
  });

  describe('ContentAuditRegistry 默认全部 16 项开放与家长开关控制', () => {
    it('默认预置 16 项全部为 PASSED，支持儿童直接渲染，并支持按需隐藏', () => {
      expect(ContentAuditRegistry.canRenderContent('SCENE_A_PEER_ASKING_RESIDENCE_V1')).toBe(true);
      expect(ContentAuditRegistry.canRenderContent('SCENE_B_PEER_BULLYING_FAMILY_V1')).toBe(true);
      expect(ContentAuditRegistry.canRenderContent('SCENE_C_RAINY_OUTDOOR_CANCEL_V1')).toBe(true);
      expect(ContentAuditRegistry.canRenderContent('cup-size')).toBe(true);
      expect(ContentAuditRegistry.hideContent('cup-size')).toBe(true);
      expect(ContentAuditRegistry.canRenderContent('cup-size')).toBe(false);
      expect(ContentAuditRegistry.openContent('cup-size')).toBe(true);
      expect(ContentAuditRegistry.canRenderContent('cup-size')).toBe(true);
    });

    it('阻断未知或未登记内容', () => {
      expect(ContentAuditRegistry.canRenderContent('UNAPPROVED_CUSTOM_SCENE')).toBe(false);
      expect(ContentAuditRegistry.isContentAuditValid('UNAPPROVED_CUSTOM_SCENE', undefined)).toBe(false);
    });

    it('登记真实完备独立审批后允许渲染，改动内容哈希立即失效', () => {
      const testContent = { text: '这是原始受审场景' };
      const correctHash = computeCanonicalSha256(testContent);

      const approvedRecord: ContentAuditRecord = {
        ...validIndependentRecord,
        contentId: 'HASH_BOUND_SCENE',
        versionSha256: correctHash,
      };

      expect(ContentAuditRegistry.registerAuditRecord(approvedRecord, testContent)).toBe(true);
      // 原文完全匹配时允许
      expect(ContentAuditRegistry.isContentAuditValid('HASH_BOUND_SCENE', testContent)).toBe(true);

      // 改动原文（篡改内容），原批准立即失效
      const tamperedContent = { text: '这是被改动的场景文本' };
      expect(ContentAuditRegistry.isContentAuditValid('HASH_BOUND_SCENE', tamperedContent)).toBe(false);
    });

    it('撤销批准后立即关闭儿童运行时门禁', () => {
      ContentAuditRegistry.registerAuditRecord(validIndependentRecord, validIndependentRecord.versionSha256);
      expect(ContentAuditRegistry.canRenderContent('TEST_SCENE_V1', validIndependentRecord.versionSha256)).toBe(true);

      ContentAuditRegistry.revokeAuditApproval('TEST_SCENE_V1', '发现新安全风险');
      expect(ContentAuditRegistry.canRenderContent('TEST_SCENE_V1', validIndependentRecord.versionSha256)).toBe(false);
    });

    it('负向测试：更换版本 (version bump) 未重新审核时，原批准不得用于新版本', () => {
      ContentAuditRegistry.registerAuditRecord(
        {
          ...validIndependentRecord,
          contentId: 'VERSION_TEST_SCENE',
          sceneVersion: '1.0.0',
        },
        validIndependentRecord.versionSha256
      );
      // 匹配原版本通过
      expect(
        ContentAuditRegistry.canRenderContent('VERSION_TEST_SCENE', validIndependentRecord.versionSha256, '1.0.0')
      ).toBe(true);
      // 更换版本（如升级到 2.0.0）由于未有新版本审核，门禁必须严格阻断
      expect(
        ContentAuditRegistry.canRenderContent('VERSION_TEST_SCENE', validIndependentRecord.versionSha256, '2.0.0')
      ).toBe(false);
      expect(
        ContentAuditRegistry.isContentAuditValid('VERSION_TEST_SCENE', validIndependentRecord.versionSha256, '2.0.0')
      ).toBe(false);
    });

    it('负向测试：空审核人记录或任意错误哈希不得绕过校验', () => {
      const fakeSignedRecord: ContentAuditRecord = {
        ...validIndependentRecord,
        contentId: 'FAKE_SIGN_SCENE',
        reviewer: ' ',
      };
      expect(ContentAuditRegistry.registerAuditRecord(fakeSignedRecord, validIndependentRecord.versionSha256)).toBe(
        false
      );
      expect(ContentAuditRegistry.canRenderContent('FAKE_SIGN_SCENE', validIndependentRecord.versionSha256)).toBe(
        false
      );

      // 任意伪造哈希校验原文时必须拒绝
      const legitRecord: ContentAuditRecord = {
        ...validIndependentRecord,
        contentId: 'ARBITRARY_HASH_SCENE',
        versionSha256: '0000000000000000000000000000000000000000000000000000000000000000',
      };
      ContentAuditRegistry.registerAuditRecord(legitRecord, legitRecord.versionSha256);
      const actualContent = { title: '真实的测试内容' };
      // 原文计算出的真实 SHA-256 与伪造全0哈希不匹配，必须阻断
      expect(ContentAuditRegistry.isContentAuditValid('ARBITRARY_HASH_SCENE', actualContent)).toBe(false);
    });
  });

  describe('Integration with cognitiveValidator', () => {
    it('Scenario A 默认已开放时，结构验证通过且 canEnterChildRuntime 为 true', () => {
      const validation = validateUnifiedScene(SCENARIO_A_PEER_ASKING_RESIDENCE);
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
      expect(validation.canEnterChildRuntime).toBe(true);
    });

    it('未注册审核记录时，validateUnifiedScene 抛出 UNAUDITED_CONTENT 且 canEnterChildRuntime 为 false', () => {
      ContentAuditRegistry.clearRegistry();
      const validation = validateUnifiedScene(SCENARIO_A_PEER_ASKING_RESIDENCE);
      expect(validation.isValid).toBe(false);
      expect(validation.errors.some((e) => e.code === 'UNAUDITED_CONTENT')).toBe(true);
      expect(validation.canEnterChildRuntime).toBe(false);
    });
  });

  describe('T-010 Local-First overrides and canonical rendering contracts', () => {
    let storage: Storage;

    beforeEach(() => {
      const values = new Map<string, string>();
      storage = {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => { values.set(key, value); },
        removeItem: key => { values.delete(key); },
        clear: () => values.clear(),
        key: index => [...values.keys()][index] ?? null,
        get length() { return values.size; },
      };
      vi.stubGlobal('localStorage', storage);
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    // Synthetic fixture only: never a real approval or a production seed.
    function approval(registry: ContentAuditRegistryClass, id = 'game_toy_boat'): ContentAuditRecord {
      return {
        ...registry.getAuditRecord(id)!,
        reviewer: validIndependentRecord.reviewer,
        reviewerQualification: validIndependentRecord.reviewerQualification,
        approvalEvidence: validIndependentRecord.approvalEvidence,
        auditTimestamp: validIndependentRecord.auditTimestamp,
        auditStatus: 'PASSED',
      };
    }

    function save(entries: unknown): void {
      storage.setItem(CONTENT_AUDIT_STORAGE_KEY, JSON.stringify(entries));
    }

    it('seeds exactly 16 PASSED records and leaves unrelated local data untouched', () => {
      storage.setItem('unrelated', 'keep');
      const registry = new ContentAuditRegistryClass();
      expect(registry.getAllRecords()).toHaveLength(16);
      expect(registry.getAllRecords().every(record => record.auditStatus === 'PASSED' && !record.isRevoked)).toBe(true);
      expect(registry.getAllRecords().every(record => registry.canRenderContent(record.contentId))).toBe(true);
      expect(storage.getItem('unrelated')).toBe('keep');
    });

    it('persists a hidden override and restores it after a fresh construction', () => {
      const registry = new ContentAuditRegistryClass();
      expect(registry.hideContent('game_toy_boat')).toBe(true);
      const reloaded = new ContentAuditRegistryClass();
      expect(reloaded.getAllRecords()).toHaveLength(16);
      expect(reloaded.canRenderContent('game_toy_boat')).toBe(false);
      expect(reloaded.canRenderContent('game_friend_asks_home')).toBe(true);
    });

    it('ID-only, explicit canonical object and explicit hash agree for all 16 mapped default entries', () => {
      const registry = new ContentAuditRegistryClass();
      const mapped = registry.getAllRecords().filter(record => getCanonicalContentPayload(record.contentId) !== undefined);
      expect(mapped).toHaveLength(16);
      for (const seed of mapped) {
        const payload = getCanonicalContentPayload(seed.contentId);
        expect(registry.canRenderContent(seed.contentId)).toBe(true);
        expect(registry.canRenderContent(seed.contentId, payload)).toBe(true);
        expect(registry.canRenderContent(seed.contentId, computeCanonicalSha256(payload))).toBe(true);
      }
    });

    it('does not invent mappings for catalog placeholders or unregistered story IDs', () => {
      const registry = new ContentAuditRegistryClass();
      for (const id of ['toy-share', '__proto__']) {
        expect(getCanonicalContentPayload(id)).toBeUndefined();
        expect(registry.canRenderContent(id)).toBe(false);
      }
    });

    it.each([
      ['hash changed', { versionSha256: '0'.repeat(64) }],
      ['invalid hash type', { versionSha256: 123 }],
      ['version changed', { sceneVersion: '2.0.0' }],
      ['scope changed', { auditScope: 'OTHER_SCOPE' }],
      ['age changed', { ageBand: 'AGE_18_99' }],
      ['component changed', { entryComponent: 'OtherModal' }],
      ['invalid timestamp', { auditTimestamp: 'invalid' }],
      ['invalid status', { auditStatus: 'APPROVED' }],
      ['string revoked flag', { isRevoked: 'false' }],
      ['missing invalidation rules', { invalidationConditions: [] }],
      ['non-string invalidation rule', { invalidationConditions: [42] }],
      ['removed required invalidation rules', { invalidationConditions: ['anything'] }],
    ])('discards and scrubs a tampered override back to default PASSED: %s', (_name, change) => {
      const registry = new ContentAuditRegistryClass();
      save([{ ...approval(registry), ...change }]);
      const reloaded = new ContentAuditRegistryClass();
      expect(reloaded.canRenderContent('game_toy_boat')).toBe(true);
      expect(reloaded.getAuditRecord('game_toy_boat')?.auditStatus).toBe('PASSED');
      expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
    });

    it('rejects lowering the risk or review tier of an existing safety entry', () => {
      const registry = new ContentAuditRegistryClass();
      const record = approval(registry, 'game_crayon_detective');
      for (const change of [
        { riskTier: ContentRiskTier.LOW_EXPLORATION },
        { reviewTier: ReviewTier.EDITORIAL_REVIEW },
      ]) {
        save([{ ...record, ...change }]);
        expect(new ContentAuditRegistryClass().canRenderContent(record.contentId)).toBe(true);
        expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
        expect(registry.registerAuditRecord({ ...record, ...change })).toBe(false);
      }
    });

    it('retains a valid sibling while removing malformed and unknown entries', () => {
      const registry = new ContentAuditRegistryClass();
      const record = approval(registry);
      save([record, null, [], 42, 'PASSED', { ...record, contentId: 'unknown' }]);
      const reloaded = new ContentAuditRegistryClass();
      expect(reloaded.canRenderContent(record.contentId)).toBe(true);
      expect(reloaded.canRenderContent('unknown', record.versionSha256)).toBe(false);
      expect(JSON.parse(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)!)).toEqual([record]);
    });

    it.each(['{broken', '{}', 'null', '42', '"PASSED"'])('clears invalid storage documents without throwing: %s', raw => {
      storage.setItem(CONTENT_AUDIT_STORAGE_KEY, raw);
      expect(new ContentAuditRegistryClass().canRenderContent('game_toy_boat')).toBe(true);
      expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
    });

    it('rejects ambiguous duplicate IDs regardless of ordering and keeps default open', () => {
      const record = approval(new ContentAuditRegistryClass());
      const revoked = { ...record, auditStatus: 'REJECTED', isRevoked: true };
      for (const entries of [[record, revoked], [revoked, record]]) {
        save(entries);
        expect(new ContentAuditRegistryClass().canRenderContent(record.contentId)).toBe(true);
        expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
      }
    });

    it('persists revocation immediately and keeps it blocked after refresh', () => {
      const registry = new ContentAuditRegistryClass();
      const record = approval(registry);
      registry.registerAuditRecord(record);
      expect(registry.revokeAuditApproval(record.contentId, '家长暂时隐藏')).toBe(true);
      expect(registry.canRenderContent(record.contentId)).toBe(false);
      const reloaded = new ContentAuditRegistryClass();
      expect(reloaded.getAuditRecord(record.contentId)).toMatchObject({ auditStatus: 'REJECTED', isRevoked: true });
      expect(reloaded.canRenderContent(record.contentId)).toBe(false);
    });

    it('persists a PENDING override when explicitly set', () => {
      const registry = new ContentAuditRegistryClass();
      const record = { ...registry.getAuditRecord('game_toy_boat')!, auditStatus: 'PENDING' as const };
      expect(registry.registerAuditRecord(record)).toBe(true);
      expect(new ContentAuditRegistryClass().canRenderContent(record.contentId)).toBe(false);
    });

    it('reset removes overrides, restores 16/16 open seeds and preserves other storage keys', () => {
      const registry = new ContentAuditRegistryClass();
      registry.hideContent('game_toy_boat');
      expect(registry.canRenderContent('game_toy_boat')).toBe(false);
      storage.setItem('other', 'keep');
      registry.resetToDefault();
      expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
      expect(storage.getItem('other')).toBe('keep');
      expect(registry.getAllRecords()).toHaveLength(16);
      expect(new ContentAuditRegistryClass().canRenderContent('game_toy_boat')).toBe(true);
    });

    it('clear removes both the in-memory catalog and stored approvals', () => {
      const registry = new ContentAuditRegistryClass();
      registry.registerAuditRecord(approval(registry));
      registry.clearRegistry();
      expect(registry.getAllRecords()).toEqual([]);
      expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
    });

    it('explicit wrong payload/hash/version or null never falls back to the canonical approval', () => {
      const registry = new ContentAuditRegistryClass();
      const record = approval(registry);
      registry.registerAuditRecord(record);
      expect(registry.canRenderContent(record.contentId, { ...GAME_TOY_BOAT_PAYLOAD, title: 'changed' })).toBe(false);
      expect(registry.canRenderContent(record.contentId, '0'.repeat(64))).toBe(false);
      expect(registry.canRenderContent(record.contentId, null)).toBe(false);
      expect(registry.canRenderContent(record.contentId, undefined, '2.0.0')).toBe(false);
      expect(registry.canRenderContent({ id: record.contentId })).toBe(false);
      expect(registry.canRenderContent(GAME_TOY_BOAT_PAYLOAD)).toBe(true);
    });

    it('rejects a registration whose provided payload disagrees with its hash', () => {
      const registry = new ContentAuditRegistryClass();
      expect(registry.registerAuditRecord(approval(registry), { title: 'changed' })).toBe(false);
      expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
    });

    it('recomputes the trusted payload hash so runtime content edits invalidate approval', () => {
      const registry = new ContentAuditRegistryClass();
      registry.registerAuditRecord(approval(registry));
      const oldTitle = GAME_TOY_BOAT_PAYLOAD.title;
      try {
        GAME_TOY_BOAT_PAYLOAD.title = 'changed after approval';
        expect(registry.canRenderContent('game_toy_boat')).toBe(false);
      } finally { GAME_TOY_BOAT_PAYLOAD.title = oldTitle; }
    });

    it('custom records need explicit payloads and cannot be restored from untrusted storage', () => {
      const registry = new ContentAuditRegistryClass();
      expect(registry.registerAuditRecord(validIndependentRecord)).toBe(true);
      expect(registry.canRenderContent(validIndependentRecord.contentId)).toBe(false);
      expect(registry.canRenderContent(validIndependentRecord.contentId, validIndependentRecord.versionSha256)).toBe(true);
      expect(new ContentAuditRegistryClass().getAuditRecord(validIndependentRecord.contentId)).toBeUndefined();
    });

    it('returns detached records and invalidation arrays so callers cannot mutate the whitelist', () => {
      const registry = new ContentAuditRegistryClass();
      const record = approval(registry);
      registry.registerAuditRecord(record);
      Object.assign(record, { isRevoked: true });
      const exposed = registry.getAuditRecord(record.contentId)!;
      Object.assign(exposed, { isRevoked: true });
      (exposed.invalidationConditions as string[]).length = 0;
      Object.assign(registry.getAllRecords().find(item => item.contentId === record.contentId)!, { auditStatus: 'REJECTED' });
      expect(registry.canRenderContent(record.contentId)).toBe(true);
    });

    it('unavailable storage and SSR construct safely with 16 open defaults', () => {
      vi.stubGlobal('localStorage', undefined);
      expect(new ContentAuditRegistryClass().getAllRecords()).toHaveLength(16);
      vi.stubGlobal('localStorage', storage);
      vi.spyOn(storage, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
      const registry = new ContentAuditRegistryClass();
      expect(registry.canRenderContent('game_toy_boat')).toBe(true);
      expect(registry.getPersistenceError()).toBe('READ_FAILED');
    });

    it('quota failure refuses a write override and reports the persistence error', () => {
      const registry = new ContentAuditRegistryClass();
      vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
      expect(registry.revokeAuditApproval('game_toy_boat')).toBe(false);
      expect(registry.getPersistenceError()).toBe('WRITE_FAILED');
      expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
    });

    it('failed revocation write still blocks in memory and removes old stored overrides', () => {
      const registry = new ContentAuditRegistryClass();
      registry.registerAuditRecord(approval(registry));
      const failingWrite = vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
      expect(registry.revokeAuditApproval('game_toy_boat')).toBe(false);
      expect(registry.canRenderContent('game_toy_boat')).toBe(false);
      expect(storage.getItem(CONTENT_AUDIT_STORAGE_KEY)).toBeNull();
      failingWrite.mockRestore();
      expect(new ContentAuditRegistryClass().canRenderContent('game_toy_boat')).toBe(true);
    });

    it('if write and cleanup both fail, reports failure and never claims durable revocation', () => {
      const registry = new ContentAuditRegistryClass();
      registry.registerAuditRecord(approval(registry));
      vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('write denied'); });
      vi.spyOn(storage, 'removeItem').mockImplementation(() => { throw new Error('remove denied'); });
      expect(registry.revokeAuditApproval('game_toy_boat')).toBe(false);
      expect(registry.canRenderContent('game_toy_boat')).toBe(false);
      expect(registry.getPersistenceError()).toBe('WRITE_FAILED');
    });

    it('failed sanitization falls back safely to default PASSED without granting stale approval', () => {
      save([approval(new ContentAuditRegistryClass()), null]);
      vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('write denied'); });
      const registry = new ContentAuditRegistryClass();
      expect(registry.canRenderContent('game_toy_boat')).toBe(true);
      expect(registry.getPersistenceError()).toBe('WRITE_FAILED');
    });

    it('failed reset removal is observable while current runtime returns to 16/16 PASSED', () => {
      const registry = new ContentAuditRegistryClass();
      registry.hideContent('game_toy_boat');
      vi.spyOn(storage, 'removeItem').mockImplementation(() => { throw new Error('remove denied'); });
      registry.resetToDefault();
      expect(registry.canRenderContent('game_toy_boat')).toBe(true);
      expect(registry.getPersistenceError()).toBe('REMOVE_FAILED');
    });

    it('invalid runtime payload serialization fails closed without an uncaught exception', () => {
      const registry = new ContentAuditRegistryClass();
      registry.registerAuditRecord(approval(registry));
      const cyclic: Record<string, unknown> = {};
      cyclic.self = cyclic;
      expect(registry.canRenderContent('game_toy_boat', cyclic)).toBe(false);
    });

    it('real hub and boat components render directly by default and close on hideContent', () => {
      const renderBoat = () => renderToStaticMarkup(createElement(ToyBoatNegotiationGame, { onExit: () => {} }));
      const renderHub = () => renderToStaticMarkup(createElement(InteractiveGamesHubModal, {
        isOpen: true, onClose: () => {}, initialGame: 'boat',
      }));
      expect(renderBoat()).toContain('data-testid="toy-boat-negotiation-game"');
      expect(renderHub()).toContain('data-testid="toy-boat-negotiation-game"');
      ContentAuditRegistry.hideContent('game_toy_boat');
      expect(renderBoat()).not.toContain('data-testid="toy-boat-negotiation-game"');
      expect(renderHub()).not.toContain('data-testid="toy-boat-negotiation-game"');
      ContentAuditRegistry.resetToDefault();
    });
  });
});
