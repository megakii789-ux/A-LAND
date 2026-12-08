/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * ADR-009 决策 C：禁用词黑名单 V1
 * 在 isChildPureView === true 的儿童视图 DOM 中，以下工程术语字符串严禁出现。
 */
export const FORBIDDEN_ENGINEERING_TERMS = [
  'QA_HOLD',
  'ART_DIRECTOR_QA_HOLD',
  'PENDING_REVIEW',
  'PENDING',
  'Fail-Closed',
  'FailClosed',
  'FAIL_CLOSED',
  'ROUTE_SPLIT_UNMERGED',
  'releaseState',
  'productionArtPass',
  'commitSha',
  'shortCommitSha',
  'deploymentTimestamp',
  'v2AssetManifest',
  'assetlab',
  'visual-v2-review',
  '认知六层',
  '分通择',
  '控制点',
  '审核门禁',
  '结构同构',
  '人工审核',
  '无提示检验',
  '版本号',
  '构建号',
  'SHA值',
  'Fail Closed',
] as const;

export type ForbiddenEngineeringTerm = (typeof FORBIDDEN_ENGINEERING_TERMS)[number];

/**
 * 正则列表，用于匹配特定模式（如 V0.<digit>）或带单词边界的术语
 */
export const FORBIDDEN_ENGINEERING_PATTERNS: readonly RegExp[] = [
  /\bV0\.\d+\b/i,
  /\bQA_HOLD\b/i,
  /\bPENDING_REVIEW\b/i,
  /\bFail-Closed\b/i,
  /\bROUTE_SPLIT_UNMERGED\b/i,
  /\bcommitSha\b/i,
  /\bv2AssetManifest\b/i,
  /\bvisual-v2-review\b/i,
];
