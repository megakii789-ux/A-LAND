import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import {
  ContentAuditRegistryClass, ContentAuditRegistry, CONTENT_AUDIT_STORAGE_KEY,
  CONTENT_AUDIT_TRAIL_STORAGE_KEY, type ContentAuditRecord, type ContentAuditTrailEntry,
} from '../domain/cognitive/ContentAuditRegistry';
import { canonicalJsonStringify } from '../domain/cognitive/sha256';
import { ContentAuditConsole } from '../components/ParentCoach/ContentAuditConsole';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';

// Synthetic fixtures only. No actual professional identity or real approval is represented.
const actor = { reviewerName: '合成审核夹具甲', reviewerCredentialId: '注册心理凭证 PSY-2026-015' };
const revoker = { reviewerName: '合成监护人乙', reviewerCredentialId: 'GUARDIAN-015' };
const reason = '合成测试：核验儿童安全边界';
let values: Map<string, string>;
let storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
let registry: ContentAuditRegistryClass;
const approval = (id = 'game_toy_boat'): ContentAuditRecord => ({
  ...registry.getAuditRecord(id)!, reviewer: actor.reviewerName, reviewerQualification: actor.reviewerCredentialId,
  approvalEvidence: 'INDEP-ETHICS-2026-015', auditTimestamp: '2026-11-12T00:00:00.000Z',
  auditStatus: 'PASSED', isRevoked: false, pedagogicalNotes: reason,
});
const readDocument = () => JSON.parse(values.get(CONTENT_AUDIT_TRAIL_STORAGE_KEY)!);
function alterDocument(change: (document: ReturnType<typeof readDocument>) => void) {
  const document = readDocument(); change(document);
  values.set(CONTENT_AUDIT_TRAIL_STORAGE_KEY, JSON.stringify(document));
}

beforeEach(() => {
  values = new Map();
  storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); },
  };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Network forbidden'); }));
  registry = new ContentAuditRegistryClass();
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});

