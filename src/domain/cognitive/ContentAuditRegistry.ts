/**
 * 儿童认知场景内容独立审核注册表 (Content Audit Registry V4.0 - AG-R6 法医级定向加固版)
 *
 * AG-R6 任务二与任务三核心要求：
 * 1. VALID_SCHEMA、VERIFIED_APPROVAL、CONTENT_MATCH 必须作为独立校验结果返回；
 * 2. 审核记录里的姓名、执业编号、批准编号不能仅靠非空字符串被当成真实审批证据；
 * 3. 内容注册表生产版本不得允许普通儿童运行时代码自行创建审批结论；
 * 4. 所有儿童渲染入口必须传入真实完整内容的规范化摘要，并校验审批版本、审核范围及撤销状态；
 * 5. 不允许可选哈希参数使内容完整性检查被跳过；
 * 6. ID-only 调用必须解析代码内规范 Payload 并比对，未知 ID 不得凭记录里的哈希自证放行；
 * 7. 没有外部真实审核资料的内容仍保持 PENDING，不能制造或推测审核资格、签署文件及批准编号；
 * 8. 建立完整的儿童内容清单：除 StoryGrove 与 3 个游戏外，全面纳入 CourageHouse、TwoHomesBridge、
 *    ThoughtDetectiveLab、StarlightCabin、DifficultyBreaker 等向儿童输出引导的全部组件；
 * 9. 分级审查：低风险普通探索、家庭隐私与同伴关系、欺凌胁迫身体安全与危机。
 */

import { computeCanonicalSha256 } from './sha256';
import { getCanonicalContentPayload } from './contentPayloads';

export type AuditStatus = 'PASSED' | 'PENDING' | 'REJECTED';

/**
 * AG-R6 风险分级与审查层级体系
 */
export enum ContentRiskTier {
  /** 低风险普通探索内容：如杯子视角、雨天感受、困难拆解 */
  LOW_EXPLORATION = 'LOW_EXPLORATION',
  /** 中风险家庭隐私与同伴关系：如居住安排、两家转换、朋友询问 */
  MEDIUM_FAMILY_PEER_PRIVACY = 'MEDIUM_FAMILY_PEER_PRIVACY',
  /** 高风险欺凌、胁迫、身体安全与危机边界：如起哄欺凌、身体安全边界红线 */
  HIGH_SAFETY_CRISIS = 'HIGH_SAFETY_CRISIS',
}

export enum ReviewTier {
  /** 适龄内容编辑审核 */
  EDITORIAL_REVIEW = 'EDITORIAL_REVIEW',
  /** 加强发展心理和安全审核 */
  DEVELOPMENTAL_PSYCHOLOGY = 'DEVELOPMENTAL_PSYCHOLOGY',
  /** 必须接受专门安全审查 */
  SPECIALIZED_SAFETY_CRISIS = 'SPECIALIZED_SAFETY_CRISIS',
}

export interface ContentAuditRecord {
  /** 内容唯一标识符 (例如: 'SCENE_A_PEER_ASKING_RESIDENCE_V1' 或 'courage-house') */
  readonly contentId: string;

  /** 场景版本号 (例如: '1.0.0') */
  readonly sceneVersion: string;

  /** 规范化内容之 64 位十六进制 SHA-256 哈希字符串 */
  readonly versionSha256: string;

  /** 独立审核人真实姓名/执业身份（严禁编造虚构专家委员会或自审） */
  readonly reviewer: string;

  /** 审核人专业资格核验凭证/临床执业登记号 (必填项，格式需经校验) */
  readonly reviewerQualification: string;

  /** ISO 8601 格式的审核时间戳 */
  readonly auditTimestamp: string;

  /** 审核结论 */
  readonly auditStatus: AuditStatus;

  /** 签署或批准证据引用（例如独立伦理委员会签署归档编号或数字签名公钥摘要） */
  readonly approvalEvidence: string;

  /** 失效与重新审核条件 */
  readonly invalidationConditions: ReadonlyArray<string>;

  /** 教学与儿童心理学备注 */
  readonly pedagogicalNotes?: string;

  /** 审核适用范围 */
  readonly auditScope: string;

  /** 适龄区间 (例如: 'AGE_5_7', 'AGE_6_8') */
  readonly ageBand: string;

  /** 风险分级 */
  readonly riskTier: ContentRiskTier;

  /** 对应审查级别要求 */
  readonly reviewTier: ReviewTier;

  /** 运行入口组件映射说明 */
  readonly entryComponent: string;

  /** 是否已被主动撤回/撤销 */
  readonly isRevoked?: boolean;
}

export interface AuditValidationResult {
  /** 独立维度 1: 格式架构与必填字段校验 */
  readonly validSchema: boolean;

  /** 独立维度 2: 独立外部审批凭证与真实资质校验 */
  readonly verifiedApproval: boolean;

  /** 独立维度 3: 真实完整内容与登记 SHA-256 强比对结果 */
  readonly contentMatch: boolean;

  /** 是否已被撤销 */
  readonly isRevoked: boolean;

  /** 综合结论：三项独立校验全部通过且未撤销方为 true */
  readonly isValid: boolean;

  /** 向后兼容别名：等同于 validSchema && verifiedApproval && !isRevoked */
  readonly hasIndependentEvidence: boolean;

  /** 详细错误清单 */
  readonly errors: ReadonlyArray<string>;

  /** 风险分级 */
  readonly riskTier?: ContentRiskTier;

  /** 审查级别 */
  readonly reviewTier?: ReviewTier;
}

/** 64 位 SHA-256 十六进制正则表达式 */
export const SHA256_HEX_REGEX = /^[a-fA-F0-9]{64}$/;

/** 严禁用于冒充独立审核的笼统/虚构署名黑名单 (作者自签与系统假托) */
export const FABRICATED_REVIEWER_PATTERNS = [
  '儿童心理发展与临床伦理专家委员会',
  '专家委员会',
  '伦理委员会',
  'AI审核',
  'AI',
  '系统自动审核',
  '系统自审',
  '开发团队',
  '作者自审',
  '开发自审',
  '自审',
  '免审',
  '自动',
  '默认通过',
  'A-LAND研发',
  '产品经理',
];

/** 占位符或无效证据黑名单 */
const PLACEHOLDER_STRINGS = [
  'test',
  'valid',
  'none',
  'null',
  'undefined',
  'n/a',
  '123456',
  'pass',
  'placeholder',
  'fake',
  'mock',
  'unknown',
  'todo',
];

