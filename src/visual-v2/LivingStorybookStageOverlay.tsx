import React, { useState } from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import * as AppContextModule from '../context/AppContext';
import type { VoiceSceneId } from '../domain/voice/voiceLineRegistry';
import { sounds } from '../utils/sound';
import { speechNarrator } from '../utils/speech';

function readOptionalAppSafe(): ReturnType<typeof AppContextModule.useOptionalApp> {
  try {
    if (typeof AppContextModule.useOptionalApp === 'function') {
      return AppContextModule.useOptionalApp();
    }
  } catch {
    // Partial test mocks omitting useOptionalApp throw on Vitest namespace lookup
  }
  try {
    if (typeof AppContextModule.useApp === 'function') {
      return AppContextModule.useApp();
    }
  } catch {
    // Outside AppProvider
  }
  return undefined;
}

export type StorybookSceneTheme =
  | 'island_panoramic'
  | 'four_companions'
  | 'weather_observatory'
  | 'starlight_loft'
  | 'detective_telescope'
  | 'empathy_bridge'
  | 'story_grove'
  | 'courage_house'
  | 'difficulty_breaker'
  | 'calm_pond'
  | 'game_crayon_detective'
  | 'game_toy_boat'
  | 'game_friend_asks'
  | 'game_transfer_lab';

export interface DiegeticStagePropSpec {
  id: string;
  icon: string;
  label: string;
  pinyin: string;
  voiceText: string;
  effectLabel: string;
  xPct: number;
  yPct: number;
  accentColor: string;
}

