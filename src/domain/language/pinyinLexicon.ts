/**
 * 晴雨小岛 · Stage 12.0 幼小衔接（5–7 岁）标准汉语拼音、多音字轻声与全域文案一致性词典
 * 依据标准：
 * 1. 《中华人民共和国国家通用语言文字法》
 * 2. GB/T 16159-2012《汉语拼音正词法基本规则》
 * 3. 《现代汉语词典》（第 7 版）字音与轻声规范
 */

import type { AnimalCompanionId } from '../personalization/types';

export type PinyinLandmarkId =
  | 'weather'
  | 'starlight'
  | 'detective'
  | 'bridge'
  | 'story'
  | 'courage'
  | 'breaker'
  | 'calm'
  | 'cabin';

export interface RubyToken {
  readonly char: string;
  readonly py: string;
}

export interface LandmarkPinyinSpec {
  readonly id: PinyinLandmarkId;
  readonly title: string;
  readonly pinyin: string;
  readonly zoneLabel: string;
  readonly zonePinyin: string;
  readonly badgeText: string;
  readonly badgePinyin: string;
  readonly rubyTokens: readonly RubyToken[];
  /** Canonical prebaked studio Neural TTS voice prompt */
  readonly canonicalVoicePrompt: string;
}

export interface CompanionPinyinSpec {
  readonly id: AnimalCompanionId;
  readonly name: string;
  readonly namePinyin: string;
  readonly animal: string;
  readonly animalPinyin: string;
  readonly fullTitle: string;
  readonly fullPinyin: string;
  readonly traitDescription: string;
  readonly traitPinyin: string;
  readonly rubyTokens: readonly RubyToken[];
}

export interface MiniGamePinyinSpec {
  readonly id:
    | 'game_crayon_detective'
    | 'game_toy_boat'
    | 'game_friend_asks_home'
    | 'game_transfer_lab'
    | 'game_forest_bridge'
    | 'game_block_builder'
    | 'game_shape_mosaic';
  readonly hubKey:
    | 'detective'
    | 'boat'
    | 'friend_asks'
    | 'transfer'
    | 'forest_bridge'
    | 'block_builder'
    | 'shape_mosaic';
  readonly title: string;
  readonly pinyin: string;
  readonly subtitle: string;
  readonly rubyTokens: readonly RubyToken[];
}

export interface PolyphoneCalibrationEntry {
  readonly word: string;
  readonly standardPinyin: string;
  readonly wrongPinyinToAvoid: string;
  readonly linguisticRule: string;
  readonly contextExample: string;
}

/**
 * 1. 八大地标官方统一名称、汉语拼音正词法与轻声校准表
 * 关键正音：
 * - 念头 (Niàntou)：“头”在此处为词缀，读轻声 tou（非二声 tóu）
 * - 故事 (Gùshi)：“事”读轻声 shi（非四声 shì）
 * - 困难 (Kùnnan)：“难”在“困难”中读轻声 nan（非二声 nán）
 * - 绿草 (Lǜcǎo)：“绿”须保留韵母 ü（lǜ，严禁误写为 lv 或 lu）
 */
export const LANDMARK_PINYIN_LEXICON: Record<
  PinyinLandmarkId,
  LandmarkPinyinSpec