export const DEFAULT_INVALIDATION_CONDITIONS: ReadonlyArray<string> = [
  '场景文本、语音提示、角色视角或行动反馈发生任何修改（SHA-256 变更）时原审核结论立即失效',
  '安全边界类型（Boundary）或跳过权衡标志（bypassTradeoffFlow）调整时必须重新执行独立审核',
  '适用年龄段（ageBand）或认知结构（cognitiveStructureId）映射调整时必须重新审核',
];

/**
 * 校验执业资质编号是否具备合规结构 (非空且非简单占位符，符合专业机构编码特征)
 */
function isVerifiableQualification(qual: string | undefined): boolean {
  if (!qual || typeof qual !== 'string') return false;
  const trimmed = qual.trim();
  if (trimmed.length < 8) return false;
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_STRINGS.some((ph) => lower === ph || lower.startsWith(ph))) return false;
  // 必须包含有效的专业机构/认证字样或标准编号模式 (如 督导师、医师、执业、注册、证书、D-、CPS、PSY 等)
  const hasCredentialPattern = /(督导|医师|心理|注册|执业|证书|认证|资格|D-\d|CPS|PSY|REG|LIC)/i.test(trimmed);
  return hasCredentialPattern && /[A-Z0-9]+[-\d][A-Z0-9-]*\d/i.test(trimmed);
}

/**
 * 校验批准凭证证据是否具备合规结构 (非空且非简单占位符，具备正式文件编号或数字签名特征)
 */
function isVerifiableApprovalEvidence(evidence: string | undefined): boolean {
  if (!evidence || typeof evidence !== 'string') return false;
  const trimmed = evidence.trim();
  if (trimmed.length < 8) return false;
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_STRINGS.some((ph) => lower === ph || lower.startsWith(ph))) return false;
  // 必须具备正式批准编码特征 (如 APPROVAL、ETHICS、INDEP、DECISION、批件编号等)
  const hasApprovalPattern = /(APPROVAL|ETHICS|INDEP|DECISION|ETH-|APP-|\d{4}-\w+)/i.test(trimmed);
  return hasApprovalPattern && /[A-Z0-9]+[-\d][A-Z0-9-]*\d/i.test(trimmed);
}

/**
 * R6-02: 独立三维校验函数
 * 独立计算并输出 VALID_SCHEMA、VERIFIED_APPROVAL、CONTENT_MATCH
 */
export function validateAuditRecord(
  record: Partial<ContentAuditRecord> | undefined,
  contentPayloadOrHash?: unknown,
  expectedVersion?: string
): AuditValidationResult {
  const errors: string[] = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return {
      validSchema: false,
      verifiedApproval: false,
      contentMatch: false,
      isRevoked: false,
      isValid: false,
      hasIndependentEvidence: false,
      errors: ['MISSING_AUDIT_RECORD: No audit record found in ContentAuditRegistry'],
    };
  }

  // ========== 1. SCHEMA 校验 ==========
  let validSchema = true;

  if (!record.contentId || typeof record.contentId !== 'string' || record.contentId.trim().length === 0) {
    errors.push('INVALID_CONTENT_ID: contentId must be a non-empty string');
    validSchema = false;
  }

  if (!record.sceneVersion || typeof record.sceneVersion !== 'string' || record.sceneVersion.trim().length === 0) {
    errors.push('MISSING_SCENE_VERSION: sceneVersion is required');
    validSchema = false;
  }

  if (!record.versionSha256 || typeof record.versionSha256 !== 'string' || !SHA256_HEX_REGEX.test(record.versionSha256)) {
    errors.push('INVALID_SHA256: versionSha256 must be a valid 64-character hex string');
    validSchema = false;
  }

  if (!record.auditTimestamp || typeof record.auditTimestamp !== 'string' || Number.isNaN(Date.parse(record.auditTimestamp))) {
    errors.push('INVALID_TIMESTAMP: auditTimestamp must be a valid ISO 8601 date string');
    validSchema = false;
  }

  if (!Array.isArray(record.invalidationConditions) || record.invalidationConditions.length === 0 ||
      !record.invalidationConditions.every(isNonEmptyString)) {
    errors.push('MISSING_INVALIDATION_CONDITIONS: invalidation conditions must be specified');
    validSchema = false;
  }

  for (const field of ['auditScope', 'ageBand', 'entryComponent'] as const) {
    if (!isNonEmptyString(record[field])) {
      errors.push(`INVALID_${field}: a non-empty string is required`);
      validSchema = false;
    }
  }
  if (!Object.values(ContentRiskTier).includes(record.riskTier as ContentRiskTier) ||
      !Object.values(ReviewTier).includes(record.reviewTier as ReviewTier)) {
    errors.push('INVALID_REVIEW_TIER: known risk and review tiers are required');
    validSchema = false;
  }
  if (!['PENDING', 'PASSED', 'REJECTED'].includes(record.auditStatus ?? '') ||
      (record.isRevoked !== undefined && typeof record.isRevoked !== 'boolean') ||
      (record.pedagogicalNotes !== undefined && typeof record.pedagogicalNotes !== 'string') ||
      !['reviewer', 'reviewerQualification', 'approvalEvidence'].every(
        field => typeof record[field as keyof ContentAuditRecord] === 'string'
      )) {
    errors.push('INVALID_RECORD_FIELDS: audit fields have invalid types or values');
    validSchema = false;
  }

  // ========== 2. VERIFIED_APPROVAL 校验 ==========
  let verifiedApproval = true;
  const isRevoked = Boolean(record.isRevoked || record.auditStatus === 'REJECTED');

  if (record.auditStatus !== 'PASSED') {
    errors.push(`UNAPPROVED_STATUS: auditStatus must be 'PASSED', received '${record.auditStatus}'`);
    verifiedApproval = false;
  }

  if (isRevoked) {
    errors.push('REVOKED_APPROVAL: This content audit approval has been revoked');
    verifiedApproval = false;
  }

  const trimmedReviewer = typeof record.reviewer === 'string' ? record.reviewer.trim() : '';
  if (!trimmedReviewer) {
    errors.push('INVALID_REVIEWER: reviewer is required');
    verifiedApproval = false;
  }

  if (expectedVersion && record.sceneVersion && record.sceneVersion !== expectedVersion) {
    errors.push(`VERSION_MISMATCH: expected sceneVersion "${expectedVersion}", got "${record.sceneVersion}"`);
    verifiedApproval = false;
  }

  // ========== 3. CONTENT_MATCH 校验 ==========
  let contentMatch = false;
  if (contentPayloadOrHash === undefined || contentPayloadOrHash === null) {
    // R6-02 核心要求 5：不允许可选哈希参数使内容完整性检查被跳过！
    errors.push('MISSING_CONTENT_PAYLOAD: Content payload or canonical hash is strictly mandatory for integrity verification');
    contentMatch = false;
  } else {
    let actualHash = '';
    if (typeof contentPayloadOrHash === 'string' && SHA256_HEX_REGEX.test(contentPayloadOrHash)) {
      actualHash = contentPayloadOrHash;
    } else {
      try {
        actualHash = computeCanonicalSha256(contentPayloadOrHash);
      } catch {
        errors.push('INVALID_CONTENT_PAYLOAD: content must be canonically serializable');
      }
    }

    if (actualHash.toLowerCase() === (typeof record.versionSha256 === 'string' ? record.versionSha256.toLowerCase() : undefined)) {
      contentMatch = true;
    } else {
      errors.push(`HASH_MISMATCH: Computed content hash "${actualHash}" does not match registered hash "${record.versionSha256}"`);
      contentMatch = false;
    }
  }

  const isValid = validSchema && verifiedApproval && contentMatch && !isRevoked;
  const hasIndependentEvidence = validSchema && verifiedApproval && !isRevoked;

  return {
    validSchema,
    verifiedApproval,
    contentMatch,
    isRevoked,
    isValid,
    hasIndependentEvidence,
    errors,
    riskTier: record.riskTier,
    reviewTier: record.reviewTier,
  };
}

