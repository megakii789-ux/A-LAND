import type { AnimalCompanionId } from '../personalization';

/**
 * 晴雨小岛 · 四位核心伙伴唯一物种与光晕配对权威字典 (ADR-011 §C)
 * 禁止任何 UI 组件在渲染中私自混用过时物种图标（如猫头鹰/海狸）。
 * 注意：贝贝全站法定规范名称为“小海獭”。
 */
export const COMPANION_SPECIES_MAP: Readonly<Record<AnimalCompanionId, string>> = {
  guoguo_squirrel: '小松鼠',
  beibei_otter: '小海獭',
  tiantian_raccoon: '小浣熊',
  qiqi_deer: '小梅花鹿',
} as const;

export const COMPANION_AURA_CLASS_MAP: Readonly<Record<AnimalCompanionId, string>> = {
  guoguo_squirrel: 'qy-aura-guoguo',
  beibei_otter: 'qy-aura-beibei',
  tiantian_raccoon: 'qy-aura-tiantian',
  qiqi_deer: 'qy-aura-qiqi',
} as const;

export const COMPANION_DISPLAY_NAMES: Readonly<Record<AnimalCompanionId, string>> = {
  guoguo_squirrel: '小松鼠果果',
  beibei_otter: '小海獭贝贝',
  tiantian_raccoon: '小浣熊天天',
  qiqi_deer: '小鹿奇奇',
} as const;
