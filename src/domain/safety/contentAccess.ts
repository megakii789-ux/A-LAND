import { LeafScenario } from '../../types';
import { Boundary } from './types';

export type LeafAccessClassification =
  | 'CHILD_INDEPENDENT'
  | 'ADULT_CO_PLAY_PENDING_REVIEW';

const FAMILY_TRANSITION_IDS = new Set([
  'not-my-fault',
  'two-homes-rules',
  'family-transition',
  'parent-phone',
  'peer-question',
]);

/**
 * Phase 3 P1 #8 / AG-R5: 明确区分需要成年人共读、可以儿童独立使用和待审查的场景
 * 修复 NONE、PHYSICAL_SAFETY 与敏感家庭情境的分类逻辑
 */
export function classifyLeafScenarioAccess(
  leaf: LeafScenario
): LeafAccessClassification {
  const hasBoundaryConflict =
    Boolean(leaf.boundary) &&
    leaf.boundary !== Boundary.NONE &&
    (leaf.boundary as string) !== 'NONE';

  // Physical/psychological safety boundary shields are retained without adding review lockouts.
  if (hasBoundaryConflict) {
    return 'ADULT_CO_PLAY_PENDING_REVIEW';
  }
  return 'CHILD_INDEPENDENT';
}

export function getLeafAccessBadgeText(leaf: LeafScenario): {
  badge: string;
  requiresAdultCoPlay: boolean;
  reviewNotice: string;
} {
  const classification = classifyLeafScenarioAccess(leaf);
  if (classification === 'ADULT_CO_PLAY_PENDING_REVIEW') {
    const isPhysical =
      leaf.boundary === Boundary.PHYSICAL_SAFETY ||
      leaf.boundary === Boundary.PHYSICAL_HARM;
    return {
      badge: isPhysical ? '身体安全围栏 · 需大人陪同' : '安全围栏 · 建议大人共读',
      requiresAdultCoPlay: true,
      reviewNotice: isPhysical
        ? '涉及身体安全红线，严禁利弊权衡，需由信任的成年人陪同与指导。'
        : '涉及心理安全或人际边界，建议与信任的成年人共同阅读讨论。',
    };
  }

  if (
    FAMILY_TRANSITION_IDS.has(leaf.id) ||
    leaf.category.includes('家的形状') ||
    leaf.weight === 'medium' ||
    Boolean((leaf as { requiresAdult?: boolean }).requiresAdult)
  ) {
    return {
      badge: '亲子安心故事',
      requiresAdultCoPlay: false,
      reviewNotice: '贴近生活变化与人际相处情境，孩子可独立阅读，也很适合家长陪伴共读。',
    };
  }

  return {
    badge: '儿童可独立探索',
    requiresAdultCoPlay: false,
    reviewNotice: '日常轻情境，儿童可独立探索或随时跳过。',
  };
}