describe('T-015 audit trail lifecycle, storage and integrity', () => {
  it('starts empty with 16 open seeds and creates no storage until a parent toggles content', () => {
    expect(registry.getAuditTrail()).toEqual([]);
    expect(registry.verifyAuditTrailIntegrity()).toEqual({ isValid: true, totalEntries: 0, corruptedCount: 0 });
    expect(registry.getAllRecords()).toHaveLength(16);
    expect(registry.getAllRecords().every(r => registry.canRenderContent(r.contentId))).toBe(true);
    expect(values.size).toBe(0);
  });

  it('automatically records approve, revoke by a different actor, reapprove and reject', () => {
    expect(registry.approveAuditOverride(approval())).toBe(true);
    const first = registry.getAuditTrail()[0];
    expect(first).toMatchObject({ targetContentId: 'game_toy_boat', action: 'APPROVE', ...actor,
      reason, riskTier: 'LOW_EXPLORATION', sequence: 1, previousDigest: null, relatedApprovalAuditId: null });
    expect(registry.canRenderContent('game_toy_boat')).toBe(true);
    expect(registry.revokeAuditApproval('game_toy_boat', '合成撤销理由', revoker)).toBe(true);
    expect(registry.getAuditTrail()[1]).toMatchObject({ action: 'REVOKE', ...revoker,
      relatedApprovalAuditId: first.auditId, previousDigest: first.signatureDigest });
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(registry.approveAuditOverride(approval())).toBe(true);
    expect(registry.rejectAuditOverride('game_toy_boat', actor, '合成拒绝理由')).toBe(true);
    expect(registry.getAuditTrail().map(e => e.action)).toEqual(['APPROVE', 'REVOKE', 'APPROVE', 'REJECT']);
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(registry.verifyAuditTrailIntegrity()).toEqual({ isValid: true, totalEntries: 4, corruptedCount: 0 });
  });

  it('uses unique event IDs even with an identical wall-clock timestamp', () => {
    vi.spyOn(Date, 'now').mockReturnValue(42);
    registry.approveAuditOverride(approval()); registry.approveAuditOverride(approval());
    expect(new Set(registry.getAuditTrail().map(e => e.auditId)).size).toBe(2);
  });

  it('links a revocation to the most recent approval and preserves all earlier decisions', () => {
    registry.approveAuditOverride(approval()); registry.revokeAuditApproval('game_toy_boat', reason, actor);
    registry.approveAuditOverride(approval()); registry.revokeAuditApproval('game_toy_boat', reason, revoker);
    const entries = registry.getAuditTrail();
    expect(entries[3].relatedApprovalAuditId).toBe(entries[2].auditId);
    expect(entries[1].relatedApprovalAuditId).toBe(entries[0].auditId);
  });

  it.each([
    ['courage-house', 'MEDIUM_PEER_FAMILY'], ['game_crayon_detective', 'HIGH_CRISIS_SAFETY'],
  ])('maps catalog risk names explicitly without changing existing enums: %s', (id, risk) => {
    registry.rejectAuditOverride(id, actor, reason);
    expect(registry.getAuditTrail()[0].riskTier).toBe(risk);
  });

  it('cold-starts from persisted entries and retains a revoked blocking record', () => {
    registry.approveAuditOverride(approval()); registry.revokeAuditApproval('game_toy_boat', reason, revoker);
    const restored = new ContentAuditRegistryClass();
    expect(restored.getAuditTrail()).toEqual(registry.getAuditTrail());
    expect(restored.canRenderContent('game_toy_boat')).toBe(false);
    expect(restored.verifyAuditTrailIntegrity().isValid).toBe(true);
    expect(readDocument().pendingEntry).toBeNull();
  });

  it('queries by content and returns detached entries', () => {
    registry.approveAuditOverride(approval()); registry.rejectAuditOverride('cup-size', actor, reason);
    const entries = registry.getAuditTrail('cup-size');
    expect(entries).toHaveLength(1); entries[0].reason = 'caller mutation'; entries.length = 0;
    expect(registry.getAuditTrail('cup-size')[0].reason).toBe(reason);
    expect(registry.getAuditTrail('unknown')).toEqual([]);
  });

  it.each(['reason', 'reviewerName', 'reviewerCredentialId', 'auditId', 'targetContentId', 'action',
    'timestamp', 'riskTier', 'signatureDigest', 'recordDigest', 'previousDigest', 'relatedApprovalAuditId', 'sequence'])
  ('detects tampering of %s and blocks the whitelist, retaining original corrupt bytes', field => {
    registry.approveAuditOverride(approval());
    alterDocument(doc => { doc.entries[0][field] = field === 'sequence' ? 900 : 'tampered'; });
    const raw = values.get(CONTENT_AUDIT_TRAIL_STORAGE_KEY);
    expect(registry.verifyAuditTrailIntegrity().isValid).toBe(false);
    expect(registry.verifyAuditTrailIntegrity().corruptedCount).toBeGreaterThan(0);
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(new ContentAuditRegistryClass().canRenderContent('game_toy_boat')).toBe(false);
    expect(values.get(CONTENT_AUDIT_TRAIL_STORAGE_KEY)).toBe(raw);
    expect(JSON.parse(registry.exportAuditTrailJson()).rawStorage).toBe(raw);
  });

  it.each(['reorder', 'delete-middle', 'delete-tail', 'duplicate', 'unknown-field', 'malformed-entry'])
  ('detects structural change: %s', change => {
    registry.approveAuditOverride(approval()); registry.revokeAuditApproval('game_toy_boat', reason, actor);
    registry.approveAuditOverride(approval());
    alterDocument(doc => {
      if (change === 'reorder') doc.entries.reverse();
      if (change === 'delete-middle') doc.entries.splice(1, 1);
      if (change === 'delete-tail') doc.entries.pop();
      if (change === 'duplicate') doc.entries.push(doc.entries[0]);
      if (change === 'unknown-field') doc.entries[0].privateChildData = 'not allowed';
      if (change === 'malformed-entry') doc.entries[0] = null;
    });
    expect(registry.verifyAuditTrailIntegrity().isValid).toBe(false);
  });

  it.each(['{broken', '{}', '[]', 'null', '42'])('does not overwrite malformed trail documents: %s', raw => {
    values.set(CONTENT_AUDIT_TRAIL_STORAGE_KEY, raw);
    registry = new ContentAuditRegistryClass();
    expect(registry.verifyAuditTrailIntegrity().isValid).toBe(false);
    expect(registry.approveAuditOverride(approval())).toBe(false);
    expect(values.get(CONTENT_AUDIT_TRAIL_STORAGE_KEY)).toBe(raw);
  });

  it('exports a versioned machine-readable document whose digest independently matches node crypto', () => {
    registry.approveAuditOverride(approval());
    const exported = JSON.parse(registry.exportAuditTrailJson());
    expect(exported).toMatchObject({ format: 'a-land-content-audit-trail', schemaVersion: 1,
      trustLevel: 'LOCAL_INTEGRITY_ONLY_NOT_AUTHENTICATED', integrity: { isValid: true, totalEntries: 1 } });
    const { signatureDigest, ...fields } = exported.entries[0];
    const independent = createHash('sha256').update(canonicalJsonStringify({ schemaVersion: 1, ...fields })).digest('hex');
    expect(signatureDigest).toBe(independent);
    expect(exported.headDigest).toBe(signatureDigest);
    expect(exported.rawStorage).toBeUndefined();
  });

  it('never lets stored extra root fields forge export trust or verification metadata', () => {
    registry.approveAuditOverride(approval());
    alterDocument(doc => { doc.trustLevel = 'AUTHENTICATED'; doc.integrity = { isValid: true }; });
    const exported = JSON.parse(registry.exportAuditTrailJson());
    expect(exported.integrity.isValid).toBe(false);
    expect(exported.trustLevel).toBe('LOCAL_INTEGRITY_ONLY_NOT_AUTHENTICATED');
    expect(exported.rawStorage).toContain('AUTHENTICATED');
  });

  it('direct append never grants approval when rejected/unknown IDs or empty identity are refused', () => {
    expect(registry.rejectAuditOverride('game_toy_boat', actor, reason)).toBe(true);
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(registry.appendAuditTrailEntry({ ...actor, targetContentId: 'game_toy_boat', action: 'APPROVE', reason })).toBe(true);
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(registry.appendAuditTrailEntry({ ...actor, targetContentId: 'unknown', action: 'APPROVE', reason })).toBe(false);
    expect(registry.appendAuditTrailEntry({ ...actor, reviewerName: ' ', targetContentId: 'cup-size', action: 'REJECT', reason })).toBe(false);
    expect(registry.getAuditTrail()).toHaveLength(2);
  });

  it('rejects empty reviewer credential without leaving an event', () => {
    expect(registry.approveAuditOverride({ ...approval(), reviewer: ' ' })).toBe(false);
    expect(registry.getAuditTrail()).toEqual([]);
  });

  it('legacy approvals are not backfilled with fabricated signatures', () => {
    values.set(CONTENT_AUDIT_STORAGE_KEY, JSON.stringify([approval()]));
    registry = new ContentAuditRegistryClass();
    expect(registry.getAuditTrail()).toEqual([]);
    registry.revokeAuditApproval('game_toy_boat', reason);
    expect(registry.getAuditTrail()[0]).toMatchObject({ relatedApprovalAuditId: null,
      reviewerCredentialId: 'REG-FAMILY-001' });
  });

  it('reset clears trail/overrides, keeps unrelated storage, and restores 16/16 open defaults', () => {
    values.set('other', 'preserved'); registry.hideContent('game_toy_boat');
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(registry.resetToDefault()).toBe(true);
    expect(registry.getAuditTrail()).toEqual([]);
    expect(values.get('other')).toBe('preserved');
    expect(new ContentAuditRegistryClass().canRenderContent('game_toy_boat')).toBe(true);
  });

  it('record API tracks revocation when changed from passed to pending', () => {
    const pending = { ...registry.getAuditRecord('game_toy_boat')!, auditStatus: 'PENDING' as const };
    registry.approveAuditOverride(approval()); registry.registerAuditRecord(pending);
    expect(registry.getAuditTrail().map(e => e.action)).toEqual(['APPROVE', 'REVOKE']);
  });

  it('detects a stale writer without overwriting another instance history', () => {
    const stale = new ContentAuditRegistryClass();
    registry.approveAuditOverride(approval());
    expect(stale.approveAuditOverride(approval('cup-size'))).toBe(false);
    expect(stale.getAuditTrailError()).toBe('STALE_STORAGE');
    expect(registry.getAuditTrail()).toHaveLength(1);
  });

  it.each([1, 2, 3])('fails closed across interrupted journal/projection/commit write %i', failAt => {
    expect(registry.hideContent('game_toy_boat')).toBe(true);
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    let count = 0;
    const original = storage.setItem;
    vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
      if (++count === failAt) throw new Error('quota fault');
      original(key, value);
    });
    expect(registry.approveAuditOverride(approval())).toBe(false);
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(registry.getPersistenceError()).toBe('WRITE_FAILED');
    expect(new ContentAuditRegistryClass().canRenderContent('game_toy_boat')).toBe(false);
    if (failAt > 1) {
      expect(registry.verifyAuditTrailIntegrity().isValid).toBe(false);
      expect(JSON.parse(registry.exportAuditTrailJson()).pendingEntry.action).toBe('APPROVE');
    }
  });

  it('failed revocation write keeps item hidden in memory without claiming durable commit', () => {
    vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(registry.revokeAuditApproval('game_toy_boat', reason, revoker)).toBe(false);
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(registry.getAuditTrail()).toHaveLength(0);
  });

  it('rejects override when storage reads fail and exposes read failure', () => {
    vi.spyOn(storage, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    const blocked = new ContentAuditRegistryClass();
    expect(blocked.getPersistenceError()).toBe('READ_FAILED');
    expect(blocked.verifyAuditTrailIntegrity().isValid).toBe(false);
    expect(blocked.approveAuditOverride(approval())).toBe(false);
  });

  it('documents local-only limitation: a complete older valid snapshot is not externally detectable', () => {
    registry.approveAuditOverride(approval());
    const oldSnapshot = values.get(CONTENT_AUDIT_TRAIL_STORAGE_KEY)!;
    registry.revokeAuditApproval('game_toy_boat', reason, actor);
    values.set(CONTENT_AUDIT_TRAIL_STORAGE_KEY, oldSnapshot);
    expect(registry.verifyAuditTrailIntegrity().isValid).toBe(true);
    expect(new ContentAuditRegistryClass().canRenderContent('game_toy_boat')).toBe(false);
  });
});

describe('ContentAuditConsole simplified 1-click controls', () => {
  beforeEach(() => {
    for (const method of ['getAllRecords', 'hideContent', 'openContent', 'resetToDefault'] as const) {
      vi.spyOn(ContentAuditRegistry, method).mockImplementation(registry[method].bind(registry));
    }
  });

  it('renders 16 open cards and toggles visibility with 1 click and reset', () => {
    const scene = renderScene(ContentAuditConsole, {});
    expect(scene.text()).toContain('16 项');
    scene.click(scene.testId('audit-toggle-btn-game_toy_boat'));
    expect(registry.canRenderContent('game_toy_boat')).toBe(false);
    expect(scene.text()).toContain('已暂时隐藏');
    scene.click(scene.testId('audit-toggle-btn-game_toy_boat'));
    expect(registry.canRenderContent('game_toy_boat')).toBe(true);
    scene.click(scene.testId('audit-toggle-btn-cup-size'));
    expect(registry.canRenderContent('cup-size')).toBe(false);
    scene.click(scene.testId('reset-audit-defaults-btn'));
    expect(registry.canRenderContent('cup-size')).toBe(true);
    scene.unmount();
  });
});