export const SCENE_AMBIENT_PROPS: Record<StorybookSceneTheme, readonly DiegeticStagePropSpec[]> = {
  island_panoramic: [
    {
      id: 'prop-island-rainbow',
      icon: '🌈',
      label: '点亮彩虹桥',
      pinyin: 'Diǎnliàng Cǎihóngqiáo',
      voiceText: '哇！一道暖洋洋的七彩彩虹横跨在晴雨小岛的天空上啦！',
      effectLabel: '彩虹横跨小岛天空',
      xPct: 22,
      yPct: 11,
      accentColor: '#F59E0B',
    },
    {
      id: 'prop-island-windmill',
      icon: '🎐',
      label: '轻吹海风铃',
      pinyin: 'Qīngchuī Hǎifēnglíng',
      voiceText: '叮铃铃，温柔的海风吹过树屋，风车和风铃一起唱歌呢。',
      effectLabel: '海风风铃轻轻歌唱',
      xPct: 78,
      yPct: 11,
      accentColor: '#0EA5E9',
    },
    {
      id: 'prop-island-lanterns',
      icon: '🏮',
      label: '唤醒萤火灯',
      pinyin: 'Huànxǐng Yínghuǒdēng',
      voiceText: '金色的小萤火虫提着灯笼飞出来啦，整座小岛都亮晶晶的。',
      effectLabel: '金色萤火虫漫天飞舞',
      xPct: 22,
      yPct: 81,
      accentColor: '#10B981',
    },
  ],
  four_companions: [
    {
      id: 'prop-comp-acorn',
      icon: '🌰',
      label: '果果的发光松果',
      pinyin: 'Guǒguo de Fāguāng Sōngguǒ',
      voiceText: '小松鼠果果把发光的松果借给你，陪你细心收集森林里的每一处秘密线索！',
      effectLabel: '松果绽放暖金星尘',
      xPct: 20,
      yPct: 32,
      accentColor: '#F59E0B',
    },
    {
      id: 'prop-comp-shell',
      icon: '🐚',
      label: '贝贝的听海贝壳',
      pinyin: 'Bèibei de Tīnghǎi Bèiké',
      voiceText: '小海獭贝贝举起贝壳，听见海浪慢慢吸气、慢慢呼气的声音。',
      effectLabel: '贝壳泛起温柔水波',
      xPct: 52,
      yPct: 25,
      accentColor: '#06B6D4',
    },
    {
      id: 'prop-comp-lantern',
      icon: '✨',
      label: '天天与奇奇的星灯',
      pinyin: 'Tiāntian yǔ Qíqi de Xīngdēng',
      voiceText: '小浣熊天天陪你把难题拆成小步，小鹿奇奇陪你退后一步听听心跳声！',
      effectLabel: '树屋飘起温暖星光',
      xPct: 82,
      yPct: 32,
      accentColor: '#EC4899',
    },
  ],
  weather_observatory: [
    {
      id: 'prop-weather-vane',
      icon: '🧭',
      label: '拨动黄铜风向标',
      pinyin: 'Bōdòng Huángtóng Fēngxiàngbiāo',
      voiceText: '黄铜风向标转呀转，不管是晴天还是下雨天，小岛都欢迎你。',
      effectLabel: '风向标旋转起金色微风',
      xPct: 22,
      yPct: 34,
      accentColor: '#0284C7',
    },
    {
      id: 'prop-weather-prism',
      icon: '🔮',
      label: '点亮云端水晶球',
      pinyin: 'Diǎnliàng Yúnduān Shuǐjīngqiú',
      voiceText: '水晶球映出你心里的天气，每一种天气都有自己的小秘密。',
      effectLabel: '水晶球折射出七彩光晕',
      xPct: 50,
      yPct: 26,
      accentColor: '#F59E0B',
    },
    {
      id: 'prop-weather-chime',
      icon: '🌧️',
      label: '听听晴雨玻璃铃',
      pinyin: 'Tīngting Qíngyǔ Bōlilíng',
      voiceText: '叮咚！雨滴落在玻璃屋顶上，像在弹一首好听的钢琴曲。',
      effectLabel: '玻璃屋顶泛起晶莹水花',
      xPct: 78,
      yPct: 36,
      accentColor: '#14B8A6',
    },
  ],
  starlight_loft: [
    {
      id: 'prop-star-jar',
      icon: '🫙',
      label: '摇晃星光许愿瓶',
      pinyin: 'Yáohuàng Xīngguāng Xǔyuànpíng',
      voiceText: '许愿瓶里的小星星跳起舞来，每一颗都是你今天努力的脚印。',
      effectLabel: '许愿瓶升起金色星芒',
      xPct: 24,
      yPct: 40,
      accentColor: '#F59E0B',
    },
    {
      id: 'prop-star-telescope',
      icon: '🔭',
      label: '仰望夜空星座',
      pinyin: 'Yǎngwàng Yèkōng Xīngzuò',
      voiceText: '看呀，夜空里的星星连成了一只温暖的小熊，正朝你眨眼睛呢。',
      effectLabel: '夜空点亮闪耀星座线',
      xPct: 54,
      yPct: 26,
      accentColor: '#8B5CF6',
    },
    {
      id: 'prop-star-sprout',
      icon: '🌱',
      label: '浇灌强项小嫩芽',
      pinyin: 'Jiāoguàn Qiángxiàng Xiǎonènyá',
      voiceText: '小嫩芽喝饱了星光露水，又长高了一点点！',
      effectLabel: '强项嫩芽绽放翠绿柔光',
      xPct: 80,
      yPct: 42,
      accentColor: '#10B981',
    },
  ],
  detective_telescope: [
    {
      id: 'prop-det-magnifier',
      icon: '🔍',
      label: '擦亮黄铜放大镜',
      pinyin: 'Cāliàng Huángtóng Fàngdàjìng',
      voiceText: '擦亮放大镜，亲眼看到的才是真证据，脑子里乱猜的只是小乌云。',
      effectLabel: '放大镜射出金色聚光束',
      xPct: 24,
      yPct: 36,
      accentColor: '#D97706',
    },
    {
      id: 'prop-det-telescope',
      icon: '🔭',
      label: '望一望黄铜望远镜',
      pinyin: 'Wàngyiwàng Huángtóng Wàngyuǎnjìng',
      voiceText: '哇！用黄铜望远镜退后看一看，一件事可以有好几种不同的可能哦。',
      effectLabel: '黄铜望远镜闪出金色星标',
      xPct: 52,
      yPct: 26,
      accentColor: '#5A3F1B',
    },
    {
      id: 'prop-det-lantern',
      icon: '🕯️',
      label: '点亮线索提灯',
      pinyin: 'Diǎnliàng Xiànsuǒ Tídēng',
      voiceText: '温暖的提灯照亮了桌面，所有的线索卡片都看得清清楚楚啦。',
      effectLabel: '阁楼桌面泛起琥珀暖光',
      xPct: 78,
      yPct: 38,
      accentColor: '#F59E0B',
    },
  ],
  empathy_bridge: [
    {
      id: 'prop-bridge-shell',
      icon: '🐚',
      label: '吹响双岸传声螺',
      pinyin: 'Chuīxiǎng Shuāng’àn Chuánshēngluó',
      voiceText: '呜——传声海螺把你的想念传出去，身边和远方的家人都牵挂着你。',
      effectLabel: '彩色声波光环飞越拱桥',
      xPct: 22,
      yPct: 38,
      accentColor: '#6366F1',
    },
    {
      id: 'prop-bridge-boat',
      icon: '⛵',
      label: '放漂星光小纸船',
      pinyin: 'Fàngpiāo Xīngguāng Xiǎozhǐchuán',
      voiceText: '小纸船顺着清澈的溪水漂呀漂，把暖暖的小屋和远方连在一起。',
      effectLabel: '溪流泛起金色水波涟漪',
      xPct: 50,
      yPct: 68,
      accentColor: '#0EA5E9',
    },
    {
      id: 'prop-bridge-lantern',
      icon: '🏮',
      label: '点亮桥头引路灯',
      pinyin: 'Diǎnliàng Qiáotóu Yǐnlùdēng',
      voiceText: '桥头的暖灯亮起来啦，不管出门小住还是回家，路上都亮堂堂的。',
      effectLabel: '两岸花桥同时亮起暖光',
      xPct: 78,
      yPct: 38,
      accentColor: '#F59E0B',
    },
  ],
  story_grove: [
    {
      id: 'prop-story-leaves',
      icon: '🍂',
      label: '摇落发光金树叶',
      pinyin: 'Yáoluò Fāguāng Jīnshùyè',
      voiceText: '哗啦啦，古树爷爷摇落一片金树叶，每片叶子上都藏着一个故事。',
      effectLabel: '金色故事树叶缓缓飘落',
      xPct: 24,
      yPct: 28,
      accentColor: '#F59E0B',
    },
    {
      id: 'prop-story-cup',
      icon: '🥛',
      label: '看看桌上的水杯',
      pinyin: 'Kànkan Zhuō shàng de Shuǐbēi',
      voiceText: '站在高凳子和矮凳子看同一个杯子，看到的样子居然不一样呢！',
      effectLabel: '桌面水杯泛起奇妙视角光环',
      xPct: 52,
      yPct: 54,
      accentColor: '#10B981',
    },
    {
      id: 'prop-story-firefly',
      icon: '✨',
      label: '点亮树洞读书灯',
      pinyin: 'Diǎnliàng Shùdòng Dúshūdēng',
      voiceText: '树洞里的萤火读书灯亮起来了，我们一起听听森林里的故事吧。',
      effectLabel: '树洞书屋洒满柔和暖光',
      xPct: 78,
      yPct: 34,
      accentColor: '#0EA5E9',
    },
  ],
  courage_house: [
    {
      id: 'prop-courage-hearth',
      icon: '🔥',
      label: '添一块暖心柴火',
      pinyin: 'Tiān Yī Kuài Nuǎnxīn Cháihuǒ',
      voiceText: '噼里啪啦，壁炉里的火苗暖洋洋的，让紧张的小肚子慢慢放松下来。',
      effectLabel: '壁炉升起温暖橙色星火',
      xPct: 24,
      yPct: 45,
      accentColor: '#F97316',
    },
    {
      id: 'prop-courage-window',
      icon: 'stained_glass',
      label: '擦亮玫瑰花彩窗',
      pinyin: 'Cāliàng Méiguihuā Cǎichuāng',
      voiceText: '阳光透过玫瑰彩窗照进来，你可以温和又清楚地说出自己的需要。',
      effectLabel: '玫瑰彩窗投下七彩光斑',
      xPct: 50,
      yPct: 25,
      accentColor: '#EC4899',
    },
    {
      id: 'prop-courage-shield',
      icon: '🛡️',
      label: '摸摸勇气小木盾',
      pinyin: 'Mōmo Yǒngqì Xiǎomùdùn',
      voiceText: '勇气不是不害怕，而是心里轻轻害怕的时候，也敢试着说出一句话。',
      effectLabel: '勇气木盾绽放柔和金光',
      xPct: 78,
      yPct: 42,
      accentColor: '#F59E0B',
    },
  ],
  difficulty_breaker: [
    {
      id: 'prop-breaker-wheel',
      icon: '⚙️',
      label: '转动溪畔大水车',
      pinyin: 'Zhuàndòng Xīpàn Dàshuǐchē',
      voiceText: '哗啦哗啦！水车带动木齿轮转起来，帮我们把大石头拆成小碎块。',
      effectLabel: '水车齿轮欢快加速旋转',
      xPct: 22,
      yPct: 40,
      accentColor: '#EA580C',
    },
    {
      id: 'prop-breaker-mallet',
      icon: '🔨',
      label: '轻敲发光小木槌',
      pinyin: 'Qīngqiāo Fāguāng Xiǎomùchuí',
      voiceText: '笃笃笃！小木槌轻轻一敲，吓人的大难题就变成三块好走的小踏脚石啦。',
      effectLabel: '大石头裂开绽放三道星光',
      xPct: 52,
      yPct: 48,
      accentColor: '#F59E0B',
    },
    {
      id: 'prop-breaker-stepping',
      icon: '🪨',
      label: '点亮溪流踏脚石',
      pinyin: 'Diǎnliàng Xīliú Tàjiǎoshí',
      voiceText: '第一步、第二步、第三步，每次只踩眼前最小的一块石头就够啦！',
      effectLabel: '溪流踏脚石依次点亮',
      xPct: 80,
      yPct: 56,
      accentColor: '#10B981',
    },
  ],
  calm_pond: [
    {
      id: 'prop-calm-lotus',
      icon: '🪷',
      label: '轻触荷花呼吸球',
      pinyin: 'Qīngchù Héhuā Hūxīqiú',
      voiceText: '荷花慢慢张开——吸气闻花香；荷花轻轻合拢——呼气吹蒲公英。',
      effectLabel: '荷池泛起4秒同心呼吸波纹',
      xPct: 50,
      yPct: 52,
      accentColor: '#14B8A6',
    },
    {
      id: 'prop-calm-willow',
      icon: '🌿',
      label: '拂过垂柳绿丝绦',
      pinyin: 'Fúguò Chuíliǔ Lǜsītāo',
      voiceText: '沙沙沙，柳条在微风里轻轻摇摆，你的肩膀也可以松松地垂下来。',
      effectLabel: '翠绿柳叶洒下清凉光点',
      xPct: 22,
      yPct: 30,
      accentColor: '#10B981',
    },
    {
      id: 'prop-calm-frog',
      icon: '🐸',
      label: '听听荷叶小水滴',
      pinyin: 'Tīngting Héyè Xiǎoshuǐdī',
      voiceText: '滴答、滴答，水珠滚落进池塘里，心里一下子安静下来了。',
      effectLabel: '池塘升起柔和薄荷色萤光',
      xPct: 78,
      yPct: 46,
      accentColor: '#0EA5E9',
    },
  ],
  game_crayon_detective: [
    {
      id: 'prop-game-crayon-curtain',
      icon: '🪟',
      label: '掀开阳光小窗帘',
      pinyin: 'Xiānkāi Yángguāng Xiǎochuānglián',
      voiceText: '轻轻掀开窗帘看一看，桌角是不是留着彩笔画过的痕迹呀？',
      effectLabel: '窗台洒入暖金侦探聚光',
      xPct: 25,
      yPct: 38,
      accentColor: '#F59E0B',
    },
    {
      id: 'prop-game-crayon-box',
      icon: '🖍️',
      label: '点点彩虹蜡笔盒',
      pinyin: 'Diǎndian Cǎihóng Làbǐhé',
      voiceText: '先别急着怪小伙伴，我们用眼睛找一找真正的蜡笔线索吧！',
      effectLabel: '蜡笔盒跃出彩色星尘',
      xPct: 75,
      yPct: 42,
      accentColor: '#10B981',
    },
  ],
  game_toy_boat: [
    {
      id: 'prop-game-boat-bell',
      icon: '🔔',
      label: '摇响木码头铜铃',
      pinyin: 'Yáoxiǎng Mùmǎtóu Tónglíng',
      voiceText: '叮当！两个人都想玩小船的时候，我们可以商量轮流当船长。',
      effectLabel: '码头铜铃荡开金色声波',
      xPct: 24,
      yPct: 36,
      accentColor: '#0EA5E9',
    },
    {
      id: 'prop-game-boat-sail',
      icon: '⛵',
      label: '鼓起小船白风帆',
      pinyin: 'Gǔqǐ Xiǎochuán Báifēngfān',
      voiceText: '微风吹鼓了小帆船，一起玩或者算好时间轮流玩都很开心！',
      effectLabel: '溪流泛起欢快水花',
      xPct: 76,
      yPct: 48,
      accentColor: '#F59E0B',
    },
  ],
  game_friend_asks: [
    {
      id: 'prop-game-friend-tea',
      icon: '🫖',
      label: '倒一杯温暖花果茶',
      pinyin: 'Dào Yī Bēi Wēnnuǎn Huāguǒchá',
      voiceText: '朋友问起家里的事，如果你不想说，可以温和地请他一起玩积木。',
      effectLabel: '茶壶飘起心形暖香蒸汽',
      xPct: 26,
      yPct: 42,
      accentColor: '#EC4899',
    },
    {
      id: 'prop-game-friend-cushion',
      icon: '🧸',
      label: '抱抱客厅软靠垫',
      pinyin: 'Bàobao Kètīng Ruǎnkàodiàn',
      voiceText: '你的感受最重要，只说自己觉得舒服的话就可以啦。',
      effectLabel: '客厅洒满柔和玫瑰色暖光',
      xPct: 74,
      yPct: 40,
      accentColor: '#F59E0B',
    },
  ],
  game_transfer_lab: [
    {
      id: 'prop-game-transfer-prism',
      icon: '🌈',
      label: '转动露台彩虹棱镜',
      pinyin: 'Zhuàndòng Lùtái Cǎihóng Léngjìng',
      voiceText: '在小岛学会的思考小魔法，回到幼儿园和家里也能用得上哦！',
      effectLabel: '露台升起双道绚丽彩虹',
      xPct: 26,
      yPct: 35,
      accentColor: '#10B981',
    },
    {
      id: 'prop-game-transfer-compass',
      icon: '🧭',
      label: '点亮小岛冒险罗盘',
      pinyin: 'Diǎnliàng Xiǎodǎo Màoxiǎn Luópán',
      voiceText: '先分清事实和猜测，再换个角度想一想，最后选个勇敢小行动！',
      effectLabel: '冒险罗盘绽放金色星芒',
      xPct: 75,
      yPct: 38,
      accentColor: '#F59E0B',
    },
  ],
};