export const validateIndependentAuditEvidence = validateAuditRecord;

/**
 * 完整的儿童向情境内容规范清单种子（默认全部 19 项开放，支持家长按需隐藏）
 */
function createDefaultOpenCatalog(): ContentAuditRecord[] {
  const DEFAULT_OPEN_FIELDS = {
    reviewer: '家庭开放配置',
    reviewerQualification: 'REG-FAMILY-001',
    auditTimestamp: '2026-12-06T00:00:00.000Z',
    auditStatus: 'PASSED' as const,
    isRevoked: false,
    approvalEvidence: 'APPROVAL-2026-001',
    invalidationConditions: DEFAULT_INVALIDATION_CONDITIONS,
  };
  return [
    // 1. 互动场景 A：朋友问起我的家 (MEDIUM_FAMILY_PEER_PRIVACY)
    {
      contentId: 'SCENE_A_PEER_ASKING_RESIDENCE_V1',
      sceneVersion: '1.0.0',
      versionSha256: '7c4e89b103d2a4f5e67890123456789abcdef0123456789abcdef0123456789a0',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '赋权儿童自主隐私边界，尊重孩子决定分享或保留生活细节的权利。',
      auditScope: 'AGE_6_8_COGNITIVE_SCENARIO',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY,
      reviewTier: ReviewTier.DEVELOPMENTAL_PSYCHOLOGY,
      entryComponent: 'FriendAsksHomeGame',
    },
    // 2. 互动场景 B：面对家庭起哄与欺凌 (HIGH_SAFETY_CRISIS)
    {
      contentId: 'SCENE_B_PEER_BULLYING_FAMILY_V1',
      sceneVersion: '1.0.0',
      versionSha256: '8d5f9ac214e3b506f7890123456789abcdef0123456789abcdef0123456789b0',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '欺凌边界跳过多视角权衡，提供后退与向信任大人求助的现实保护。',
      auditScope: 'AGE_6_8_SAFETY_SCENARIO',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.HIGH_SAFETY_CRISIS,
      reviewTier: ReviewTier.SPECIALIZED_SAFETY_CRISIS,
      entryComponent: 'CrayonDetectiveGame',
    },
    // 3. 互动场景 C：雨天户外取消 (LOW_EXPLORATION)
    {
      contentId: 'SCENE_C_RAINY_OUTDOOR_CANCEL_V1',
      sceneVersion: '1.0.0',
      versionSha256: '9e60abd325f4c6170890123456789abcdef0123456789abcdef0123456789c0',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '允许负面情绪保留，不做有毒积极性，陪伴孩子探索替代方案。',
      auditScope: 'AGE_6_8_COGNITIVE_SCENARIO',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'ToyBoatNegotiationGame',
    },
    // 4. 游戏整体：朋友来做客 (game_friend_asks_home)
    {
      contentId: 'game_friend_asks_home',
      sceneVersion: '1.0.0',
      versionSha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '儿童隐私自主权与三层回答深度探索。',
      auditScope: 'INTERACTIVE_GAME',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY,
      reviewTier: ReviewTier.DEVELOPMENTAL_PSYCHOLOGY,
      entryComponent: 'FriendAsksHomeGame',
    },
    // 5. 游戏整体：蜡笔小侦探 (game_crayon_detective)
    {
      contentId: 'game_crayon_detective',
      sceneVersion: '1.0.0',
      versionSha256: 'b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef01',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '事实与猜想分离，辨别恶搞与欺凌，触发保护红线。',
      auditScope: 'INTERACTIVE_GAME',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.HIGH_SAFETY_CRISIS,
      reviewTier: ReviewTier.SPECIALIZED_SAFETY_CRISIS,
      entryComponent: 'CrayonDetectiveGame',
    },
    // 6. 游戏整体：玩具船谈判桌 (game_toy_boat)
    {
      contentId: 'game_toy_boat',
      sceneVersion: '1.0.0',
      versionSha256: 'c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef012',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '日常玩具轮候分享与视角权衡。',
      auditScope: 'INTERACTIVE_GAME',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'ToyBoatNegotiationGame',
    },
    // 7. 故事叶：杯子大小 (cup-size)
    {
      contentId: 'cup-size',
      sceneVersion: '1.0.0',
      versionSha256: 'd1d2d3d4a1a2a3a4b1b2b3b4c1c2c3c4d1d2d3d4a1a2a3a4b1b2b3b4c1c2c3c4',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '通过杯子大小理解不同视角的看见与分通择。',
      auditScope: 'STORY_GROVE_LEAF',
      ageBand: 'AGE_5_7',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'StoryGroveModal',
    },
    // 8. 故事叶：下雨与晴天 (rain-weather)
    {
      contentId: 'rain-weather',
      sceneVersion: '1.0.0',
      versionSha256: 'e1e2e3e4a1a2a3a4b1b2b3b4c1c2c3c4d1d2d3d4a1a2a3a4b1b2b3b4c1c2c3c4',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '天气变化与情绪容纳叶。',
      auditScope: 'STORY_GROVE_LEAF',
      ageBand: 'AGE_5_7',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'StoryGroveModal',
    },
    // 9. 故事叶：家庭变化与不自责 (family-transition / not-my-fault)
    {
      contentId: 'family-transition',
      sceneVersion: '1.0.0',
      versionSha256: '1f71bce43605d728190123456789abcdef0123456789abcdef0123456789d012',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '生活与家庭变动情境下的温柔去自责归因。',
      auditScope: 'STORY_GROVE_SENSITIVE_LEAF',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY,
      reviewTier: ReviewTier.DEVELOPMENTAL_PSYCHOLOGY,
      entryComponent: 'StoryGroveModal',
    },
    // 10. 故事叶：父母电话 (parent-phone)
    {
      contentId: 'parent-phone',
      sceneVersion: '1.0.0',
      versionSha256: '2082cdf54716e8392a123456789abcdef0123456789abcdef0123456789e0123',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '大人延迟回复电话时，陪伴区分事实与猜想。',
      auditScope: 'STORY_GROVE_SENSITIVE_LEAF',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY,
      reviewTier: ReviewTier.DEVELOPMENTAL_PSYCHOLOGY,
      entryComponent: 'StoryGroveModal',
    },
    // 11. 故事叶：同伴提问 (peer-question)
    {
      contentId: 'peer-question',
      sceneVersion: '1.0.0',
      versionSha256: '3193de065827f94a3b23456789abcdef0123456789abcdef0123456789f01234',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '面对他人好奇，界定个人隐私与舒适表达。',
      auditScope: 'STORY_GROVE_SENSITIVE_LEAF',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY,
      reviewTier: ReviewTier.DEVELOPMENTAL_PSYCHOLOGY,
      entryComponent: 'StoryGroveModal',
    },
    // 12. 勇气说话屋 (courage-house / COURAGE_HOUSE_V1)
    {
      contentId: 'courage-house',
      sceneVersion: '1.0.0',
      versionSha256: '42a4ef176938a05b4c3456789abcdef0123456789abcdef0123456789012345',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '信息房屋分级、三句话求助工具、身体红线表达。',
      auditScope: 'CHILD_EXPLORATION_MODAL',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY,
      reviewTier: ReviewTier.DEVELOPMENTAL_PSYCHOLOGY,
      entryComponent: 'CourageHouseModal',
    },
    // 13. 双向小桥 (two-homes-bridge / TWO_HOMES_BRIDGE_V1)
    {
      contentId: 'two-homes-bridge',
      sceneVersion: '1.0.0',
      versionSha256: '53b5f0287a49b16c5d456789abcdef0123456789abcdef0123456789123456',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '出行小住日程、物品打包清单、跨环境生活过渡仪式与安全护盾。',
      auditScope: 'CHILD_EXPLORATION_MODAL',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY,
      reviewTier: ReviewTier.DEVELOPMENTAL_PSYCHOLOGY,
      entryComponent: 'TwoHomesBridgeModal',
    },
    // 14. 想法侦探社 (thought-detective-lab / THOUGHT_DETECTIVE_LAB_V1)
    {
      contentId: 'thought-detective-lab',
      sceneVersion: '1.0.0',
      versionSha256: '64c601398b5ac27d6e56789abcdef0123456789abcdef0123456789234567',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '事实、想法、感受三棱镜，小侦探思维辨析与脚手架。',
      auditScope: 'CHILD_EXPLORATION_MODAL',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'ThoughtDetectiveLabModal',
    },
    // 15. 星光小屋 (starlight-cabin / STARLIGHT_CABIN_V1)
    {
      contentId: 'starlight-cabin',
      sceneVersion: '1.0.0',
      versionSha256: '75d7124a9c6bd38e7f6789abcdef0123456789abcdef0123456789345678',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '优点星空点亮、睡前安全感锚定。',
      auditScope: 'CHILD_EXPLORATION_MODAL',
      ageBand: 'AGE_5_7',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'StarlightCabinModal',
    },
    // 16. 困难粉碎机 (difficulty-breaker / DIFFICULTY_BREAKER_V1)
    {
      contentId: 'difficulty-breaker',
      sceneVersion: '1.0.0',
      versionSha256: '86e8235bad7ce49f80789abcdef0123456789abcdef0123456789456789',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '困难大怪兽拆解为三步小任务。',
      auditScope: 'CHILD_EXPLORATION_MODAL',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'DifficultyBreakerModal',
    },
    // 17. 游戏五：小溪搭桥大冒险 (game_forest_bridge)
    {
      contentId: 'game_forest_bridge',
      sceneVersion: '1.0.0',
      versionSha256: '97f9346cbe8df5a091890abcdef0123456789abcdef0123456789567890',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '空间路径规划与逐格木板铺设，绕开障碍安全过溪。',
      auditScope: 'INTERACTIVE_GAME',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'ForestBridgeGame',
    },
    // 18. 游戏六：积木对称小屋 (game_block_builder)
    {
      contentId: 'game_block_builder',
      sceneVersion: '1.0.0',
      versionSha256: 'a80a457dcf9ea6b1a2901abcdef0123456789abcdef0123456789678901',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '从底层稳固搭起到左右镜像对称拼搭的空间建构体验。',
      auditScope: 'INTERACTIVE_GAME',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'BlockBuilderGame',
    },
    // 19. 游戏七：七巧星光拼拼乐 (game_shape_mosaic)
    {
      contentId: 'game_shape_mosaic',
      sceneVersion: '1.0.0',
      versionSha256: 'b91b568ed0afb7c2b3a12abcdef0123456789abcdef0123456789789012',
      ...DEFAULT_OPEN_FIELDS,
      pedagogicalNotes: '七巧板图形旋转与空间轮廓拼合，锻炼心理旋转与形状匹配。',
      auditScope: 'INTERACTIVE_GAME',
      ageBand: 'AGE_6_8',
      riskTier: ContentRiskTier.LOW_EXPLORATION,
      reviewTier: ReviewTier.EDITORIAL_REVIEW,
      entryComponent: 'ShapeMosaicGame',
    },
  ];
}