> = {
  weather: {
    id: 'weather',
    title: '情绪天气站',
    pinyin: 'Qíngxù Tiānqì Zhàn',
    zoneLabel: '云巅琉璃观象台',
    zonePinyin: 'Yúndiān Liúlí Guānxiàngtái',
    badgeText: '感知情绪',
    badgePinyin: 'Gǎnzhī Qíngxù',
    rubyTokens: [
      { char: '情', py: 'qíng' },
      { char: '绪', py: 'xù' },
      { char: '天', py: 'tiān' },
      { char: '气', py: 'qì' },
      { char: '站', py: 'zhàn' },
    ],
    canonicalVoicePrompt:
      '挑选今天头顶的天气。晴、阴、雨、雷、雾，或者不想选，都可以。',
  },
  starlight: {
    id: 'starlight',
    title: '星光木屋',
    pinyin: 'Xīngguāng Mùwū',
    zoneLabel: '树顶星灯阁楼',
    zonePinyin: 'Shùdǐng Xīngdēng Gélóu',
    badgeText: '温暖回顾',
    badgePinyin: 'Wēnnuǎn Huígù',
    rubyTokens: [
      { char: '星', py: 'xīng' },
      { char: '光', py: 'guāng' },
      { char: '木', py: 'mù' },
      { char: '屋', py: 'wū' },
    ],
    canonicalVoicePrompt:
      '这里是星光木屋。在夜空树梢上点亮属于你的爱好、特长与好朋友，每一块拼图都在照亮闪闪发光的你。',
  },
  detective: {
    id: 'detective',
    title: '念头侦探社',
    pinyin: 'Niàntou Zhēntàn Shè',
    zoneLabel: '黄铜望远镜阁楼',
    zonePinyin: 'Huángtóng Wàngyuǎnjìng Gélóu',
    badgeText: '找证据',
    badgePinyin: 'Zhǎo Zhèngjù',
    rubyTokens: [
      { char: '念', py: 'niàn' },
      { char: '头', py: 'tou' },
      { char: '侦', py: 'zhēn' },
      { char: '探', py: 'tàn' },
      { char: '社', py: 'shè' },
    ],
    canonicalVoicePrompt:
      '这里是念头侦探社。在这里当个聪明的小侦探，用放大镜看清楚眼前发生的事情，不凭感觉瞎猜。',
  },
  bridge: {
    id: 'bridge',
    title: '双向小桥',
    pinyin: 'Shuāngxiàng Xiǎoqiáo',
    zoneLabel: '溪流双岸花桥',
    zonePinyin: 'Xīliú Shuāng’àn Huāqiáo',
    badgeText: '安心连接',
    badgePinyin: 'Ānxīn Liánjiē',
    rubyTokens: [
      { char: '双', py: 'shuāng' },
      { char: '向', py: 'xiàng' },
      { char: '小', py: 'xiǎo' },
      { char: '桥', py: 'qiáo' },
    ],
    canonicalVoicePrompt:
      '这里是双向小桥。去长辈家或另一边小住的时候，每个人心里可能会有不一样的感受，也可能平平常常。先点点看你现在有什么感觉吧！',
  },
  story: {
    id: 'story',
    title: '故事林',
    pinyin: 'Gùshi Lín',
    zoneLabel: '金叶古树书屋',
    zonePinyin: 'Jīnyè Gǔshù Shūwū',
    badgeText: '多角度思考',
    badgePinyin: 'Duō Jiǎodù Sīkǎo',
    rubyTokens: [
      { char: '故', py: 'gù' },
      { char: '事', py: 'shi' },
      { char: '林', py: 'lín' },
    ],
    canonicalVoicePrompt:
      '这里是故事林。古老的大树下有一本本好看的绘本，跟小动物们一起看看他们是怎样想办法的。',
  },
  courage: {
    id: 'courage',
    title: '勇气小屋',
    pinyin: 'Yǒngqì Xiǎowū',
    zoneLabel: '玫瑰彩窗木屋',
    zonePinyin: 'Méigui Cǎichuāng Mùwū',
    badgeText: '温和表达',
    badgePinyin: 'Wēnhé Biǎodá',
    rubyTokens: [
      { char: '勇', py: 'yǒng' },
      { char: '气', py: 'qì' },
      { char: '小', py: 'xiǎo' },
      { char: '屋', py: 'wū' },
    ],
    canonicalVoicePrompt:
      '这里是勇气小屋。在这里练习大声说出不，学会把心里的困惑和委屈讲给信任的大人听。',
  },
  breaker: {
    id: 'breaker',
    title: '大困难拆解台',
    pinyin: 'Dà Kùnnan Chāijiě Tái',
    zoneLabel: '溪畔水车工坊',
    zonePinyin: 'Xīpàn Shuǐchē Gōngfāng',
    badgeText: '拆小步',
    badgePinyin: 'Chāi Xiǎobù',
    rubyTokens: [
      { char: '大', py: 'dà' },
      { char: '困', py: 'kùn' },
      { char: '难', py: 'nan' },
      { char: '拆', py: 'chāi' },
      { char: '解', py: 'jiě' },
      { char: '台', py: 'tái' },
    ],
    canonicalVoicePrompt:
      '这里是大困难拆解台。遇到觉得很难的事情别着急，动动手用小木槌把它敲成三小块，一步一步迈过去。',
  },
  calm: {
    id: 'calm',
    title: '绿草平静角',
    pinyin: 'Lǜcǎo Píngjìng Jiǎo',
    zoneLabel: '垂柳荷池凉亭',
    zonePinyin: 'Chuíliǔ Héchí Liángtíng',
    badgeText: '随时休息',
    badgePinyin: 'Suíshí Xiūxi',
    rubyTokens: [
      { char: '绿', py: 'lǜ' },
      { char: '草', py: 'cǎo' },
      { char: '平', py: 'píng' },
      { char: '静', py: 'jìng' },
      { char: '角', py: 'jiǎo' },
    ],
    canonicalVoicePrompt:
      '这里是绿草平静角。如果觉得有点累或者心里噗通噗通跳，就来这里跟着圆圈深呼吸，随时可以停下来休息。',
  },
  cabin: {
    id: 'cabin',
    title: '星光木屋',
    pinyin: 'Xīngguāng Mùwū',
    zoneLabel: '树顶星灯阁楼',
    zonePinyin: 'Shùdǐng Xīngdēng Gélóu',
    badgeText: '温暖回顾',
    badgePinyin: 'Wēnnuǎn Huígù',
    rubyTokens: [
      { char: '星', py: 'xīng' },
      { char: '光', py: 'guāng' },
      { char: '木', py: 'mù' },
      { char: '屋', py: 'wū' },
    ],
    canonicalVoicePrompt:
      '这里是星光木屋。在夜空树梢上点亮属于你的爱好、特长与好朋友，每一块拼图都在照亮闪闪发光的你。',
  },
};

