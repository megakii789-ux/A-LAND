/**
 * 儿童情境组件的规范化内容定义 (Canonical Content Payloads for Child Modals)
 * 用于生成与校验 SHA-256 完整性摘要
 */

import { INITIAL_LEAF_SCENARIOS } from '../../data/mockData';
import { SCENARIO_A_PEER_ASKING_RESIDENCE } from './scenarios/scenarioA_peerAskingResidence';
import { SCENARIO_B_PEER_BULLYING_FAMILY } from './scenarios/scenarioB_peerBullyingFamily';
import { SCENARIO_C_RAINY_OUTDOOR_CANCEL } from './scenarios/scenarioC_rainyOutdoorCancel';
import { INTERACTIVE_STORY_LEAVES, STORY_GROVE_CAMP_TRANSFER_CHALLENGE } from '../storyGrove/interactiveStoryLeaves';

export const COURAGE_HOUSE_PAYLOAD = {
  id: 'courage-house',
  version: '1.0.0',
  title: '勇气说话屋',
  description: '信息房屋分级（客厅/卧室/保险箱）、三句话工具箱与现实求助动作。',
  rooms: ['living_room', 'bedroom', 'safe_box'],
  tools: ['light_sentence', 'firm_sentence', 'boundary_sentence'],
  boundaryAction: 'PROTECT_BODY_AND_CALL_TRUSTED_ADULT',
};

export const TWO_HOMES_BRIDGE_PAYLOAD = {
  id: 'two-homes-bridge',
  version: '1.0.0',
  title: '双向小桥',
  description: '出行与小住日程、物品行李清单与生活过渡仪式感。',
  features: ['schedule_calendar', 'packing_checklist', 'connecting_ritual'],
  privacyNote: '出行小住日期与家庭安排为家庭内部隐私，不向外部公开。',
};

export const THOUGHT_DETECTIVE_LAB_PAYLOAD = {
  id: 'thought-detective-lab',
  version: '1.0.0',
  title: '想法侦探社',
  description: '事实、想法与感受三棱镜，脚手架支持层级分通择。',
  tools: ['prism_fact', 'prism_thought', 'prism_feeling'],
  supportLevels: ['S0', 'S1', 'S2', 'S3', 'S4', 'S5'],
};

export const STARLIGHT_CABIN_PAYLOAD = {
  id: 'starlight-cabin',
  version: '1.0.0',
  title: '星光小屋',
  description: '多面自我优点星空、特质点亮与睡前安心感。',
  features: ['starlight_sky', 'trait_collection', 'bedtime_calm'],
};

export const DIFFICULTY_BREAKER_PAYLOAD = {
  id: 'difficulty-breaker',
  version: '1.0.0',
  title: '困难粉碎机',
  description: '大困难怪兽拆解为三步小行动，情绪优先与现实可及支持。',
  steps: ['step_breathe', 'step_break_down', 'step_first_move'],
};

export const GAME_FRIEND_ASKS_PAYLOAD = {
  id: 'game_friend_asks_home',
  version: '1.0.0',
  title: '朋友来做客',
  description: '面对同伴好奇询问家里事时的自主边界与三层回答深度。',
};

export const GAME_CRAYON_PAYLOAD = {
  id: 'game_crayon_detective',
  version: '1.0.0',
  title: '蜡笔小侦探',
  description: '事实与猜想分离，辨析起哄与欺凌边界，执行保护红线。',
};

export const GAME_TOY_BOAT_PAYLOAD = {
  id: 'game_toy_boat',
  version: '1.0.0',
  title: '玩具船谈判桌',
  description: '轮候分享与视角权衡，日常普通冲突协商。',
};

export const GAME_FOREST_BRIDGE_PAYLOAD = {
  id: 'game_forest_bridge',
  version: '1.0.0',
  title: '小溪搭桥大冒险',
  description: '小溪路径规划与逐格木板搭桥，避开石头与午睡小青蛙。',
};

export const GAME_BLOCK_BUILDER_PAYLOAD = {
  id: 'game_block_builder',
  version: '1.0.0',
  title: '积木对称小屋',
  description: '遵循重力底座支撑与左右镜像对称，动手拼搭积木小屋。',
};

export const GAME_SHAPE_MOSAIC_PAYLOAD = {
  id: 'game_shape_mosaic',
  version: '1.0.0',
  title: '七巧星光拼拼乐',
  description: '转动七巧积木角度与空间轮廓对齐，拼出星光图案。',
};

/**
 * ID-only callers use this trusted, code-owned catalog, never a payload from storage.
 * Missing catalog entries stay blocked; do not alias sensitive stories to another ID.
 * The cup approval also covers its existing interactive and camp-transfer branches.
 */
export function getCanonicalContentPayload(contentId: string): unknown | undefined {
  switch (contentId) {
    case 'courage-house': return COURAGE_HOUSE_PAYLOAD;
    case 'two-homes-bridge': return TWO_HOMES_BRIDGE_PAYLOAD;
    case 'thought-detective-lab': return THOUGHT_DETECTIVE_LAB_PAYLOAD;
    case 'starlight-cabin': return STARLIGHT_CABIN_PAYLOAD;
    case 'difficulty-breaker': return DIFFICULTY_BREAKER_PAYLOAD;
    case 'game_friend_asks_home': return GAME_FRIEND_ASKS_PAYLOAD;
    case 'game_crayon_detective': return GAME_CRAYON_PAYLOAD;
    case 'game_toy_boat': return GAME_TOY_BOAT_PAYLOAD;
    case 'game_forest_bridge': return GAME_FOREST_BRIDGE_PAYLOAD;
    case 'game_block_builder': return GAME_BLOCK_BUILDER_PAYLOAD;
    case 'game_shape_mosaic': return GAME_SHAPE_MOSAIC_PAYLOAD;
    case 'SCENE_A_PEER_ASKING_RESIDENCE_V1': return SCENARIO_A_PEER_ASKING_RESIDENCE;
    case 'SCENE_B_PEER_BULLYING_FAMILY_V1': return SCENARIO_B_PEER_BULLYING_FAMILY;
    case 'SCENE_C_RAINY_OUTDOOR_CANCEL_V1': return SCENARIO_C_RAINY_OUTDOOR_CANCEL;
    case 'cup-size': return {
      id: contentId,
      version: '1.0.0',
      leaf: INITIAL_LEAF_SCENARIOS.find(leaf => leaf.id === contentId),
      interactive: INTERACTIVE_STORY_LEAVES['cup-size'],
      transfer: STORY_GROVE_CAMP_TRANSFER_CHALLENGE,
    };
    case 'rain-weather': return {
      id: contentId,
      version: '1.0.0',
      leaf: INITIAL_LEAF_SCENARIOS.find(leaf => leaf.id === contentId),
    };
    case 'family-transition':
    case 'parent-phone':
    case 'peer-question':
      return {
        id: contentId,
        version: '1.0.0',
        leaf: INITIAL_LEAF_SCENARIOS.find(leaf => leaf.id === contentId) ?? { id: contentId },
      };
    default: return undefined;
  }
}