function resolveSceneIdForTheme(theme: StorybookSceneTheme): VoiceSceneId {
  switch (theme) {
    case 'weather_observatory':
      return 'weather_station';
    case 'starlight_loft':
      return 'starlight_medals';
    case 'detective_telescope':
    case 'game_crayon_detective':
      return 'crayon_detective';
    case 'empathy_bridge':
      return 'two_homes_bridge';
    case 'story_grove':
      return 'story_grove';
    case 'difficulty_breaker':
      return 'difficulty_breaker';
    case 'calm_pond':
      return 'calm_corner';
    case 'game_toy_boat':
      return 'toy_boat_negotiation';
    case 'game_friend_asks':
      return 'friend_asks_home';
    case 'game_transfer_lab':
      return 'camp_transfer';
    case 'island_panoramic':
    case 'four_companions':
    case 'courage_house':
    default:
      return 'island_landmarks';
  }
}

export interface LivingStorybookStageOverlayProps {
  theme: StorybookSceneTheme;
  /** Compact mode for smaller scene headers (hides prop labels on mobile to keep canvas clean) */
  compact?: boolean;
  /** Layout props in a non-overlapping top flow strip on <1024px viewports */
  flowProps?: boolean;
  /** Visual rendering mode: interactive clickable hotspots (default) or ambient-only wash without hotspots */
  mode?: 'interactive' | 'ambient-only';
  /** Optional explicit speaker companionId override */
  speakerId?: string;
  /** Optional explicit voice sceneId override */
  sceneId?: VoiceSceneId;
  /** Optional callback when a child taps a diegetic stage prop */
  onPropTriggered?: (prop: DiegeticStagePropSpec) => void;
}