/**
 * 2. 四位动物伙伴官方统一名称、物种与汉语拼音规范表
 * 关键正音：
 * - 果果 (Guǒguo)、贝贝 (Bèibei)、天天 (Tiāntian)、奇奇 (Qíqi)：叠字人名后字读轻声
 * - 小海獭 (Xiǎo Hǎitǎ)：“獭”读三声 tǎ（严禁误读为 lài）
 * - 小浣熊 (Xiǎo Huànxióng)：“浣”读四声 huàn（严禁误读为 wǎn）
 */
export const COMPANION_PINYIN_LEXICON: Record<AnimalCompanionId, CompanionPinyinSpec> = {
  guoguo_squirrel: {
    id: 'guoguo_squirrel',
    name: '果果',
    namePinyin: 'Guǒguo',
    animal: '小松鼠',
    animalPinyin: 'Xiǎo Sōngshǔ',
    fullTitle: '小松鼠果果',
    fullPinyin: 'Xiǎo Sōngshǔ Guǒguo',
    traitDescription: '细心观察、整理线索',
    traitPinyin: 'Xìxīn Guānchá · Zhěnglǐ Xiànsuǒ',
    rubyTokens: [
      { char: '小', py: 'xiǎo' },
      { char: '松', py: 'sōng' },
      { char: '鼠', py: 'shǔ' },
      { char: '果', py: 'guǒ' },
      { char: '果', py: 'guo' },
    ],
  },
  beibei_otter: {
    id: 'beibei_otter',
    name: '贝贝',
    namePinyin: 'Bèibei',
    animal: '小海獭',
    animalPinyin: 'Xiǎo Hǎitǎ',
    fullTitle: '小海獭贝贝',
    fullPinyin: 'Xiǎo Hǎitǎ Bèibei',
    traitDescription: '温和平静、放松深呼吸',
    traitPinyin: 'Wēnhé Píngjìng · Fàngsōng Shēnhūxī',
    rubyTokens: [
      { char: '小', py: 'xiǎo' },
      { char: '海', py: 'hǎi' },
      { char: '獭', py: 'tǎ' },
      { char: '贝', py: 'bèi' },
      { char: '贝', py: 'bei' },
    ],
  },
  tiantian_raccoon: {
    id: 'tiantian_raccoon',
    name: '天天',
    namePinyin: 'Tiāntian',
    animal: '小浣熊',
    animalPinyin: 'Xiǎo Huànxióng',
    fullTitle: '小浣熊天天',
    fullPinyin: 'Xiǎo Huànxióng Tiāntian',
    traitDescription: '动手拆解、化大为小',
    traitPinyin: 'Dòngshǒu Chāijiě · Huà Dà Wéi Xiǎo',
    rubyTokens: [
      { char: '小', py: 'xiǎo' },
      { char: '浣', py: 'huàn' },
      { char: '熊', py: 'xióng' },
      { char: '天', py: 'tiān' },
      { char: '天', py: 'tian' },
    ],
  },
  qiqi_deer: {
    id: 'qiqi_deer',
    name: '奇奇',
    namePinyin: 'Qíqi',
    animal: '小鹿',
    animalPinyin: 'Xiǎo Lù',
    fullTitle: '小鹿奇奇',
    fullPinyin: 'Xiǎo Lù Qíqi',
    traitDescription: '敏锐感受、退后一步',
    traitPinyin: 'Mǐnruì Gǎnshòu · Tuìhòu Yī Bù',
    rubyTokens: [
      { char: '小', py: 'xiǎo' },
      { char: '鹿', py: 'lù' },
      { char: '奇', py: 'qí' },
      { char: '奇', py: 'qi' },
    ],
  },
};