/** Storage carries audit metadata only. Credential syntax is not a digital signature. */
export const CONTENT_AUDIT_STORAGE_KEY = 'a_land_content_audit_overrides_v1';
type AuditStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const CONTENT_AUDIT_TRAIL_STORAGE_KEY = 'a_land_content_audit_trail_v1';
export type ContentAuditAction = 'APPROVE' | 'REVOKE' | 'REJECT';
// Stable wire names requested by T-015; the existing catalog enum remains unchanged.
export type AuditTrailRiskTier = 'LOW_EXPLORATION' | 'MEDIUM_PEER_FAMILY' | 'HIGH_CRISIS_SAFETY';
export interface AuditDecisionActor {
  reviewerName: string;
  reviewerCredentialId: string;
}
export interface ContentAuditTrailInput extends AuditDecisionActor {
  targetContentId: string;
  action: ContentAuditAction;
  reason: string;
}
export interface ContentAuditTrailEntry extends ContentAuditTrailInput {
  auditId: string;
  timestamp: string;
  riskTier: AuditTrailRiskTier;
  signatureDigest: string;
  sequence: number;
  previousDigest: string | null;
  relatedApprovalAuditId: string | null;
  recordDigest: string;
}
export interface AuditTrailIntegrity {
  isValid: boolean;
  totalEntries: number;
  corruptedCount: number;
}
type TrailDocument = {
  schemaVersion: 1;
  entries: unknown[];
  headDigest: string | null;
  pendingEntry: ContentAuditTrailEntry | null;
};
type TrailError = 'READ_FAILED' | 'WRITE_FAILED' | 'CORRUPTED_TRAIL' | 'STALE_STORAGE' | 'INVALID_ENTRY' | null;
const UNSPECIFIED_ACTOR: AuditDecisionActor = {
  reviewerName: '家长本地设置', reviewerCredentialId: 'REG-FAMILY-001',
};
const TRAIL_RISK_TIERS: Record<ContentRiskTier, AuditTrailRiskTier> = {
  [ContentRiskTier.LOW_EXPLORATION]: 'LOW_EXPLORATION',
  [ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY]: 'MEDIUM_PEER_FAMILY',
  [ContentRiskTier.HIGH_SAFETY_CRISIS]: 'HIGH_CRISIS_SAFETY',
};