/**
 * LivingStorybookStageOverlay — Stage 12.0 核工业级 2.5D 绘本场景动态光影、标准拼音与环境彩蛋融合层
 * 对标 #001 Pok Pok, #059 Vooks, #061 Cozy Grove, #063 Monument Valley 2, #067 Hoa, #071 Townscaper, #072 Hidden Folks
 */
export const LivingStorybookStageOverlay: React.FC<LivingStorybookStageOverlayProps> = ({
  theme,
  compact = false,
  flowProps = false,
  mode = 'interactive',
  speakerId,
  sceneId,
  onPropTriggered,
}) => {
  const app = readOptionalAppSafe();
  const propsList = SCENE_AMBIENT_PROPS[theme] || SCENE_AMBIENT_PROPS.island_panoramic;
  const [activePropId, setActivePropId] = useState<string | null>(null);
  const [burstCounter, setBurstCounter] = useState<number>(0);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const activeSpeakerId =
    speakerId ||
    app?.personalization?.companionId ||
    speechNarrator.getCommittedCompanionId?.() ||
    'guoguo_squirrel';
  const resolvedSceneId = sceneId || resolveSceneIdForTheme(theme);

  const handleTapProp = (e: React.MouseEvent, prop: DiegeticStagePropSpec) => {
    e.stopPropagation();
    sounds.playBell();
    setActivePropId(prop.id);
    setBurstCounter((c) => c + 1);
    setStatusBanner(`✨ ${prop.effectLabel}`);
    speechNarrator.speak(prop.voiceText, undefined, undefined, {
      speakerId: activeSpeakerId,
      sceneId: resolvedSceneId,
    });
    if (onPropTriggered) {
      onPropTriggered(prop);
    }
  };

  return (
    <div
      data-testid={`living-storybook-stage-overlay-${theme}`}
      data-reduced-motion={app?.reducedMotion ? 'true' : 'false'}
      className={
        flowProps
          ? 'relative w-full pointer-events-none select-none z-25'
          : 'absolute inset-0 pointer-events-none overflow-hidden select-none z-15'
      }
    >
      {!flowProps && (
        <>
          {/* 1. 水彩绘本画框柔光内晕染与纸缘景深 */}
          <div
            aria-hidden="true"
            style={{
              boxShadow:
                'inset 0 0 38px rgba(72, 54, 34, 0.14), inset 0 0 24px rgba(255, 251, 235, 0.48), inset 0 0 12px rgba(251, 191, 36, 0.24)',
            }}
            className="absolute inset-0 rounded-[inherit] pointer-events-none"
          />

          {/* 2. 动态丁达尔暖金体积光束与漫游云影 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 675"
            preserveAspectRatio="none"
            className="qy-3d-backdrop absolute inset-0 w-full h-full pointer-events-none opacity-85"
          >
        <defs>
          <linearGradient id={`qy-sunbeam-${theme}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#FDE047" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#FFFBEB" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`qy-bloom-${theme}`} cx="50%" cy="32%" r="48%">
            <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.32" />
            <stop offset="60%" stopColor="#FDE68A" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#FFFBEB" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`qy-rainbow-${theme}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FDA4AF" stopOpacity="0.35" />
            <stop offset="25%" stopColor="#FCD34D" stopOpacity="0.38" />
            <stop offset="50%" stopColor="#6EE7B7" stopOpacity="0.38" />
            <stop offset="75%" stopColor="#7DD3FC" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#C4B5FD" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        <ellipse
          cx="600"
          cy="190"
          rx="520"
          ry="240"
          fill={`url(#qy-bloom-${theme})`}
          className="qy-anim-breathe-slow"
        />

        <polygon
          points="140,-20 340,-20 640,675 360,675"
          fill={`url(#qy-sunbeam-${theme})`}
          className="qy-anim-sunbeam"
        />
        <polygon
          points="560,-20 780,-20 1080,675 760,675"
          fill={`url(#qy-sunbeam-${theme})`}
          className="qy-anim-sunbeam-delayed"
        />

        {(activePropId === 'prop-island-rainbow' ||
          activePropId === 'prop-weather-prism' ||
          activePropId === 'prop-game-transfer-prism' ||
          theme === 'game_transfer_lab' ||
          theme === 'weather_observatory') && (
          <path
            d="M 120 520 Q 600 60 1080 520"
            fill="none"
            stroke={`url(#qy-rainbow-${theme})`}
            strokeWidth="28"
            strokeLinecap="round"
            className="qy-anim-breathe-slow"
          />
        )}

        <g className="qy-anim-cloud-drift" opacity="0.45">
          <path
            d="M80 110 Q130 85 180 110 T280 110"
            fill="none"
            stroke="#FFFBEB"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="135" cy="95" r="22" fill="#FFFBEB" opacity="0.45" />
          <circle cx="165" cy="92" r="28" fill="#FFFBEB" opacity="0.45" />
          <circle cx="195" cy="98" r="20" fill="#FFFBEB" opacity="0.45" />
        </g>

        <g className="qy-anim-cloud-drift-reverse" opacity="0.4">
          <path
            d="M820 145 Q880 120 940 145 T1040 145"
            fill="none"
            stroke="#FEF3C7"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="885" cy="128" r="20" fill="#FFFBEB" opacity="0.4" />
          <circle cx="915" cy="124" r="25" fill="#FFFBEB" opacity="0.4" />
        </g>

        <g className="qy-anim-ripple-pulse" opacity="0.55">
          <ellipse
            cx="600"
            cy="580"
            rx="110"
            ry="24"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.5"
            strokeDasharray="10 8"
          />
          <ellipse
            cx="600"
            cy="580"
            rx="165"
            ry="36"
            fill="none"
            stroke="#BAE6FD"
            strokeWidth="1.8"
            strokeDasharray="14 10"
          />
        </g>

        <g className="qy-anim-fireflies">
          <circle cx="210" cy="460" r="5" fill="#FDE047" opacity="0.85" />
          <circle cx="210" cy="460" r="12" fill="#FEF08A" opacity="0.3" />
          <circle cx="430" cy="320" r="4.5" fill="#6EE7B7" opacity="0.8" />
          <circle cx="430" cy="320" r="11" fill="#A7F3D0" opacity="0.28" />
          <circle cx="740" cy="280" r="5.5" fill="#FDE047" opacity="0.9" />
          <circle cx="740" cy="280" r="14" fill="#FEF08A" opacity="0.32" />
          <circle cx="960" cy="420" r="4.5" fill="#FDBA74" opacity="0.85" />
          <circle cx="620" cy="490" r="5" fill="#FDE047" opacity="0.85" />
          <circle cx="320" cy="210" r="4" fill="#BAE6FD" opacity="0.8" />
        </g>
      </svg>
        </>
      )}

      {/* 3. 场景内嵌可点触绘本彩蛋道具层（带标准汉语拼音标注；<1024px 流式防重叠排列，1024px+ 舞台坐标精定位） */}
      {mode !== 'ambient-only' && (
      <div
        className={
          flowProps
            ? 'relative z-26 flex flex-wrap items-center justify-center gap-3 px-2 py-1.5 pointer-events-none'
            : 'absolute inset-0 pointer-events-none z-20'
        }
      >
        {propsList.map((prop) => {
          const isTriggered = activePropId === prop.id;
          const propButton = (
            <button
              key={flowProps ? prop.id : undefined}
              type="button"
              data-testid={`stage-ambient-prop-${prop.id}`}
              onClick={(e) => handleTapProp(e, prop)}
              aria-label={`场景互动彩蛋：${prop.label}（${prop.pinyin}），点击听声音与特效`}
              style={{ borderColor: prop.accentColor }}
              className={`pointer-events-auto relative min-w-[56px] min-h-[56px] group flex items-center justify-center rounded-full border-1.5 cursor-pointer ${
                flowProps
                  ? 'qy-3d-clay-pill w-14 h-14 p-0 gap-0.5 md:w-auto md:h-auto md:px-3 md:py-1.5 md:gap-1.5'
                  : 'qy-3d-clay-pill qy-3d-standee gap-1.5 px-3 py-1.5'
              } backdrop-blur-xs focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                isTriggered
                  ? 'bg-[#F8F0DF]/95 ring-4 ring-[#CFA66B]/55'
                  : 'bg-[#FAF7F0]/90 hover:bg-[#F3EEE3]/95'
              }`}
            >
              <span
                aria-hidden="true"
                style={{ borderColor: prop.accentColor }}
                className="absolute -inset-1 rounded-full border opacity-55 qy-anim-halo-pulse pointer-events-none"
              />

              <span className="text-sm sm:text-base leading-none shrink-0 drop-shadow-xs">
                {prop.icon === 'stained_glass' ? '🌸' : prop.icon}
              </span>

              {!compact && (
                <span className="hidden md:flex flex-col items-start leading-none">
                  <span
                    data-testid={`stage-ambient-prop-pinyin-${prop.id}`}
                    className="text-xs font-bold text-[#6C6359] tracking-wide"
                  >
                    {prop.pinyin}
                  </span>
                  <span className="text-xs font-black text-[#2A2622] whitespace-nowrap mt-0.5">
                    {prop.label}
                  </span>
                </span>
              )}

              <Volume2 className="w-3 h-3 text-[#6C6359] opacity-80 group-hover:opacity-100 shrink-0" />

              {isTriggered && (
                <span
                  key={burstCounter}
                  aria-hidden="true"
                  className="absolute -top-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#F0D59B] text-[#3A280F] border border-[#CFA66B] text-xs font-black whitespace-nowrap shadow-md animate-bounce motion-reduce:animate-none pointer-events-none"
                >
                  ✨ {prop.effectLabel}
                </span>
              )}
            </button>
          );

          if (flowProps) {
            return propButton;
          }

          return (
            <div
              key={prop.id}
              className="absolute pointer-events-none"
              style={{
                left: `${prop.xPct}%`,
                top: `${prop.yPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              {propButton}
            </div>
          );
        })}
      </div>
      )}

      {statusBanner && compact && mode !== 'ambient-only' && (
        <div
          data-testid="living-stage-prop-feedback"
          className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full qy-glass-wood border border-[#CFA66B] text-[#2A2622] text-xs font-black shadow-md flex items-center gap-1.5 whitespace-nowrap pointer-events-none"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#A66E2E] shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}
    </div>
  );
};

export const STAGE_PROPS_BY_THEME = SCENE_AMBIENT_PROPS;