/**
 * 3. 七款互动小游戏官方统一名称与汉语拼音规范表
 * 关键正音：
 * - 朋友 (Péngyou)：“友”在“朋友”中读轻声 you
 * - 挑战 (Tiǎozhàn)：“挑”在“挑战”中读三声 tiǎo（非一声 tiāo）
 */
export const MINI_GAME_PINYIN_LEXICON: Record<
  | 'game_crayon_detective'
  | 'game_toy_boat'
  | 'game_friend_asks_home'
  | 'game_transfer_lab'
  | 'game_forest_bridge'
  | 'game_block_builder'
  | 'game_shape_mosaic',
  MiniGamePinyinSpec
> = {
  game_crayon_detective: {
    id: 'game_crayon_detective',
    hubKey: 'detective',
    title: '彩色蜡笔侦探',
    pinyin: 'Cǎisè Làbǐ Zhēntàn',
    subtitle: '掀开窗帘找小松鼠藏匿线索',
    rubyTokens: [
      { char: '彩', py: 'cǎi' },
      { char: '色', py: 'sè' },
      { char: '蜡', py: 'là' },
      { char: '笔', py: 'bǐ' },
      { char: '侦', py: 'zhēn' },
      { char: '探', py: 'tàn' },
    ],
  },
  game_toy_boat: {
    id: 'game_toy_boat',
    hubKey: 'boat',
    title: '玩具小船协商记',
    pinyin: 'Wánjù Xiǎochuán Xiéshāng Jì',
    subtitle: '溪流木码头商量轮流开船',
    rubyTokens: [
      { char: '玩', py: 'wán' },
      { char: '具', py: 'jù' },
      { char: '小', py: 'xiǎo' },
      { char: '船', py: 'chuán' },
      { char: '协', py: 'xié' },
      { char: '商', py: 'shāng' },
      { char: '记', py: 'jì' },
    ],
  },
  game_friend_asks_home: {
    id: 'game_friend_asks_home',
    hubKey: 'friend_asks',
    title: '朋友来做客',
    pinyin: 'Péngyou Lái Zuòkè',
    subtitle: '阳光客厅温和勇敢表达边界',
    rubyTokens: [
      { char: '朋', py: 'péng' },
      { char: '友', py: 'you' },
      { char: '来', py: 'lái' },
      { char: '做', py: 'zuò' },
      { char: '客', py: 'kè' },
    ],
  },
  game_transfer_lab: {
    id: 'game_transfer_lab',
    hubKey: 'transfer',
    title: '独立迁移挑战',
    pinyin: 'Dúlì Qiānyí Tiǎozhàn',
    subtitle: '彩虹露台生活故事实战演练',
    rubyTokens: [
      { char: '独', py: 'dú' },
      { char: '立', py: 'lì' },
      { char: '迁', py: 'qiān' },
      { char: '移', py: 'yí' },
      { char: '挑', py: 'tiǎo' },
      { char: '战', py: 'zhàn' },
    ],
  },
  game_forest_bridge: {
    id: 'game_forest_bridge',
    hubKey: 'forest_bridge',
    title: '小溪搭桥大冒险',
    pinyin: 'Xiǎoxī Dāqiáo Dà Màoxiǎn',
    subtitle: '铺木板绕石头走到绿草对岸',
    rubyTokens: [
      { char: '小', py: 'xiǎo' },
      { char: '溪', py: 'xī' },
      { char: '搭', py: 'dā' },
      { char: '桥', py: 'qiáo' },
    ],
  },
  game_block_builder: {
    id: 'game_block_builder',
    hubKey: 'block_builder',
    title: '积木对称小屋',
    pinyin: 'Jīmù Duìchèn Xiǎowū',
    subtitle: '照镜子从底座往上对称摆积木',
    rubyTokens: [
      { char: '积', py: 'jī' },
      { char: '木', py: 'mù' },
      { char: '对', py: 'duì' },
      { char: '称', py: 'chèn' },
    ],
  },
  game_shape_mosaic: {
    id: 'game_shape_mosaic',
    hubKey: 'shape_mosaic',
    title: '七巧星光拼拼乐',
    pinyin: 'Qīqiǎo Xīngguāng Pīnpinlè',
    subtitle: '转一转彩色积木嵌进图案里',
    rubyTokens: [
      { char: '七', py: 'qī' },
      { char: '巧', py: 'qiǎo' },
      { char: '星', py: 'xīng' },
      { char: '光', py: 'guāng' },
    ],
  },
};