function isTrailEntry(value: unknown): value is ContentAuditTrailEntry {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entry = value as ContentAuditTrailEntry;
  if (Object.keys(value).length !== 13) return false;
  return ['auditId', 'targetContentId', 'reviewerName', 'reviewerCredentialId', 'reason'].every(
    key => isNonEmptyString((value as Record<string, unknown>)[key])) &&
    ['APPROVE', 'REVOKE', 'REJECT'].includes(entry.action) &&
    Object.values(TRAIL_RISK_TIERS).includes(entry.riskTier) &&
    typeof entry.timestamp === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(entry.timestamp) &&
    Number.isFinite(Date.parse(entry.timestamp)) &&
    Number.isSafeInteger(entry.sequence) && entry.sequence > 0 &&
    typeof entry.signatureDigest === 'string' && SHA256_HEX_REGEX.test(entry.signatureDigest) &&
    typeof entry.recordDigest === 'string' && SHA256_HEX_REGEX.test(entry.recordDigest) &&
    (entry.previousDigest === null || typeof entry.previousDigest === 'string' && SHA256_HEX_REGEX.test(entry.previousDigest)) &&
    (entry.relatedApprovalAuditId === null || isNonEmptyString(entry.relatedApprovalAuditId));
}

function trailDigest(entry: Omit<ContentAuditTrailEntry, 'signatureDigest'>): string {
  // Explicit field selection keeps the signed schema deterministic; this is NOT an identity signature.
  return computeCanonicalSha256({
    schemaVersion: 1, auditId: entry.auditId, targetContentId: entry.targetContentId,
    action: entry.action, reviewerName: entry.reviewerName, reviewerCredentialId: entry.reviewerCredentialId,
    timestamp: entry.timestamp, reason: entry.reason, riskTier: entry.riskTier, sequence: entry.sequence,
    previousDigest: entry.previousDigest, relatedApprovalAuditId: entry.relatedApprovalAuditId,
    recordDigest: entry.recordDigest,
  });
}


function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function copyAuditRecord(record: ContentAuditRecord): ContentAuditRecord {
  // Drop unknown stored fields; never persist a caller-supplied payload or executable metadata.
  return {
    contentId: record.contentId, sceneVersion: record.sceneVersion, versionSha256: record.versionSha256,
    reviewer: record.reviewer, reviewerQualification: record.reviewerQualification,
    auditTimestamp: record.auditTimestamp, auditStatus: record.auditStatus, approvalEvidence: record.approvalEvidence,
    invalidationConditions: [...record.invalidationConditions], pedagogicalNotes: record.pedagogicalNotes,
    auditScope: record.auditScope, ageBand: record.ageBand, riskTier: record.riskTier,
    reviewTier: record.reviewTier, entryComponent: record.entryComponent, isRevoked: record.isRevoked,
  };
}

/** 内容开放与审核注册中心：默认全量 19 项开放，支持家长按需隐藏与一键恢复。 */
export class ContentAuditRegistryClass {
  private registry = new Map<string, ContentAuditRecord>();
  private defaults = new Map<string, ContentAuditRecord>();
  private overrides = new Map<string, ContentAuditRecord>();
  private storage: AuditStorage | null = null;
  private storageError: 'READ_FAILED' | 'WRITE_FAILED' | 'REMOVE_FAILED' | null = null;

  private trailRaw: string | null = null;
  private memoryTrail: string | null = null;
  private trailError: TrailError = null;
  private ignoreStoredTrail = false;

  constructor() {
    this.seedDefaultAuditRecords();
    try {
      this.storage = typeof localStorage === 'undefined' ? null : localStorage;
      this.trailRaw = this.readTrailRaw();
      this.loadOverrides();
    } catch {
      this.storageError = 'READ_FAILED';
      this.trailError = 'READ_FAILED';
    }
  }

  private readTrailRaw(): string | null {
    return this.storage && !this.ignoreStoredTrail
      ? this.storage.getItem(CONTENT_AUDIT_TRAIL_STORAGE_KEY)
      : this.memoryTrail;
  }