/**
 * 4. 幼小衔接（5–7 岁）易错字、多音字与轻声校准表
 */
export const CHILD_POLYPHONE_CALIBRATION_TABLE: readonly PolyphoneCalibrationEntry[] = [
  {
    word: '小海獭',
    standardPinyin: 'Xiǎo Hǎitǎ',
    wrongPinyinToAvoid: 'Xiǎo Hǎilài',
    linguisticRule: '“獭”统读三声 tǎ，不可按右旁“赖”误读为 lài。',
    contextExample: '我是小海獭贝贝，如果觉得累了，我们可以一起躺在水面上慢慢呼吸。',
  },
  {
    word: '小浣熊',
    standardPinyin: 'Xiǎo Huànxióng',
    wrongPinyinToAvoid: 'Xiǎo Wǎnxióng',
    linguisticRule: '“浣”统读四声 huàn（洗濯之意），不可按右旁“完”误读为 wǎn。',
    contextExample: '我是小浣熊天天，遇到解不开的谜题，我们拆成一小步一小步来看看！',
  },
  {
    word: '念头',
    standardPinyin: 'niàntou',
    wrongPinyinToAvoid: 'niàntóu',
    linguisticRule: '名词后缀“头”在“念头、石头、木头”中读轻声 tou。',
    contextExample: '这里是念头侦探社，我们一起找找看哪些是真的线索。',
  },
  {
    word: '故事',
    standardPinyin: 'gùshi',
    wrongPinyinToAvoid: 'gùshì',
    linguisticRule: '《现代汉语词典》规范“故事”之“事”读轻声 shi。',
    contextExample: '这里是故事林，古老的大树下有一本本好看的绘本。',
  },
  {
    word: '困难',
    standardPinyin: 'kùnnan',
    wrongPinyinToAvoid: 'kùnnàn',
    linguisticRule: '“难”在“困难”中由二声 nán 变读轻声 nan；在“灾难”中才读四声 nàn。',
    contextExample: '这里是大困难拆解台，大事情可以先做最小的一步。',
  },
  {
    word: '朋友',
    standardPinyin: 'péngyou',
    wrongPinyinToAvoid: 'péngyǒu',
    linguisticRule: '常用双音节词“朋友”后字“友”读轻声 you。',
    contextExample: '朋友来做客，阳光客厅温和勇敢表达边界。',
  },
  {
    word: '挑战',
    standardPinyin: 'tiǎozhàn',
    wrongPinyinToAvoid: 'tiāozhàn',
    linguisticRule: '“挑”在表示激起、挑动（如挑战）时读三声 tiǎo；在挑选（tiāoxuǎn）时读一声 tiāo。',
    contextExample: '独立迁移挑战：彩虹露台生活故事实战演练。',
  },
  {
    word: '长高',
    standardPinyin: 'zhǎng gāo',
    wrongPinyinToAvoid: 'cháng gāo',
    linguisticRule: '表示生长、增加时读三声 zhǎng；表示长度或长久时读二声 cháng。',
    contextExample: '小嫩芽喝饱了星光露水，又长高了一点点！',
  },
  {
    word: '木槌',
    standardPinyin: 'mùchuí',
    wrongPinyinToAvoid: 'mùzhuī',
    linguisticRule: '“槌”（敲击工具）读二声 chuí，与“锤”同音。',
    contextExample: '动动手用小木槌把它敲成三小块，一步一步迈过去。',
  },
  {
    word: '玫瑰',
    standardPinyin: 'méigui',
    wrongPinyinToAvoid: 'méiguī',
    linguisticRule: '连绵词“玫瑰”在现代汉语普通话中后字“瑰”读轻声 gui。',
    contextExample: '在玫瑰彩窗木屋里拼好三块发光积木。',
  },
  {
    word: '休息',
    standardPinyin: 'xiūxi',
    wrongPinyinToAvoid: 'xiūxī',
    linguisticRule: '常用双音节动词“休息”后字“息”读轻声 xi。',
    contextExample: '随时可以停下来休息。',
  },
  {
    word: '商量',
    standardPinyin: 'shāngliang',
    wrongPinyinToAvoid: 'shāngliáng',
    linguisticRule: '双音节动词“商量”后字“量”读轻声 liang。',
    contextExample: '溪流木码头商量轮流开船。',
  },
] as const;

/**
 * 5. 严禁出现的错别字与非标准角色名拦截表（用于自动化回归测试）
 */
export const FORBIDDEN_COPY_TYPOS_AND_MISMATCHES: readonly string[] = [
  '猫头鹰博土', // “博士”误写为“博土”
  '小水獭贝贝', // 贝贝在 ANIMAL_COMPANIONS 中统一为“小海獭贝贝”（禁用旧词“小水獭”，故事主角为“小刺猬乐乐”）
  '云朵晴晴',   // 非标准伙伴名（应为小松鼠果果/小海獭贝贝/小浣熊天天/小鹿奇奇）
  '水滴阿噗',   // 非标准伙伴名
  '松果小灯',   // 非标准伙伴名
  '小鹿阿桥',   // 非标准伙伴名
] as const;

export function verifyTextHasNoForbiddenTypos(text: string): {
  valid: boolean;
  foundTypos: string[];
} {
  const foundTypos: string[] = [];
  for (const typo of FORBIDDEN_COPY_TYPOS_AND_MISMATCHES) {
    if (text.includes(typo)) {
      foundTypos.push(typo);
    }
  }
  return {
    valid: foundTypos.length === 0,
    foundTypos,
  };
}