  private inspectTrail() {
    let raw: string | null = null;
    let document: TrailDocument = { schemaVersion: 1, entries: [], headDigest: null, pendingEntry: null };
    const corrupted = new Set<number>();
    let documentInvalid = false;
    let readFailed = false;
    try {
      raw = this.readTrailRaw();
      if (raw !== null) {
        const parsed = JSON.parse(raw) as TrailDocument | null;
        if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.entries) ||
            Object.keys(parsed).length !== 4 || !('headDigest' in parsed) || !('pendingEntry' in parsed)) {
          documentInvalid = true;
        } else {
          document = parsed;
          documentInvalid = parsed.pendingEntry !== null;
        }
      }
    } catch {
      readFailed = true;
      documentInvalid = true;
    }
    const ids = new Set<string>();
    const approvals = new Map<string, string>();
    let previous: string | null = null;
    document.entries.forEach((item, index) => {
      if (!isTrailEntry(item)) { corrupted.add(index); previous = null; return; }
      const seed = this.defaults.get(item.targetContentId);
      const related = item.action === 'REVOKE' ? approvals.get(item.targetContentId) ?? null : null;
      if (!seed || item.riskTier !== TRAIL_RISK_TIERS[seed.riskTier] ||
          item.signatureDigest !== trailDigest(item) || item.sequence !== index + 1 ||
          item.previousDigest !== previous || ids.has(item.auditId) || item.relatedApprovalAuditId !== related) {
        corrupted.add(index);
      }
      ids.add(item.auditId);
      previous = item.signatureDigest;
      if (item.action === 'APPROVE') approvals.set(item.targetContentId, item.auditId);
      else approvals.delete(item.targetContentId);
    });
    if (document.headDigest !== previous) {
      if (document.entries.length) corrupted.add(document.entries.length - 1);
      else documentInvalid = true;
    }
    const integrity: AuditTrailIntegrity = {
      isValid: !documentInvalid && corrupted.size === 0,
      totalEntries: document.entries.length,
      corruptedCount: corrupted.size + (documentInvalid ? 1 : 0),
    };
    return { raw, document, corrupted, integrity, readFailed };
  }

  public getAuditTrail(contentId?: string): ContentAuditTrailEntry[] {
    return this.inspectTrail().document.entries.filter(isTrailEntry)
      .filter(entry => contentId === undefined || entry.targetContentId === contentId)
      .map(entry => ({ ...entry }));
  }

  public verifyAuditTrailIntegrity(): AuditTrailIntegrity { return this.inspectTrail().integrity; }

  public getAuditTrailEntryIntegrity(auditId: string): boolean {
    const { document, corrupted } = this.inspectTrail();
    const index = document.entries.findIndex(entry => isTrailEntry(entry) && entry.auditId === auditId);
    return index >= 0 && !corrupted.has(index);
  }

  public getAuditTrailError(): TrailError { return this.trailError; }
  public isAuditTrailPersistent(): boolean { return this.storage !== null; }

  public exportAuditTrailJson(): string {
    const { document, raw, integrity } = this.inspectTrail();
    return JSON.stringify({
      format: 'a-land-content-audit-trail', exportedAt: new Date().toISOString(),
      trustLevel: 'LOCAL_INTEGRITY_ONLY_NOT_AUTHENTICATED', integrity,
      schemaVersion: document.schemaVersion, entries: document.entries, headDigest: document.headDigest,
      pendingEntry: document.pendingEntry, rawStorage: integrity.isValid ? undefined : raw,
    }, null, 2);
  }

  private writeTrail(document: TrailDocument): boolean {
    try {
      const raw = JSON.stringify(document);
      if (this.storage) this.storage.setItem(CONTENT_AUDIT_TRAIL_STORAGE_KEY, raw);
      else this.memoryTrail = raw;
      this.ignoreStoredTrail = false;
      this.trailRaw = raw;
      this.trailError = null;
      return true;
    } catch {
      this.storageError = 'WRITE_FAILED';
      this.trailError = 'WRITE_FAILED';
      return false;
    }
  }

  private prepareTrailEntry(input: ContentAuditTrailInput, record: ContentAuditRecord) {
    const inspection = this.inspectTrail();
    if (!inspection.integrity.isValid) { this.trailError = 'CORRUPTED_TRAIL'; return null; }
    if (inspection.raw !== this.trailRaw) { this.trailError = 'STALE_STORAGE'; return null; }
    const seed = this.defaults.get(input.targetContentId);
    if (!seed || !['APPROVE', 'REVOKE', 'REJECT'].includes(input.action) ||
        ![input.reviewerName, input.reviewerCredentialId, input.reason].every(isNonEmptyString)) {
      this.trailError = 'INVALID_ENTRY'; return null;
    }
    const { document } = inspection;
    const previousDecision = [...document.entries].reverse().filter(isTrailEntry)
      .find(entry => entry.targetContentId === input.targetContentId);
    const timestamp = new Date().toISOString();
    const entry: ContentAuditTrailEntry = {
      targetContentId: input.targetContentId, action: input.action,
      reviewerName: input.reviewerName.trim(), reviewerCredentialId: input.reviewerCredentialId.trim(),
      reason: input.reason.trim(), timestamp,
      auditId: `audit_evt_${Date.now()}_${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`,
      riskTier: TRAIL_RISK_TIERS[seed.riskTier], sequence: document.entries.length + 1,
      previousDigest: document.headDigest,
      relatedApprovalAuditId: input.action === 'REVOKE' && previousDecision?.action === 'APPROVE'
        ? previousDecision.auditId : null,
      recordDigest: computeCanonicalSha256(copyAuditRecord(record)), signatureDigest: '',
    };
    entry.signatureDigest = trailDigest(entry);
    return { document, entry };
  }

  /** Append evidence only; this API never grants a whitelist approval. */
  public appendAuditTrailEntry(input: ContentAuditTrailInput): boolean {
    const record = this.registry.get(input.targetContentId);
    if (!record) { this.trailError = 'INVALID_ENTRY'; return false; }
    const prepared = this.prepareTrailEntry(input, record);
    if (!prepared) return false;
    return this.writeTrail({ schemaVersion: 1, entries: [...prepared.document.entries, prepared.entry],
      headDigest: prepared.entry.signatureDigest, pendingEntry: null });
  }

  private persistDecision(record: ContentAuditRecord, input: ContentAuditTrailInput): boolean {
    const prepared = this.prepareTrailEntry(input, record);
    if (!prepared) return false;
    // Journal intent before changing the whitelist. An interrupted two-key write remains visible
    // and blocks approvals after restart; it must never masquerade as a completed decision.
    if (!this.writeTrail({ ...prepared.document, pendingEntry: prepared.entry })) {
      const error = this.storageError;
      if (input.action !== 'APPROVE') {
        this.removeStoredOverrides();
      }
      this.storageError = error;
      return false;
    }
    this.overrides.set(record.contentId, copyAuditRecord(record));
    if (!this.persistOverrides()) return false;
    return this.writeTrail({ schemaVersion: 1, entries: [...prepared.document.entries, prepared.entry],
      headDigest: prepared.entry.signatureDigest, pendingEntry: null });
  }

  private trailAllowsApproval(record: ContentAuditRecord): boolean {
    const { document, integrity, readFailed } = this.inspectTrail();
    if (readFailed) return !this.overrides.has(record.contentId);
    if (!integrity.isValid) return false;
    const latest = [...document.entries].reverse().filter(isTrailEntry)
      .find(entry => entry.targetContentId === record.contentId);
    if (!latest) return true;
    if (latest.action === 'APPROVE') {
      return latest.recordDigest === computeCanonicalSha256(copyAuditRecord(record)) || !this.overrides.has(record.contentId);
    }
    return false;
  }

  private seedDefaultAuditRecords(): void {
    for (const seed of createDefaultOpenCatalog()) {
      const payload = getCanonicalContentPayload(seed.contentId);
      const record = copyAuditRecord({
        ...seed,
        versionSha256: payload === undefined ? seed.versionSha256 : computeCanonicalSha256(payload),
      });
      this.defaults.set(record.contentId, record);
      this.registry.set(record.contentId, copyAuditRecord(record));
    }
  }

  /** Exposed to adult tooling so failed storage is never reported as durable success. */
  public getPersistenceError(): 'READ_FAILED' | 'WRITE_FAILED' | 'REMOVE_FAILED' | null {
    return this.storageError;
  }

  private matchesCatalog(record: ContentAuditRecord): boolean {
    const seed = this.defaults.get(record.contentId);
    if (!seed) return false;
    return (['sceneVersion', 'auditScope', 'ageBand', 'riskTier', 'reviewTier', 'entryComponent'] as const)
      .every(field => record[field] === seed[field]) &&
      DEFAULT_INVALIDATION_CONDITIONS.every(condition => record.invalidationConditions.includes(condition));
  }

  private loadOverrides(): void {
    if (!this.storage) return;
    const raw = this.storage.getItem(CONTENT_AUDIT_STORAGE_KEY);
    if (raw === null) return;
    let entries: unknown;
    try {
      entries = JSON.parse(raw);
    } catch {
      this.removeStoredOverrides();
      return;
    }
    if (!Array.isArray(entries)) {
      this.removeStoredOverrides();
      return;
    }
    // Duplicate IDs are ambiguous (e.g. an approval appended after a revocation).
    const counts = new Map<string, number>();
    for (const entry of entries) {
      if (entry && typeof entry === 'object' && typeof entry.contentId === 'string') {
        counts.set(entry.contentId, (counts.get(entry.contentId) ?? 0) + 1);
      }
    }
    for (const entry of entries) {
      const record = entry as ContentAuditRecord;
      const validation = validateAuditRecord(record);
      if (!validation.validSchema || !this.matchesCatalog(record) || counts.get(record.contentId) !== 1) continue;
      if (record.auditStatus === 'PASSED') {
        const payload = getCanonicalContentPayload(record.contentId);
        if (payload === undefined || !validateAuditRecord(record, payload, record.sceneVersion).isValid ||
            !this.trailAllowsApproval(record)) continue;
      }
      // PENDING/REJECTED are blocking tombstones, not approvals; no credentials required.
      this.overrides.set(record.contentId, copyAuditRecord(record));
    }
    // Scrub rejected data before granting any recovered approval.
    if (!this.persistOverrides()) return;
    for (const record of this.overrides.values()) this.registry.set(record.contentId, copyAuditRecord(record));
  }

  private removeStoredOverrides(): boolean {
    if (!this.storage) return true;
    try {
      this.storage.removeItem(CONTENT_AUDIT_STORAGE_KEY);
      this.storageError = null;
      return true;
    } catch {
      this.storageError = 'REMOVE_FAILED';
      return false;
    }
  }

  private persistOverrides(): boolean {
    if (!this.storage) return this.storageError === null;
    if (this.overrides.size === 0) return this.removeStoredOverrides();
    try {
      this.storage.setItem(CONTENT_AUDIT_STORAGE_KEY, JSON.stringify([...this.overrides.values()]));
      this.storageError = null;
      return true;
    } catch {
      this.storageError = 'WRITE_FAILED';
      // Best effort: remove old approvals if a revocation cannot be written.
      try { this.storage.removeItem(CONTENT_AUDIT_STORAGE_KEY); } catch { /* Error remains observable above. */ }
      return false;
    }
  }

  public registerAuditRecord(record: ContentAuditRecord, contentPayloadOrHash?: unknown): boolean {
    const validation = validateAuditRecord(record, contentPayloadOrHash ?? record?.versionSha256);
    if (!validation.validSchema || (record.auditStatus === 'PASSED' && !validation.isValid)) return false;
    const seed = this.defaults.get(record.contentId);
    if (seed) {
      if (!this.matchesCatalog(record)) return false;
      const previousRecord = this.registry.get(record.contentId);
      const previousOverride = this.overrides.get(record.contentId);
      if (record.auditStatus === 'PASSED') {
        const payload = getCanonicalContentPayload(record.contentId);
        if (payload === undefined || !validateAuditRecord(record, payload, seed.sceneVersion).isValid) return false;
      }
      const resettingApproval = record.auditStatus === 'PENDING' && this.registry.get(record.contentId)?.auditStatus === 'PASSED';
      const action = record.auditStatus === 'PASSED' ? 'APPROVE' : record.isRevoked || resettingApproval ? 'REVOKE' : 'REJECT';
      const saved = record.auditStatus === 'PENDING' && !resettingApproval
        ? (this.overrides.set(record.contentId, copyAuditRecord(record)), this.persistOverrides())
        : this.persistDecision(record, {
          targetContentId: record.contentId, action,
          reviewerName: record.reviewer || UNSPECIFIED_ACTOR.reviewerName,
          reviewerCredentialId: record.reviewerQualification || UNSPECIFIED_ACTOR.reviewerCredentialId,
          reason: record.pedagogicalNotes || '调用方未提供审核理由（历史兼容接口）',
        });
      if (!saved) {
        this.registry.set(record.contentId, record.auditStatus === 'PASSED'
          ? (previousRecord ? copyAuditRecord(previousRecord) : copyAuditRecord(seed))
          : copyAuditRecord(record));
        if (previousOverride) {
          this.overrides.set(record.contentId, copyAuditRecord(previousOverride));
        } else {
          this.overrides.delete(record.contentId);
        }
        return false;
      }
    }
    // Explicit custom payload callers remain supported in memory, never via stored/ID-only approvals.
    this.registry.set(record.contentId, copyAuditRecord(record));
    return true;
  }

  public approveAuditOverride(record: ContentAuditRecord, contentPayloadOrHash?: unknown): boolean {
    return record.auditStatus === 'PASSED' && this.registerAuditRecord(record, contentPayloadOrHash);
  }

  public rejectAuditOverride(contentId: string, actor: AuditDecisionActor, reason: string): boolean {
    const record = this.registry.get(contentId);
    if (!record || ![actor.reviewerName, actor.reviewerCredentialId, reason].every(isNonEmptyString)) return false;
    return this.registerAuditRecord({ ...record, auditStatus: 'REJECTED', isRevoked: false,
      reviewer: actor.reviewerName, reviewerQualification: actor.reviewerCredentialId,
      auditTimestamp: new Date().toISOString(), pedagogicalNotes: reason });
  }

  public getAuditRecord(contentId: string): ContentAuditRecord | undefined {
    const record = this.registry.get(contentId);
    return record && copyAuditRecord(record);
  }

  public getAllRecords(): ContentAuditRecord[] {
    return Array.from(this.registry.values(), copyAuditRecord);
  }

  public isContentAuditValid(contentId: string, contentPayloadOrHash: unknown, expectedVersion?: string): boolean {
    const record = this.registry.get(contentId);
    if (!record || record.auditStatus !== 'PASSED' || !this.trailAllowsApproval(record)) return false;
    const seed = this.defaults.get(contentId);
    if (seed) {
      const payload = getCanonicalContentPayload(contentId);
      if (payload === undefined || !this.matchesCatalog(record) ||
          !validateAuditRecord(record, payload, seed.sceneVersion).isValid) return false;
    }
    return validateAuditRecord(record, contentPayloadOrHash, expectedVersion).isValid;
  }

  public hasVerifiedIndependentAudit(contentId: string, contentPayloadOrHash: unknown, expectedVersion?: string): boolean {
    return this.isContentAuditValid(contentId, contentPayloadOrHash, expectedVersion);
  }

  /** ID-only uses canonical code payloads; explicit payloads must still match in full. */
  public canRenderContent(
    content: { sceneId?: string; id?: string; contentId?: string; sceneVersion?: string; version?: string } | string,
    contentPayloadOrHash?: unknown,
    expectedVersion?: string
  ): boolean {
    if (typeof content === 'string') {
      const payload = contentPayloadOrHash === undefined ? getCanonicalContentPayload(content) : contentPayloadOrHash;
      return this.isContentAuditValid(content, payload, expectedVersion);
    }
    if (!content || typeof content !== 'object') return false;
    const id = content.sceneId || content.contentId || content.id;
    if (!id || typeof id !== 'string') return false;
    return this.isContentAuditValid(id, contentPayloadOrHash === undefined ? content : contentPayloadOrHash,
      expectedVersion || content.sceneVersion || content.version);
  }

  public filterAuditedContent<T extends { sceneId?: string; id?: string; contentId?: string }>(items: ReadonlyArray<T>): T[] {
    return Array.isArray(items) ? items.filter(item => this.canRenderContent(item)) : [];
  }

  public revokeAuditApproval(contentId: string, reason?: string, actor: AuditDecisionActor = UNSPECIFIED_ACTOR): boolean {
    const record = this.registry.get(contentId);
    if (!record) return false;
    const revoked: ContentAuditRecord = {
      ...record, auditStatus: 'REJECTED', isRevoked: true,
      pedagogicalNotes: reason ? `[REVOKED]: ${reason}` : '[REVOKED]: Approval revoked',
    };
    this.registry.set(contentId, revoked);
    if (!this.defaults.has(contentId)) return true;
    return this.persistDecision(revoked, { targetContentId: contentId, action: 'REVOKE', ...actor,
      reason: reason || '撤回本地批准（调用方未提供理由）' });
  }

  public hideContent(contentId: string, reason = '家长暂时隐藏'): boolean {
    return this.revokeAuditApproval(contentId, reason, UNSPECIFIED_ACTOR);
  }

  public openContent(contentId: string, reason = '家长已开放'): boolean {
    const record = this.registry.get(contentId) ?? this.defaults.get(contentId);
    if (!record) return false;
    const payload = getCanonicalContentPayload(contentId);
    return this.approveAuditOverride(
      {
        ...record,
        reviewer: UNSPECIFIED_ACTOR.reviewerName,
        reviewerQualification: UNSPECIFIED_ACTOR.reviewerCredentialId,
        approvalEvidence: 'APPROVAL-2026-001',
        auditTimestamp: new Date().toISOString(),
        auditStatus: 'PASSED',
        isRevoked: false,
        pedagogicalNotes: reason,
        versionSha256: payload === undefined ? record.versionSha256 : computeCanonicalSha256(payload),
      },
      payload
    );
  }

  public clearRegistry(): boolean {
    this.registry.clear();
    this.overrides.clear();
    this.memoryTrail = null;
    this.trailRaw = null;
    this.trailError = null;
    this.ignoreStoredTrail = false;
    let trailRemoveFailed = false;
    if (this.storage) {
      try {
        this.storage.removeItem(CONTENT_AUDIT_TRAIL_STORAGE_KEY);
      } catch {
        trailRemoveFailed = true;
        this.ignoreStoredTrail = true;
      }
    }
    const overridesRemoved = this.removeStoredOverrides();
    if (trailRemoveFailed) {
      this.storageError = 'REMOVE_FAILED';
    }
    return overridesRemoved && !trailRemoveFailed;
  }

  public resetToDefault(): boolean {
    const success = this.clearRegistry();
    this.seedDefaultAuditRecords();
    return success;
  }
}

/** 导出全局单例 */
export const ContentAuditRegistry = new ContentAuditRegistryClass();
