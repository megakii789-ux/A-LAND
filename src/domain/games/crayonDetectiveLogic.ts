/**
 * 《蜡笔侦探》领域状态与逻辑 (Crayon Detective Logic)
 * 认知目标：事实与猜测分离 (FACT_VS_INFERENCE)
 * 
 * 核心规则：
 * 1. 证据线索必须通过放大镜探索后方可解锁；
 * 2. 证据卡片可拖拽或点击分配至“眼睛看到的”、“脑子想到的”和“还不确定的”；
 * 3. 皮皮书包里的情况为永久未知（不能凭空推断）；
 * 4. 严禁责备错误选择，提供温和引导；
 * 5. 允许撤销、重试与“我不知道”。
 */

import {
  HotspotEvidence,
  ClueCardItem,
  SortingBasketType,
  SortingBasket,
  CrayonDetectiveCaseId,
  CrayonDetectiveCaseDefinition,
} from './types';
import { StructureId } from '../transfer/types';
import type { ThemedDetectiveScenario } from '../personalization/contentThemeEngine';

export type { ClueCardItem, CrayonDetectiveCaseId, CrayonDetectiveCaseDefinition };

export const CRAYON_DETECTIVE_HOTSPOTS: ReadonlyArray<HotspotEvidence> = [
  {
    id: 'hs_easel',
    name: '画架小桌',
    xPercent: 28,
    yPercent: 38,
    radiusPercent: 12,
    foundDescription: '画架上画着一半的向日葵，桌角有绿色蜡笔划痕和蜡笔碎屑。',
    spokenText: '画架桌角有几粒绿色的蜡笔碎屑，还有刚刚画完的向日葵。',
    category: 'FACT',
    hint: '这是小眼睛清清楚楚拍到的。',
    icon: '🎨',
  },
  {
    id: 'hs_cat_tracks',
    name: '地板梅花印',
    xPercent: 48,
    yPercent: 76,
    radiusPercent: 14,
    foundDescription: '地板上有一串小猫咪的彩色梅花脚印，从桌子一直通向窗帘。',
    spokenText: '地板上有一串小猫踩了颜料的小脚印，一直通向窗帘后面。',
    category: 'FACT',
    hint: '这是真实踩在地板上的脚印。',
    icon: '🐾',
  },
  {
    id: 'hs_curtain',
    name: '飘动的窗帘底',
    xPercent: 82,
    yPercent: 58,
    radiusPercent: 13,
    foundDescription: '窗帘角下滚着一支绿色蜡笔，上面有被猫爪拨动玩耍的划痕。',
    spokenText: '在窗帘底下找到了一支绿色蜡笔！上面还有被小猫咪抓过的小划痕。',
    category: 'FACT',
    hint: '小蜡笔真的滚在窗帘底下了。',
    icon: '🖍️',
  },
  {
    id: 'hs_backpack',
    name: '皮皮的书包',
    xPercent: 68,
    yPercent: 30,
    radiusPercent: 12,
    foundDescription: '皮皮的书包拉链拉得紧紧的，外面什么也看不到，里面有没有蜡笔是不知道的。',
    spokenText: '皮皮的书包拉链拉得好好的，外面什么也看不见。里面有没有蜡笔，我们现在根本不知道。',
    category: 'UNKNOWN',
    hint: '拉链拉着，眼睛看不见里面，这是不知道的事情。',
    icon: '🎒',
    isPermanentUnknown: true,
  },
  {
    id: 'hs_qiqi_thought',
    name: '奇奇的脑海念头',
    xPercent: 16,
    yPercent: 18,
    radiusPercent: 14,
    foundDescription: '“奇奇觉得皮皮刚才多看了蜡笔一眼，肯定是他偷偷装走了。”',
    spokenText: '奇奇心里想：“皮皮刚才多看了蜡笔一眼，肯定是他拿的！”',
    category: 'INFERENCE',
    hint: '这是奇奇脑子里猜的想法，眼睛可没有拍到皮皮拿蜡笔哦。',
    icon: '💭',
  },
];

export const SORTING_BASKETS: ReadonlyArray<SortingBasket> = [
  {
    id: 'EYES_OBSERVED',
    label: '眼睛看到的',
    subLabel: '客观事实 · 相机能拍到',
    expectedCategory: 'FACT',
    icon: '👀',
    colorBg: 'bg-[var(--qy-moss-bg)]',
    borderColor: 'border-[var(--qy-moss-border)]',
  },
  {
    id: 'MIND_GUESSED',
    label: '脑子想到的',
    subLabel: '猜想念头 · 脑海里的想法',
    expectedCategory: 'INFERENCE',
    icon: '💡',
    colorBg: 'bg-[var(--qy-ochre-bg)]',
    borderColor: 'border-[var(--qy-ochre-border)]',
  },
  {
    id: 'STILL_UNKNOWN',
    label: '还不知道的',
    subLabel: '盲区秘密 · 还没有证据',
    expectedCategory: 'UNKNOWN',
    icon: '❓',
    colorBg: 'bg-[var(--qy-twilight-bg)]',
    borderColor: 'border-[var(--qy-twilight-border)]',
  },
];

export const CRAYON_DETECTIVE_CASES: ReadonlyArray<CrayonDetectiveCaseDefinition> = [
  {
    id: 'case_green_crayon_studio',
    caseNumber: 1,
    caseBadge: '案件一 · 美术角绿色蜡笔案',
    title: '美术角绿色蜡笔案',
    sceneTitle: '美术角蜡笔侦探',
    sceneDescription: '美术课下课了，桌上的绿色蜡笔找不到了，大家一起找出眼睛看到的事实！',
    spokenIntro:
      '欢迎来到美术角！桌上的绿色小蜡笔不见了，我们拿起小放大镜，看看地上和桌边有些什么。',
    missingItemLabel: '绿色蜡笔',
    requiredKeyClueIds: ['hs_curtain'],
    hotspots: CRAYON_DETECTIVE_HOTSPOTS.map((spot) =>
      spot.id === 'hs_curtain'
        ? {
            ...spot,
            interactionVerb: '掀开窗帘底',
            requiresObjectReveal: true,
            observationPrompt: '掀开窗帘布角，底下露出一截绿色的笔杆，上面有细细的猫爪划痕。',
          }
        : spot
    ),
    sortingBaskets: SORTING_BASKETS,
    initialHypotheses: [
      {
        id: 'hyp_peer_took',
        label: '肯定是皮皮偷偷拿走了',
        feedbackText: '这是我们着急时容易冒出的猜测，先记下来，一会儿看看现场有没有证据支持它！',
        supportingClueIds: [],
        contradictingClueIds: [],
        insufficientEvidenceRequiredClueIds: ['hs_curtain'],
        insufficientEvidenceFeedbackText:
          '我们找到了蜡笔，不过这条线索还没有证明皮皮拿过它。现场缺乏支持“皮皮拿过蜡笔”的证据，也不能把“暂时没有证据证明”直接当成“已经证明不是”。要不要再看看刚才发现了什么？',
        unverifiedKeyClueFeedbackText:
          '目前查看的现场线索没有任何证据支持是皮皮拿走了蜡笔，不能凭猜测责怪伙伴；再去掀开窗帘角把关键物证找齐吧！',
      },
      {
        id: 'hyp_unknown_yet',
        label: '现在证据还不够，我还不知道',
        isUnknownOption: true,
        feedbackText: '好清醒的小侦探！在没看清全部线索前，勇敢说“还不知道”是最科学的做法！',
        supportingClueIds: ['hs_backpack'],
        supportedFeedbackText: '保持诚实与谨慎！在证据拼齐之前，承认“还不知道”也是很棒的侦探品质。',
        keyOnlyUnknownFeedbackText: '虽然掀开窗帘看到了绿色蜡笔，但还没查看地板和画架上的痕迹，再去看看周围线索把证据链拼完整吧！',
      },
      {
        id: 'hyp_rolled_away',
        label: '可能被小动物或什么东西碰滚走了',
        isSupportedByEvidence: true,
        feedbackText: '这是一个很有可能的假设，我们去找找地上有没有滚落或小动物的痕迹吧！',
        supportingClueIds: ['hs_cat_tracks', 'hs_curtain'],
        fullTextRequiredClueIds: ['hs_cat_tracks', 'hs_curtain'],
        supportedFeedbackText: '存在支持该解释的充分物证！地板上的彩色梅花印一路通向窗帘，掀开窗帘果然找到了带猫爪划痕的绿色蜡笔！',
        corroboratedPartialFeedbackText: '存在支持该解释的真实物证！掀开窗帘找到了带猫爪划痕的绿色蜡笔，结合刚查验的桌面痕迹支持了这个猜想！',
        keyOnlySupportedFeedbackText: '我们已经掀开窗帘找到了带猫爪划痕的绿色蜡笔，再去看看地板或画架桌边的痕迹，把证据链拼完整吧！',
        insufficientEvidenceFeedbackText: '这个方向很有希望！快顺着地板脚印或窗帘底下再找找关键物证吧！',
      },
    ],
    investigationLeads: [
      {
        id: 'lead_floor_tracks',
        label: '顺着地板上的脚印找',
        icon: '🐾',
        targetHotspotIds: ['hs_easel', 'hs_cat_tracks'],
        discoverySpokenText: '来看看画架桌角和地板上的脚印！请直接在场景中点一点闪光的目标物。',
      },
      {
        id: 'lead_check_curtain',
        label: '掀开窗帘底下看看',
        icon: '🪟',
        targetHotspotIds: ['hs_curtain'],
        discoverySpokenText: '窗帘角好像藏着什么！请去场景右侧亲手掀开窗帘看看吧。',
      },
      {
        id: 'lead_listen_and_bag',
        label: '听听大家的想法并看一眼书包',
        icon: '🎒',
        targetHotspotIds: ['hs_qiqi_thought', 'hs_backpack'],
        discoverySpokenText: '去场景里点一点奇奇的想法气泡和椅子上的书包，看看哪些是猜想、哪些还不知道。',
      },
    ],
    resolutionSummary:
      '我们在窗帘底下找到了带猫爪划痕的绿色蜡笔，地板上的彩色梅花印也一路通向窗帘——不能把缺乏证据的猜测当成事实去怪伙伴！',
    resolutionSpokenText:
      '太棒了小侦探！我们在窗帘底下找到了带猫爪划痕的绿色蜡笔，地板上的彩色梅花印也一路通向窗帘——现有证据支持“小花猫把蜡笔拨到窗帘下”的解释；而“皮皮拿走蜡笔”缺乏支持证据，不能把缺乏证据的猜测当成事实去怪伙伴！',
    nextActionChoices: [
      {
        id: 'act_pickup_and_apologize',
        label: '捡起窗帘下的蜡笔，温和地告诉大家物证支持是小猫拨落的，没有证据支持是皮皮拿的',
        feedbackText: '太棒啦！既说清了有物证支持的解释，也不凭缺乏证据的猜测冤枉伙伴！',
        isRecommended: true,
        requiredClueIds: ['hs_easel', 'hs_cat_tracks', 'hs_curtain'],
        consequenceBenefit: '收益：分清了现场事实与脑海猜想，大家开心地继续合画向日葵。',
        consequenceTradeoff: '代价：需要停下手里的画，花一点时间和大家一起擦掉地板上的猫爪颜料印。',
        worldChangeSummary: '奇奇明白了没有证据支持就不能乱猜皮皮，美术角又充满了欢笑！',
        unverifiedLabel: '先不凭猜测怪皮皮，和大家一起把美术角全部线索查清后再决定',
        unverifiedFeedbackText: '做得真稳妥！在没找齐全部现场线索前不凭猜测责怪伙伴，再去场景里把剩余物证查全吧！',
        unverifiedConsequenceBenefit: '收益：保护了美术角的友好气氛，避免在现场线索不全时误会伙伴。',
        unverifiedConsequenceTradeoff: '代价：现场线索还没全部查齐，需要继续在场景里仔细查验。',
        unverifiedWorldChangeSummary: '大家放轻脚步一起继续找线索，波波熊陪我们在美术角把其余位置看仔细。',
      },
      {
        id: 'act_put_pen_box_rule',
        label: '把蜡笔收进稳固的高处笔筒，和大家约定用完立刻放回',
        feedbackText: '好办法！从源头保护画笔，下次小花猫再跳上桌也不怕蜡笔滚丢啦！',
        isRecommended: true,
        requiredClueIds: ['hs_easel', 'hs_cat_tracks', 'hs_curtain'],
        consequenceBenefit: '收益：建立了桌面收纳好习惯，以后蜡笔再也不会滚到地上。',
        consequenceTradeoff: '代价：每次换颜色都要伸手去笔筒拿，比随手放桌边稍微慢一点点。',
        worldChangeSummary: '画架桌中央摆上了稳稳的木笔筒，彩色蜡笔整整齐齐立在里面。',
        unverifiedLabel: '先整理画架桌面留出稳固笔筒位置，再继续查齐剩余现场线索',
        unverifiedFeedbackText: '好主意！先把桌面收拾妥当，再去把场景里还没看完的现场线索查验齐全吧！',
        unverifiedConsequenceBenefit: '收益：画架桌面变得更有条理，剩下的画笔不会再轻易滚落。',
        unverifiedConsequenceTradeoff: '代价：现场物证还没有全部查齐，还要继续查验才能弄清经过。',
        unverifiedWorldChangeSummary: '画架桌中央放好了稳固木笔筒，大家接着把场景里的其余线索找齐。',
      },
      {
        id: 'act_still_blame',
        label: '不看窗帘下的物证，还是凭猜测大声怪皮皮',
        feedbackText: '没有任何支持证据却凭猜测责怪别人，好朋友会很委屈哦。我们试试根据物证行动吧！',
        isRecommended: false,
        requiredClueIds: ['hs_easel', 'hs_cat_tracks', 'hs_curtain'],
        consequenceBenefit: '收益：一时把心里的着急发泄了出来。',
        consequenceTradeoff: '代价：无视现场物证、凭空指责皮皮，会让伙伴很伤心。',
        worldChangeSummary: '皮皮委屈地低下了头，果果轻轻提醒我们看一看窗帘下带猫爪痕的蜡笔。',
        unverifiedLabel: '还没查齐现场物证，就凭猜测去责怪皮皮',
        unverifiedFeedbackText: '目前查看的线索没有任何证据支持皮皮拿走了蜡笔，直接责怪伙伴会让他很委屈哦！',
        unverifiedConsequenceBenefit: '收益：一时把心里的着急说了出来。',
        unverifiedConsequenceTradeoff: '代价：在现场线索尚未查齐、也没有任何证据支持的情况下责怪皮皮，既伤了友谊又没查清真相。',
        unverifiedWorldChangeSummary: '皮皮委屈地低下了头，波波熊提醒大家先把现场所有物证查齐，别凭猜测怪伙伴。',
      },
    ],
  },
  {
    id: 'case_watering_can_trail',
    caseNumber: 2,
    caseBadge: '案件二 · 植物角神秘水迹案',
    title: '植物角神秘水迹案',
    sceneTitle: '植物角神秘水迹案',
    sceneDescription: '自然植物角花架边积了一小滩水，绿萝垂叶下湿漉漉的，我们去看看现场有什么线索！',
    spokenIntro:
      '植物角的小水壶歪倒啦，地砖上有湿漉漉的小痕迹，我们用放大镜找找眼睛看到的事实吧！',
    missingItemLabel: '植物角水迹线索',
    requiredKeyClueIds: ['hs_water_turtle_tracks'],
    hotspots: [
      {
        id: 'hs_water_can_tipped',
        name: '歪倒的小水壶',
        xPercent: 26,
        yPercent: 46,
        radiusPercent: 12,
        foundDescription: '植物角木架底层的小绿水壶侧倒在托盘旁，壶嘴边还挂着亮晶晶的水珠。',
        observationPrompt: '木架底层的小绿水壶侧躺在托盘边，壶嘴正滴着清水珠。',
        spokenText: '植物角木架底层的小绿水壶侧躺在托盘旁，壶嘴边还挂着亮晶晶的水珠。',
        category: 'FACT',
        hint: '水壶歪倒在托盘旁是小眼睛亲眼看到的事实。',
        icon: '🌱',
        interactionVerb: '查看歪倒水壶',
      },
      {
        id: 'hs_water_puddle_trail',
        name: '连向水箱的水迹',
        xPercent: 50,
        yPercent: 74,
        radiusPercent: 13,
        foundDescription: '地砖上有一道窄窄的水痕，从花架托盘一路延伸到角落玻璃水箱门口。',
        observationPrompt: '地砖上的水痕从歪倒的水壶一路连到了角落观察箱门边。',
        spokenText: '地砖上有一道窄窄的水痕，从花架托盘一路延伸到角落观察箱门边。',
        category: 'FACT',
        hint: '地砖上的水痕是真实留下的现场痕迹。',
        icon: '💧',
        interactionVerb: '追踪地砖水痕',
      },
      {
        id: 'hs_water_turtle_tracks',
        name: '绿萝叶下的龟爪印',
        xPercent: 80,
        yPercent: 58,
        radiusPercent: 13,
        foundDescription: '拨开垂下来的绿萝藤叶，底下有一串湿漉漉的小乌龟爪印，水壶底还有龟壳擦痕。',
        observationPrompt: '拨开绿萝藤叶，地砖上清楚印着一串湿漉漉的小乌龟脚印！',
        spokenText: '拨开垂下来的绿萝藤叶，地砖上清楚印着一串湿漉漉的小乌龟爪印！',
        category: 'FACT',
        hint: '小乌龟踩出的湿爪印是眼睛清清楚楚看到的物证。',
        icon: '🐾',
        interactionVerb: '拨开绿萝垂叶',
        requiresObjectReveal: true,
        unrevealedPrompt: '拨开绿萝垂叶露出了湿爪印，再点一次把物证记进线索册吧！',
      },
      {
        id: 'hs_water_blame_deskmate',
        name: '怪同桌的脑海念头',
        xPercent: 18,
        yPercent: 20,
        radiusPercent: 13,
        foundDescription: '“肯定是同桌刚才路过植物角时粗心打翻水壶，还悄悄走开不承认！”',
        observationPrompt: '脑海里冒出一个想法：“肯定是同桌刚才打翻水壶的！”',
        spokenText: '脑海里冒出一个想法：“肯定是同桌刚才打翻水壶的！”——没有人拍到证据，这只是心里的猜想哦。',
        category: 'INFERENCE',
        hint: '没有人拍到同桌碰水壶，这只是脑子里着急冒出的猜测哦。',
        icon: '💭',
        interactionVerb: '听听脑海猜想',
      },
      {
        id: 'hs_water_unknown_shelf',
        name: '午睡时的花架盲区',
        xPercent: 68,
        yPercent: 26,
        radiusPercent: 12,
        foundDescription: '午睡时窗帘拉着大家都睡着了，最初是谁或什么动静先碰晃了花架，现在还不知道。',
        observationPrompt: '午睡时没有人看见花架最初是怎么晃动的，这件事现在还不知道。',
        spokenText: '午睡时大家都睡着了，最初是谁或什么动静先碰晃了花架，我们现在还不知道。',
        category: 'UNKNOWN',
        hint: '没人看见午睡时花架最初怎么晃动的，承认还不知道最诚实。',
        icon: '❓',
        isPermanentUnknown: true,
        interactionVerb: '查看午睡盲区',
      },
    ],
    sortingBaskets: SORTING_BASKETS,
    initialHypotheses: [
      {
        id: 'hyp_water_deskmate',
        label: '肯定是同桌粗心把水壶撞倒了',
        feedbackText: '这是着急时容易冒出的猜想，先记下来，去花架和绿萝旁看看有没有真实证据支持它吧！',
        supportingClueIds: [],
        contradictingClueIds: [],
        insufficientEvidenceRequiredClueIds: [
          'hs_water_can_tipped',
          'hs_water_puddle_trail',
          'hs_water_turtle_tracks',
        ],
        insufficientEvidenceFeedbackText:
          '现场查验了歪倒的水壶、地砖水痕和小乌龟湿爪印，没有任何证据支持是同桌撞倒的，不能凭猜测责怪同桌哦！',
        partialInsufficientFeedbackText:
          '目前已查验到的绿萝叶下湿爪印与现场线索没有任何证据支持是同桌撞倒的；不能凭猜测责怪同桌，再去把剩余现场线索也看全吧！',
        keyOnlyInsufficientFeedbackText:
          '目前已查验了绿萝叶下的小乌龟湿爪印，没有任何证据支持是同桌撞倒的；再去看看花架和地面其余线索吧！',
        unverifiedKeyClueFeedbackText:
          '目前查看的现场线索没有任何证据支持是同桌撞倒的，不能凭猜测责怪同桌；再去拨开绿萝垂叶把关键物证找齐吧！',
      },
      {
        id: 'hyp_water_unknown',
        label: '还没看清现场，现在我还不知道',
        isUnknownOption: true,
        feedbackText: '好清醒的小侦探！在没看清植物角现场前，先诚实说“还不知道”最稳妥！',
        supportingClueIds: ['hs_water_unknown_shelf'],
        supportedFeedbackText:
          '好诚实的小侦探！花架最初怎么晃动的确实没人看见，承认还不知道非常有科学精神！',
        keyOnlyUnknownFeedbackText:
          '虽然拨开绿萝看到了小乌龟湿爪印，但还没查看水壶和地面水痕，再去看看周围线索把证据链拼完整吧！',
      },
      {
        id: 'hyp_water_turtle_crawl',
        label: '可能是散步的小动物或什么东西碰倒了小水壶',
        isSupportedByEvidence: true,
        feedbackText: '这是一个很有可能的猜想，我们去植物角看看水壶和地面有没有留下的痕迹吧！',
        supportingClueIds: ['hs_water_can_tipped', 'hs_water_turtle_tracks'],
        fullTextRequiredClueIds: ['hs_water_can_tipped', 'hs_water_puddle_trail', 'hs_water_turtle_tracks'],
        supportedFeedbackText:
          '存在真实物证支持！歪倒的小水壶旁连着水痕，绿萝叶下还有小乌龟湿爪印，两条事实串起来啦！',
        corroboratedPartialFeedbackText:
          '存在真实物证支持！绿萝叶下的小乌龟湿爪印与刚查验的现场物证相互印证，支持了这个猜想；再去把最后一条现场线索也补齐吧！',
        keyOnlySupportedFeedbackText:
          '我们已经拨开绿萝发现了小乌龟湿爪印，再去看看歪倒的水壶或地面水痕，把证据链拼完整吧！',
        insufficientEvidenceFeedbackText:
          '快去拨开右侧绿萝垂叶、再看看歪倒的小水壶，把关键物证找齐吧！',
      },
    ],
    investigationLeads: [
      {
        id: 'lead_water_can_and_puddle',
        label: '查看歪倒的水壶和地砖水痕',
        icon: '🌱',
        targetHotspotIds: ['hs_water_can_tipped', 'hs_water_puddle_trail'],
        discoverySpokenText: '去植物角点一点闪光的小水壶和地砖水痕，亲手收集眼睛看到的线索吧！',
      },
      {
        id: 'lead_water_check_ivy',
        label: '拨开绿萝垂叶看看底下',
        icon: '🐾',
        targetHotspotIds: ['hs_water_turtle_tracks'],
        discoverySpokenText: '绿萝垂叶底下好像藏着什么痕迹！请去场景右侧亲手拨开绿萝叶看看吧。',
      },
      {
        id: 'lead_water_thought_unknown',
        label: '分清脑海猜想与午睡盲区',
        icon: '❓',
        targetHotspotIds: ['hs_water_blame_deskmate', 'hs_water_unknown_shelf'],
        discoverySpokenText: '去点一点脑海猜想气泡和花架盲区提示，分清哪些是想法、哪些还不知道。',
      },
    ],
    resolutionSummary:
      '歪倒的小水壶和绿萝叶下的小乌龟湿爪印都是眼睛看到的事实；怪同桌只是没有证据的猜想，而午睡时谁先碰晃花架现在还不知道。不冤枉同桌，一起擦干地面最稳妥！',
    resolutionSpokenText:
      '太棒了小侦探！歪倒的小水壶和绿萝叶下的小乌龟湿爪印都是眼睛看到的事实；怪同桌只是没有证据的猜想，而午睡时谁先碰晃花架现在还不知道。不冤枉同桌，一起擦干地面最稳妥！',
    nextActionChoices: [
      {
        id: 'act_water_wipe_together',
        label: '不凭猜测怪同桌，拿干抹布擦干水迹，再把小乌龟抱回观察箱',
        feedbackText: '做得真稳妥！根据现场物证照顾好植物角，也不冤枉身边的伙伴！',
        isRecommended: true,
        requiredClueIds: ['hs_water_can_tipped', 'hs_water_puddle_trail', 'hs_water_turtle_tracks'],
        consequenceBenefit: '收益：地砖很快恢复干爽防滑，同桌也主动过来帮忙扶好花盆。',
        consequenceTradeoff: '代价：需要花几分钟弯腰拧抹布把地砖擦干。',
        worldChangeSummary: '植物角重新变得干净整洁，小水壶稳稳放回深托盘里，小乌龟安心晒太阳！',
        unverifiedLabel: '不凭猜测怪同桌，先安全收拾好现场，再去把植物角其余物证找齐',
        unverifiedFeedbackText: '做得真稳妥！先护好现场安全也不冤枉伙伴，等把植物角的其余线索查齐就更明白啦！',
        unverifiedConsequenceBenefit: '收益：及时照顾好植物角安全，也保护了同学之间的信任。',
        unverifiedConsequenceTradeoff: '代价：现场线索还没全部查齐，水是怎么洒的还待进一步查明。',
        unverifiedWorldChangeSummary: '植物角环境稳住了，同桌微笑着递来纸巾，波波熊陪我们继续把其余线索找齐。',
      },
      {
        id: 'act_water_tray_guard',
        label: '给小水壶换一个带木围栏的收纳篮，防止被小动物碰倒',
        feedbackText: '好主意！用小木栏护住水壶底座，以后就不怕水壶滚倒洒水啦！',
        isRecommended: true,
        requiredClueIds: ['hs_water_can_tipped', 'hs_water_puddle_trail', 'hs_water_turtle_tracks'],
        consequenceBenefit: '收益：植物角花架更稳固，小水壶不容易再侧翻。',
        consequenceTradeoff: '代价：每次浇花前后都要记得把水壶放回木围栏里。',
        worldChangeSummary: '花架底层装上了温暖的小木围栏，绿萝叶子神气地舒展开来。',
        unverifiedLabel: '先稳住植物角置物架，再继续把周围线索全部查齐',
        unverifiedFeedbackText: '好主意！先把花架环境护稳当，再去把植物角其余的现场线索查齐吧！',
        unverifiedConsequenceBenefit: '收益：花架周边先稳住了，不用担心再碰撒别的东西。',
        unverifiedConsequenceTradeoff: '代价：植物角全部物证还没查齐，还需要继续在现场仔细查看。',
        unverifiedWorldChangeSummary: '花架周边摆稳了，大家接着去植物角寻找剩下的现场线索。',
      },
      {
        id: 'act_water_blame_peer',
        label: '不先找齐现场物证，直接去责怪同桌弄洒了水',
        feedbackText: '没有证据就责怪同桌会让朋友很委屈哦，试试看清物证后温和行动吧！',
        isRecommended: false,
        requiredClueIds: ['hs_water_can_tipped', 'hs_water_puddle_trail', 'hs_water_turtle_tracks'],
        consequenceBenefit: '收益：一时把心里的着急说了出来。',
        consequenceTradeoff: '代价：在没有任何证据支持的情况下责怪同桌，既伤了朋友的心，地上的水迹也还没擦干。',
        worldChangeSummary: '同桌委屈地红了眼圈，波波熊指着绿萝叶下的龟爪印提醒大家先看事实。',
        unverifiedLabel: '还没找齐现场全部物证，直接去责怪同桌弄洒了水',
        unverifiedFeedbackText: '没有证据就责怪同桌会让朋友很委屈哦，先去把植物角线索找齐吧！',
        unverifiedConsequenceBenefit: '收益：一时把心里的着急说了出来。',
        unverifiedConsequenceTradeoff: '代价：在证据尚未查齐、也没有任何证据支持的情况下责怪同桌，既伤了友谊，也还没查清全部物证。',
        unverifiedWorldChangeSummary: '同桌委屈地红了眼圈，波波熊提醒大家先去植物角把真实物证找齐，别凭猜测怪伙伴。',
      },
    ],
  },
  {
    id: 'case_block_tower_breeze',
    caseNumber: 3,
    caseBadge: '案件三 · 积木高塔倒塌之谜',
    title: '积木高塔倒塌之谜',
    sceneTitle: '积木高塔倒塌之谜',
    sceneDescription: '建构角刚搭高的彩虹木塔散落一地，木窗敞开着吹进微风，我们一起查清现场事实！',
    spokenIntro:
      '积木高塔哗啦一下倒了，窗户正吹着微风，我们先看清现场真实的线索吧！',
    missingItemLabel: '积木高塔倒塌线索',
    requiredKeyClueIds: ['hs_tower_curtain_brush'],
    hotspots: [
      {
        id: 'hs_tower_open_window',
        name: '敞开的通风木窗',
        xPercent: 76,
        yPercent: 24,
        radiusPercent: 12,
        foundDescription: '建构角旁边的木窗大大敞开着，凉爽的穿堂风正一阵阵吹进屋里。',
        observationPrompt: '木窗敞开着大半扇，一阵阵微风正往积木桌这边吹。',
        spokenText: '建构角旁边的木窗大大敞开着，凉爽的微风正一阵阵往积木桌吹进来。',
        category: 'FACT',
        hint: '窗户敞开吹进微风是小眼睛和小脸蛋真切感受到的事实。',
        icon: '🌱',
        interactionVerb: '查看敞开木窗',
      },
      {
        id: 'hs_tower_fallen_blocks',
        name: '顺风倒向的木块',
        xPercent: 34,
        yPercent: 70,
        radiusPercent: 13,
        foundDescription: '高塔顶层的彩色轻木块全都朝着背风一侧散落，桌面上还落着两片吹进来的小黄叶。',
        observationPrompt: '彩色木块顺着窗口风向倒在桌面内侧，旁边还有两片小树叶。',
        spokenText: '彩色轻木块全都顺着窗口风向散落在桌面内侧，旁边还有两片吹进来的小黄叶。',
        category: 'FACT',
        hint: '木块倒向和桌上的小树叶都是眼睛能拍到的客观事实。',
        icon: '🎨',
        interactionVerb: '查看散落木块',
      },
      {
        id: 'hs_tower_curtain_brush',
        name: '扫过桌角的长窗纱',
        xPercent: 80,
        yPercent: 58,
        radiusPercent: 13,
        foundDescription: '拉开随风鼓起的白色长窗纱，纱帘下摆正好一次次扫过积木高塔的桌边！',
        observationPrompt: '拉开鼓起的长窗纱，看见纱帘边角正轻轻扫过积木桌边缘！',
        spokenText: '拉开鼓起的白色长窗纱，纱帘下摆正好一次次轻轻扫过积木桌边缘！',
        category: 'FACT',
        hint: '长窗纱随风扫过积木桌边是亲眼看到的现场事实。',
        icon: '🖍️',
        interactionVerb: '拉开飘动窗纱',
        requiresObjectReveal: true,
        unrevealedPrompt: '长窗纱已经拉开啦，再点一次把窗纱扫桌边的物证收进线索册吧！',
      },
      {
        id: 'hs_tower_blame_friend',
        name: '怪路过朋友的猜想',
        xPercent: 18,
        yPercent: 22,
        radiusPercent: 13,
        foundDescription: '“刚才小伙伴从走廊外路过，肯定是他伸手把我们的积木高塔推倒了！”',
        observationPrompt: '有人脱口猜道：“肯定是刚才路过的小伙伴故意推倒高塔的！”',
        spokenText: '有人心里猜：“肯定是刚才路过的小伙伴故意推倒高塔的！”——隔着矮书柜没看见，这只是猜测哦。',
        category: 'INFERENCE',
        hint: '走廊和积木桌隔着矮书柜，凭空怪路过的伙伴只是脑子里的猜测。',
        icon: '💭',
        interactionVerb: '听听脑海猜想',
      },
      {
        id: 'hs_tower_unknown_count',
        name: '最先掉落的积木数',
        xPercent: 50,
        yPercent: 28,
        radiusPercent: 12,
        foundDescription: '高塔倒塌那一刻大家都在水池边擦手，到底最先掉下来几块积木，现在还不知道。',
        observationPrompt: '倒塌瞬间没有人在旁边数，最先掉了几块积木现在还不知道。',
        spokenText: '高塔倒塌第一秒大家都在水池边擦手，最先掉下来几块积木，我们现在还不知道。',
        category: 'UNKNOWN',
        hint: '没人看见倒塌第一秒先掉了几块积木，承认不知道很有力量。',
        icon: '❓',
        isPermanentUnknown: true,
        interactionVerb: '查看瞬间盲区',
      },
    ],
    sortingBaskets: SORTING_BASKETS,
    initialHypotheses: [
      {
        id: 'hyp_tower_friend_pushed',
        label: '肯定是路过的小伙伴故意推倒的',
        feedbackText: '这是着急时容易冒出的猜想，先别急着怪伙伴，去积木桌和窗边找找真实线索吧！',
        supportingClueIds: [],
        contradictingClueIds: [],
        insufficientEvidenceRequiredClueIds: [
          'hs_tower_open_window',
          'hs_tower_fallen_blocks',
          'hs_tower_curtain_brush',
        ],
        insufficientEvidenceFeedbackText:
          '现场查验了敞开的木窗、顺风散落的木块和扫过桌边的长窗纱，没有任何证据支持是小伙伴推倒的，不能凭空指责朋友哦！',
        partialInsufficientFeedbackText:
          '目前已查验到的扫过桌边的长窗纱与现场线索没有任何证据支持是小伙伴推倒的；不能凭空指责朋友，再去把剩余现场线索也看全吧！',
        keyOnlyInsufficientFeedbackText:
          '目前已查验了扫过桌边的长窗纱，没有任何证据支持是小伙伴推倒的；再去看看木窗和桌面其余线索吧！',
        unverifiedKeyClueFeedbackText:
          '目前查看的现场线索没有任何证据支持是小伙伴推倒的，别凭空冤枉朋友；再去拉开飘动的长窗纱查清关键物证吧！',
      },
      {
        id: 'hyp_tower_unknown',
        label: '还没检查积木桌周围，现在我还不知道',
        isUnknownOption: true,
        feedbackText: '好冷静的小侦探！在没检查积木桌周围之前，先说“还不知道”非常科学！',
        supportingClueIds: ['hs_tower_unknown_count'],
        supportedFeedbackText:
          '保持清醒！倒塌第一秒最先掉了几块积木确实没人看见，诚实区分已知与未知最棒！',
        keyOnlyUnknownFeedbackText:
          '虽然拉开长窗纱看到了纱帘扫桌边，但还没查看木窗和散落木块，再去看看周围线索把证据链拼完整吧！',
      },
      {
        id: 'hyp_tower_breeze_curtain',
        label: '可能是微风或窗口旁有什么东西碰到了积木高塔',
        isSupportedByEvidence: true,
        feedbackText: '好思路！窗口正吹着微风，我们去积木桌边和窗纱旁仔细查验一下吧！',
        supportingClueIds: ['hs_tower_open_window', 'hs_tower_curtain_brush'],
        fullTextRequiredClueIds: ['hs_tower_open_window', 'hs_tower_fallen_blocks', 'hs_tower_curtain_brush'],
        supportedFeedbackText:
          '有充分现场物证支持！木窗敞开着吹进微风，鼓起的长窗纱正好扫过积木桌边，木块也顺风散落！',
        corroboratedPartialFeedbackText:
          '有真实物证支持！拉开长窗纱亲眼看到纱帘扫过积木桌边，与刚查验的现场物证相互印证；再去把最后一条现场线索也补齐吧！',
        keyOnlySupportedFeedbackText:
          '我们已经拉开长窗纱看到纱帘扫桌边，再去看看木窗或桌面散落木块，把证据链拼完整吧！',
        insufficientEvidenceFeedbackText:
          '快去看看敞开的木窗，再亲手拉开飘动的长窗纱核对关键物证吧！',
      },
    ],
    investigationLeads: [
      {
        id: 'lead_tower_window_blocks',
        label: '查看敞开木窗与木块倒向',
        icon: '🌱',
        targetHotspotIds: ['hs_tower_open_window', 'hs_tower_fallen_blocks'],
        discoverySpokenText: '去建构角点一点闪光的木窗和桌面散落木块，看看现场留下了什么痕迹！',
      },
      {
        id: 'lead_tower_curtain',
        label: '拉开飘动的长窗纱检查桌边',
        icon: '🖍️',
        targetHotspotIds: ['hs_tower_curtain_brush'],
        discoverySpokenText: '随风飘动的长窗纱靠近桌边！请去场景右侧亲手拉开窗纱检查看看吧。',
      },
      {
        id: 'lead_tower_thought_unknown',
        label: '分辨猜想泡泡与倒塌瞬间盲区',
        icon: '❓',
        targetHotspotIds: ['hs_tower_blame_friend', 'hs_tower_unknown_count'],
        discoverySpokenText: '去点一点走廊猜想气泡和倒塌瞬间盲区，分清哪些只是猜测、哪些还不知道。',
      },
    ],
    resolutionSummary:
      '敞开的通风窗和扫过桌边的长窗纱是眼睛看到的事实；怪路过的朋友只是猜测，而最先掉了几块积木现在还不知道。系好窗纱、加宽底座和伙伴一起重搭最开心！',
    resolutionSpokenText:
      '太棒了小侦探！敞开的通风窗和扫过桌边的长窗纱是眼睛看到的事实；怪路过的朋友只是猜测，而最先掉了几块积木现在还不知道。系好窗纱、加宽底座和伙伴一起重搭最开心！',
    nextActionChoices: [
      {
        id: 'act_tower_tie_curtain_rebuild',
        label: '用窗帘扣系好长窗纱，不怪路过的伙伴，邀请大家一起用宽木块加固底座重搭',
        feedbackText: '太棒啦！既解决了窗纱扫桌的问题，又保护了朋友之间的信任！',
        isRecommended: true,
        requiredClueIds: ['hs_tower_open_window', 'hs_tower_fallen_blocks', 'hs_tower_curtain_brush'],
        consequenceBenefit: '收益：长窗纱不再扫到积木桌，加宽底座的新高塔稳稳立住了！',
        consequenceTradeoff: '代价：需要大家耐心地从第一层大木块重新往上搭一次。',
        worldChangeSummary: '窗纱系上了暖黄色丝带，提莫兔和波波熊合力搭起了更稳固的彩虹木塔！',
        unverifiedLabel: '先不怪路过的伙伴，等把建构角全部线索查清后再稳固重搭',
        unverifiedFeedbackText: '做得真友善！先把情绪稳住也不凭空怪伙伴，再去把建构角其余现场物证查齐吧！',
        unverifiedConsequenceBenefit: '收益：保护了朋友间的信任，建构角也保持着友好气氛。',
        unverifiedConsequenceTradeoff: '代价：建构角现场线索还没全部查齐，先急着重搭可能还没找到真正原因。',
        unverifiedWorldChangeSummary: '大家友好地微笑挥手，波波熊陪我们在建构角继续查找剩余物证。',
      },
      {
        id: 'act_tower_move_table_inward',
        label: '请老师帮忙把轻积木移到避风的内侧地垫上搭',
        feedbackText: '好聪明的办法！既能开窗通风，又不会让风吹乱轻巧的木块！',
        isRecommended: true,
        requiredClueIds: ['hs_tower_open_window', 'hs_tower_fallen_blocks', 'hs_tower_curtain_brush'],
        consequenceBenefit: '收益：保留了教室清新微风，积木塔也远离了窗边风口。',
        consequenceTradeoff: '代价：需要先把散落的积木一筐筐搬到内侧地垫。',
        worldChangeSummary: '建构角内侧铺开了软木地垫，新搭的小塔稳稳当当。',
        unverifiedLabel: '先把桌面放稳当避免再碰撞，同时继续把其余线索查齐',
        unverifiedFeedbackText: '好细心！先护好建构角现场，等把全部现场物证找齐就能对症解决啦！',
        unverifiedConsequenceBenefit: '收益：保持了建构角现场安全，防止产生新的磕碰。',
        unverifiedConsequenceTradeoff: '代价：现场全部物证还没查齐，还要花一点时间查明原因再决定怎么调整。',
        unverifiedWorldChangeSummary: '建构角周围先稳当下来了，大家接着查找剩下的现场物证。',
      },
      {
        id: 'act_tower_blame_passerby',
        label: '不先找齐现场物证，跑去走廊大声责怪路过的小伙伴',
        feedbackText: '没有证据支持却去责怪伙伴会伤感情哦，先看看窗纱留下的物证吧！',
        isRecommended: false,
        requiredClueIds: ['hs_tower_open_window', 'hs_tower_fallen_blocks', 'hs_tower_curtain_brush'],
        consequenceBenefit: '收益：一时发泄了积木倒塌的懊恼。',
        consequenceTradeoff: '代价：在没有证据支持时指责路过的伙伴，既伤感情，长窗纱还在继续把桌上的积木扫落。',
        worldChangeSummary: '路过的小伙伴一脸茫然，长窗纱又被微风吹起来碰到了桌角。',
        unverifiedLabel: '还没找齐现场全部物证，跑去走廊责怪路过的小伙伴',
        unverifiedFeedbackText: '没有任何证据支持却去责怪伙伴会伤感情哦，先把建构角物证找齐再说吧！',
        unverifiedConsequenceBenefit: '收益：一时发泄了积木倒塌的懊恼。',
        unverifiedConsequenceTradeoff: '代价：在现场线索未查齐、也没有任何证据支持时指责伙伴，既伤感情也没查清倒塌原因。',
        unverifiedWorldChangeSummary: '路过的小伙伴一脸茫然，波波熊提醒大家先把建构角里的真实物证找齐。',
      },
    ],
  },
  {
    id: 'case_music_tambourine_bell',
    caseNumber: 4,
    caseBadge: '案件四 · 音乐角小铃鼓响声案',
    title: '音乐角小铃鼓响声案',
    sceneTitle: '音乐角小铃鼓响声案',
    sceneDescription: '休息时间音乐角突然响了一声清脆的小铃鼓，琴架旁没有人影，大家一起找找眼睛看到的线索！',
    spokenIntro:
      '欢迎来到音乐角！小铃鼓刚刚叮铃响了一声，我们先别急着乱猜是谁碰的，拿起放大镜看看架子、地板和琴布吧！',
    missingItemLabel: '小铃鼓响声线索',
    requiredKeyClueIds: ['hs_music_mallet_roll'],
    hotspots: [
      {
        id: 'hs_music_shelf_tilt',
        name: '倾斜的木琴架边',
        xPercent: 26,
        yPercent: 42,
        radiusPercent: 12,
        foundDescription: '音乐角木琴架边沿放着的小铃鼓歪在一侧，铜铃边沿有一道浅浅的圆木碰擦痕。',
        observationPrompt: '木琴架边的小铃鼓稍微歪向一侧，铜铃边有一道浅浅的木痕。',
        spokenText: '木琴架边的小铃鼓歪在一侧，铜铃边沿有一道浅浅的圆木碰擦痕。',
        category: 'FACT',
        hint: '铃鼓歪在一侧和木痕是小眼睛亲眼看到的事实。',
        icon: '🥁',
        interactionVerb: '查看木琴架边',
        footprintGlowHint: '微光镜下可见铜铃边沿留着一道弧形浅擦痕，像是圆滚滚的东西蹭过去的。',
      },
      {
        id: 'hs_music_ribbon_trail',
        name: '地板滑落的彩带痕',
        xPercent: 52,
        yPercent: 72,
        radiusPercent: 13,
        foundDescription: '木地板上躺着一条被拉滑的跳舞彩带，彩带尽头留着一道弯曲的滚动浅灰印，一直连向琴布角。',
        observationPrompt: '木地板上的彩色飘带顺着一道弯曲压痕连向右侧琴布边。',
        spokenText: '木地板上有一条滑落的彩带，旁边一道弯曲滚痕正连向琴布底下。',
        category: 'FACT',
        hint: '地板上的彩带和弯曲滚痕都是相机能拍到的事实。',
        icon: '🎀',
        interactionVerb: '追踪地板彩带痕',
        footprintGlowHint: '微光镜照出地板上有两圈断断续续的圆木滚痕，正巧滚进了琴布底下。',
      },
      {
        id: 'hs_music_mallet_roll',
        name: '琴布下的圆木鼓槌',
        xPercent: 80,
        yPercent: 58,
        radiusPercent: 13,
        foundDescription: '掀开垂下的防尘琴布，底下滚着一根圆木鼓槌，槌头正好沾着小铃鼓边的一点金粉。',
        observationPrompt: '掀开垂下的琴布，底下露出一根圆木鼓槌，槌头沾着一点铃鼓金粉！',
        spokenText: '掀开防尘琴布，底下滚着一根圆木鼓槌，槌头还沾着一点小铃鼓的金粉！',
        category: 'FACT',
        hint: '琴布底下找到圆木鼓槌是清清楚楚的现场物证。',
        icon: '🪵',
        interactionVerb: '掀开琴布遮盖',
        requiresObjectReveal: true,
        unrevealedPrompt: '琴布已经掀开一角啦，露出一根圆木鼓槌，再点一次把物证收进线索册吧！',
        footprintGlowHint: '微光镜下可见圆木鼓槌旁有一小圈滑停的擦痕，与铃鼓边沿刚好能对上。',
      },
      {
        id: 'hs_music_blame_peer',
        name: '怪小凯碰响的念头',
        xPercent: 18,
        yPercent: 20,
        radiusPercent: 13,
        foundDescription: '“小凯刚才在旁边捡积木，肯定是他跑过去偷偷敲了一下小铃鼓！”',
        observationPrompt: '脑海里冒出一个想法：“肯定是刚才在旁边的小凯跑过来敲响的！”',
        spokenText: '有人心里猜：“肯定是刚才在旁边的小凯跑过来敲响铃鼓的！”——没人看见他走过来，这只是脑子里的猜想。',
        category: 'INFERENCE',
        hint: '没有人看见小凯走近音乐架，这是脑海里的猜测念头。',
        icon: '💭',
        interactionVerb: '听听脑海猜想',
      },
      {
        id: 'hs_music_closed_case',
        name: '锁好的乐器柜里',
        xPercent: 68,
        yPercent: 26,
        radiusPercent: 12,
        foundDescription: '角落里的木头乐器柜合着门扣，从外面根本看不见里面还有没有别的鼓槌。',
        observationPrompt: '合着门扣的木头乐器柜从外面看不见里面还放着什么。',
        spokenText: '乐器柜合着门扣，里面还有没有放稳的乐器，我们外面根本看不见，现在还不知道。',
        category: 'UNKNOWN',
        hint: '柜门合着眼睛看不见里面，这是还不知道的事情。',
        icon: '🔒',
        isPermanentUnknown: true,
        interactionVerb: '看看合着的柜门',
      },
    ],
    sortingBaskets: SORTING_BASKETS,
    initialHypotheses: [
      {
        id: 'hyp_music_peer',
        label: '肯定是小凯刚才偷偷敲响了小铃鼓',
        feedbackText: '这是听到响声时容易冒出的猜测，先去看看音乐架和地板上有没有真实物证吧！',
        supportingClueIds: [],
        contradictingClueIds: [],
        insufficientEvidenceRequiredClueIds: [
          'hs_music_shelf_tilt',
          'hs_music_ribbon_trail',
          'hs_music_mallet_roll',
        ],
        insufficientEvidenceFeedbackText:
          '现场查验了倾斜的小铃鼓、地板彩带滚痕和琴布下的圆木鼓槌，没有任何证据支持是小凯敲响的，不能凭猜测怪伙伴哦！',
        partialInsufficientFeedbackText:
          '目前已查验到的琴布下圆木鼓槌与现场线索没有任何证据支持是小凯敲响的；不能凭猜测怪伙伴，再去把其余现场线索看全吧！',
        keyOnlyInsufficientFeedbackText:
          '目前已查验了琴布下的圆木鼓槌，没有任何证据支持是小凯敲响的；再去看看架子和地面其余线索吧！',
        unverifiedKeyClueFeedbackText:
          '目前查看的现场线索没有任何证据支持是小凯敲响的，别凭猜测怪伙伴；再去掀开琴布把关键物证找齐吧！',
      },
      {
        id: 'hyp_music_unknown',
        label: '还没看清音乐角周围，现在我还不知道',
        isUnknownOption: true,
        feedbackText: '好冷静的小侦探！在没看清音乐角周围之前，先诚实说“还不知道”最稳妥！',
        supportingClueIds: ['hs_music_closed_case'],
        supportedFeedbackText:
          '保持清醒！合着的乐器柜里面确实看不见，承认还不知道很有科学精神！',
        keyOnlyUnknownFeedbackText:
          '虽然掀开琴布看到了圆木鼓槌，但还没查看木琴架和地板彩带痕，再去看看周围线索把证据链拼完整吧！',
      },
      {
        id: 'hyp_music_mallet_breeze',
        label: '可能是架子上的什么东西滑落碰响了小铃鼓',
        isSupportedByEvidence: true,
        feedbackText: '很有可能的思路！我们去木琴架边、地板上和琴布底下查查看有没有滑落痕迹吧！',
        supportingClueIds: ['hs_music_ribbon_trail', 'hs_music_mallet_roll'],
        fullTextRequiredClueIds: [
          'hs_music_shelf_tilt',
          'hs_music_ribbon_trail',
          'hs_music_mallet_roll',
        ],
        supportedFeedbackText:
          '有充分物证支持！木琴架边留着擦痕，地板彩带连着滚痕，掀开琴布果然找到了沾金粉的圆木鼓槌！',
        corroboratedPartialFeedbackText:
          '有真实物证支持！琴布下的圆木鼓槌和刚查验的现场线索相互印证，支持了这个解释；再去把最后一条现场线索补齐吧！',
        keyOnlySupportedFeedbackText:
          '我们已经掀开琴布找到了圆木鼓槌，再去看看木琴架或地板彩带痕，把证据链拼完整吧！',
        insufficientEvidenceFeedbackText:
          '快去看看倾斜的木琴架边，再亲手掀开右侧琴布核对关键物证吧！',
      },
    ],
    investigationLeads: [
      {
        id: 'lead_music_shelf_ribbon',
        label: '查看木琴架边与地板彩带滚痕',
        icon: '🥁',
        targetHotspotIds: ['hs_music_shelf_tilt', 'hs_music_ribbon_trail'],
        discoverySpokenText: '木琴架边和地板彩带旁有明显痕迹！直接点一点闪光位置收集观察线索吧。',
        unverifiedDiscoverySpokenText:
          '已经点亮这组调查目标的光圈啦！请直接在音乐角场景里点一点闪光的位置亲手查看吧。',
      },
      {
        id: 'lead_music_cloth_mallet',
        label: '掀开垂下的防尘琴布看看',
        icon: '🪵',
        targetHotspotIds: ['hs_music_mallet_roll'],
        discoverySpokenText: '防尘琴布下好像滚进去了什么！请去场景右侧亲手掀开琴布看看吧。',
        unverifiedDiscoverySpokenText:
          '已经点亮琴布位置的光圈啦！请去场景右侧亲手掀开防尘琴布查看里面有什么吧。',
      },
      {
        id: 'lead_music_thought_cabinet',
        label: '分清脑海猜想与乐器柜盲区',
        icon: '🔒',
        targetHotspotIds: ['hs_music_blame_peer', 'hs_music_closed_case'],
        discoverySpokenText: '去点一点脑海猜想气泡和合着的乐器柜，分清哪些是猜测、哪些还不知道。',
        unverifiedDiscoverySpokenText:
          '已经点亮猜想气泡与乐器柜的光圈啦！点一点分清哪些只是念头、哪些还不知道。',
      },
    ],
    resolutionSummary:
      '歪斜的小铃鼓、地板彩带滚痕和琴布下沾金粉的圆木鼓槌，支持了“圆木鼓槌滑落碰响小铃鼓”的解释；怪小凯只是没有证据的猜想。不冤枉小凯，把鼓槌放进带凹槽的乐器托盘最安心！',
    resolutionSpokenText:
      '太棒了小侦探！木琴架的碰擦痕、地板滚痕和琴布下沾着金粉的圆木鼓槌串起来啦，证明是圆木鼓槌滑落碰响了小铃鼓，没有证据支持是小凯碰的，不能凭猜测怪伙伴！',
    nextActionChoices: [
      {
        id: 'act_music_place_mat',
        label: '不凭猜测怪小凯，把圆木鼓槌放进带凹槽的稳固木托盘里',
        feedbackText: '做得真稳妥！既没冤枉身边的小凯，还帮音乐角解决了鼓槌滚落的问题！',
        isRecommended: true,
        requiredClueIds: ['hs_music_shelf_tilt', 'hs_music_ribbon_trail', 'hs_music_mallet_roll'],
        consequenceBenefit: '收益：小凯开心地继续搭积木，圆木鼓槌也稳稳停在凹槽里不再乱滚。',
        consequenceTradeoff: '代价：每次放回鼓槌时要多花两秒对准木托盘凹槽。',
        worldChangeSummary: '音乐角架子上放好了防滑木托盘，小铃鼓和圆木鼓槌安安静静躺在一起。',
        unverifiedLabel: '先不凭猜测怪小凯，把音乐角其余现场线索找齐后再整理',
        unverifiedFeedbackText: '真稳重！先不凭猜测怪伙伴，再去把音乐角剩下的现场线索查验齐全吧！',
        unverifiedConsequenceBenefit: '收益：保护了大家的友好气氛，没有在证据不全时误会伙伴。',
        unverifiedConsequenceTradeoff: '代价：音乐角全部线索还没找齐，还需要再查一查才能确定原因。',
        unverifiedWorldChangeSummary: '大家放轻脚步继续观察音乐角，波波熊陪我们把剩余位置看完。',
      },
      {
        id: 'act_music_hook_mallet',
        label: '把滑落的彩带挂回墙边挂钩，请老师一起检查架子平整',
        feedbackText: '好细心！收好滑落彩带又检查了琴架平稳，音乐角变得整整齐齐！',
        isRecommended: true,
        requiredClueIds: ['hs_music_shelf_tilt', 'hs_music_ribbon_trail', 'hs_music_mallet_roll'],
        consequenceBenefit: '收益：音乐角地面干爽整洁，架子放稳后小铃鼓不会再被碰响。',
        consequenceTradeoff: '代价：需要弯腰收拾彩带并请老师帮忙微调架子垫片。',
        worldChangeSummary: '墙边彩带挂得漂漂亮亮，音乐角的木架子稳稳站好啦。',
        unverifiedLabel: '先把地面彩带理顺避免绊倒，再继续查齐剩余现场线索',
        unverifiedFeedbackText: '好办法！先让音乐角地面安全下来，再去把剩余线索查验齐全吧！',
        unverifiedConsequenceBenefit: '收益：走过音乐角不会再被彩带绊到。',
        unverifiedConsequenceTradeoff: '代价：铃鼓怎么响的线索还没找齐，还要继续查清。',
        unverifiedWorldChangeSummary: '彩带被理顺放到一边，大家继续查看音乐角其余角落。',
      },
      {
        id: 'act_music_blame_peer',
        label: '不看琴布下的物证，还是跑去大声责怪小凯',
        feedbackText: '没有任何证据支持却去责怪伙伴会让朋友很难过哦，试试根据物证行动吧！',
        isRecommended: false,
        requiredClueIds: ['hs_music_shelf_tilt', 'hs_music_ribbon_trail', 'hs_music_mallet_roll'],
        consequenceBenefit: '收益：一时把心里的疑问大声说了出来。',
        consequenceTradeoff: '代价：在没有证据时责怪小凯既伤了友谊，滚落的鼓槌也没放回安全位置。',
        worldChangeSummary: '小凯委屈地红了眼眶，果果指着琴布下沾着金粉的鼓槌提醒我们先看事实。',
        unverifiedLabel: '还没查齐现场全部物证，就直接去大声责怪小凯',
        unverifiedFeedbackText: '目前查看的线索没有任何证据支持小凯敲了铃鼓，先找齐现场线索别怪伙伴哦！',
        unverifiedConsequenceBenefit: '收益：一时把心里的着急发泄了出来。',
        unverifiedConsequenceTradeoff: '代价：在现场线索没找齐、也没有证据支持的情况下责怪伙伴，既伤友情也没查清真相。',
        unverifiedWorldChangeSummary: '小凯委屈地低下头，波波熊提醒大家先把音乐角的现场物证找齐。',
      },
    ],
  },
  {
    id: 'case_snack_berry_jam_print',
    caseNumber: 5,
    caseBadge: '案件五 · 点心台草莓果酱印案',
    title: '点心台草莓果酱印案',
    sceneTitle: '点心台草莓果酱印案',
    sceneDescription: '点心台白色餐垫上印着几道红彤彤的草莓果酱印，大家先别急着猜，看看台面上的事实线索！',
    spokenIntro:
      '欢迎来到点心台！餐垫上多出了一道草莓果酱印，我们拿起小放大镜，仔细看看果酱罐、餐垫和格子餐布底下吧！',
    missingItemLabel: '草莓果酱印线索',
    requiredKeyClueIds: ['hs_snack_cloth_cap'],
    hotspots: [
      {
        id: 'hs_snack_jar_rim',
        name: '倾斜的小果酱瓶',
        xPercent: 28,
        yPercent: 40,
        radiusPercent: 12,
        foundDescription: '点心托盘边的草莓果酱小玻璃瓶瓶盖没盖在上面，瓶口留着一道往外流的红果酱滴痕。',
        observationPrompt: '托盘边的草莓果酱小瓶没有盖子，瓶口边沿挂着一滴红果酱。',
        spokenText: '托盘边的草莓果酱小瓶没有盖着盖子，瓶口留着一道往外倾斜的红果酱滴痕。',
        category: 'FACT',
        hint: '果酱瓶没盖盖子和瓶口滴痕是小眼睛亲眼看到的事实。',
        icon: '🍓',
        interactionVerb: '查看草莓果酱瓶',
        footprintGlowHint: '微光镜照出瓶口边沿的果酱顺着盘沿往餐垫方向滑了一小截。',
      },
      {
        id: 'hs_snack_table_trail',
        name: '餐垫上的圆圈滚印',
        xPercent: 50,
        yPercent: 72,
        radiusPercent: 13,
        foundDescription: '餐垫上印着一串均匀的红色小圆圈弧印，圆圈大小一模一样，一直滚向右侧格子餐布角。',
        observationPrompt: '餐垫上有一串间距均匀的红色弧形圆圈印，一直滚向右侧格子餐布边。',
        spokenText: '餐垫上印着一串大小一样的红色圆弧滚印，一直延伸到右侧格子餐布底下！',
        category: 'FACT',
        hint: '餐垫上圆弧滚印的形状和方向是真实留下的现场痕迹。',
        icon: '🐾',
        interactionVerb: '追踪餐垫滚印',
        footprintGlowHint: '微光镜显示这不是小手印，而是一道连续滚动的圆环锯齿边缘印。',
      },
      {
        id: 'hs_snack_cloth_cap',
        name: '餐布下的果酱瓶盖',
        xPercent: 80,
        yPercent: 56,
        radiusPercent: 13,
        foundDescription: '掀开格子餐布一角，底下躺着一枚滚落的小红瓶盖，盖子边缘一圈正好沾着新鲜草莓果酱！',
        observationPrompt: '掀开格子餐布，底下露出一枚滚落的小瓶盖，边缘一圈沾着草莓果酱！',
        spokenText: '掀开格子餐布一角，底下躺着滚落的草莓果酱小瓶盖，盖子边一圈还沾着新鲜果酱！',
        category: 'FACT',
        hint: '掀开餐布找到沾果酱的小瓶盖是眼睛清清楚楚看到的物证。',
        icon: '🧣',
        interactionVerb: '掀开格子餐布',
        requiresObjectReveal: true,
        unrevealedPrompt: '格子餐布已经掀开一角啦，底下露出一个圆圆的小瓶盖，再点一次把物证收进线索册吧！',
        footprintGlowHint: '微光镜下可见小瓶盖的齿纹尺寸和餐垫上的圆弧滚印严丝合缝。',
      },
      {
        id: 'hs_snack_blame_peer',
        name: '怪小雨抹脏的念头',
        xPercent: 18,
        yPercent: 20,
        radiusPercent: 13,
        foundDescription: '“小雨刚才最先拿小面包，肯定是他手上沾了果酱故意乱抹在餐垫上的！”',
        observationPrompt: '脑海里冒出一个想法：“肯定是刚才拿面包的小雨用手乱抹的！”',
        spokenText: '有人心里猜：“肯定是小雨用手沾了果酱乱抹在餐垫上的！”——没人拍到他乱抹，这只是猜测哦。',
        category: 'INFERENCE',
        hint: '没有人看见小雨乱抹果酱，这只是脑子里着急冒出的想法。',
        icon: '💭',
        interactionVerb: '听听脑海猜想',
      },
      {
        id: 'hs_snack_lunchbox',
        name: '合上的小布饭盒袋',
        xPercent: 68,
        yPercent: 26,
        radiusPercent: 12,
        foundDescription: '桌角放着一个拉紧束口绳的小布饭盒袋，从外面看不见里面装着什么口味的点心。',
        observationPrompt: '束口的小布饭盒袋系着绳子，从外面看不出里面装了什么点心。',
        spokenText: '桌角的小布饭盒袋系着绳子，里面装了什么东西我们现在根本看不见，还不知道。',
        category: 'UNKNOWN',
        hint: '布袋系着口看不见里面，这是现在还不知道的事。',
        icon: '🎒',
        isPermanentUnknown: true,
        interactionVerb: '看看束口小布袋',
      },
    ],
    sortingBaskets: SORTING_BASKETS,
    initialHypotheses: [
      {
        id: 'hyp_snack_peer',
        label: '肯定是小雨用手沾了果酱故意乱抹的',
        feedbackText: '这是看到果酱印时容易冒出的猜测，我们先去餐垫、果酱瓶和餐布下找找证据吧！',
        supportingClueIds: [],
        contradictingClueIds: [],
        insufficientEvidenceRequiredClueIds: [
          'hs_snack_jar_rim',
          'hs_snack_table_trail',
          'hs_snack_cloth_cap',
        ],
        insufficientEvidenceFeedbackText:
          '现场查验了没盖盖子的果酱瓶、餐垫圆弧滚印和餐布下的沾酱瓶盖，没有任何证据支持是小雨故意抹的，不能凭猜测怪小雨哦！',
        partialInsufficientFeedbackText:
          '目前已查验到的餐布下瓶盖与现场线索没有任何证据支持是小雨故意抹的；不能凭猜测怪小雨，再去把剩余现场线索看全吧！',
        keyOnlyInsufficientFeedbackText:
          '目前已查验了餐布下的沾酱瓶盖，没有任何证据支持是小雨故意抹的；再去看看果酱瓶和餐垫其余线索吧！',
        unverifiedKeyClueFeedbackText:
          '目前查看的现场线索没有任何证据支持是小雨故意抹的，别凭猜测怪小雨；再去掀开格子餐布找齐关键物证吧！',
      },
      {
        id: 'hyp_snack_unknown',
        label: '还没看清点心台周围，现在我还不知道',
        isUnknownOption: true,
        feedbackText: '好沉稳的小侦探！没看清餐垫和餐布下之前，诚实说“还不知道”非常棒！',
        supportingClueIds: ['hs_snack_lunchbox'],
        supportedFeedbackText:
          '好清醒！束口布袋里面确实看不见，保留还不知道的边界非常有科学精神！',
        keyOnlyUnknownFeedbackText:
          '虽然掀开餐布看到了沾酱小瓶盖，但还没查看果酱瓶和餐垫滚印，再去看看周围线索把证据链拼完整吧！',
      },
      {
        id: 'hyp_snack_cap_rolled',
        label: '可能是沾了果酱的瓶盖或圆圆的东西在桌上滚过',
        isSupportedByEvidence: true,
        feedbackText: '好细致的观察！餐垫上有弧形滚印，我们快去掀开格子餐布和看看果酱瓶吧！',
        supportingClueIds: ['hs_snack_table_trail', 'hs_snack_cloth_cap'],
        fullTextRequiredClueIds: [
          'hs_snack_jar_rim',
          'hs_snack_table_trail',
          'hs_snack_cloth_cap',
        ],
        supportedFeedbackText:
          '有充分物证支持！果酱瓶没有盖盖子，餐垫上留着圆弧滚印，掀开格子餐布正好看到了沾着果酱的小瓶盖！',
        corroboratedPartialFeedbackText:
          '有真实物证支持！餐布下沾果酱的小瓶盖与刚查验的现场线索相互印证，支持了这个猜想；再去把最后一条现场线索补齐吧！',
        keyOnlySupportedFeedbackText:
          '我们已经掀开餐布找到了沾果酱的小瓶盖，再去看看果酱瓶或餐垫上的滚印，把证据链拼完整吧！',
        insufficientEvidenceFeedbackText:
          '快去看看桌上的果酱瓶和滚印，再亲手掀开右侧格子餐布核对关键物证吧！',
      },
    ],
    investigationLeads: [
      {
        id: 'lead_snack_jar_trail',
        label: '查看果酱小瓶与餐垫上的滚印',
        icon: '🍓',
        targetHotspotIds: ['hs_snack_jar_rim', 'hs_snack_table_trail'],
        discoverySpokenText: '果酱小瓶旁和餐垫上有清楚痕迹！直接在场景里点一点闪光位置收集吧。',
        unverifiedDiscoverySpokenText:
          '已经点亮果酱瓶和餐垫痕迹的光圈啦！请直接在点心台场景里点一点查看吧。',
      },
      {
        id: 'lead_snack_cloth',
        label: '掀开格子餐布角看看底下',
        icon: '🧣',
        targetHotspotIds: ['hs_snack_cloth_cap'],
        discoverySpokenText: '格子餐布底下好像藏着滚过去的东西！去场景右侧亲手掀开餐布看看吧。',
        unverifiedDiscoverySpokenText:
          '已经点亮格子餐布的光圈啦！请去场景右侧亲手掀开格子餐布查看底下有什么吧。',
      },
      {
        id: 'lead_snack_thought_bag',
        label: '分辨脑海猜想与束口布袋盲区',
        icon: '🎒',
        targetHotspotIds: ['hs_snack_blame_peer', 'hs_snack_lunchbox'],
        discoverySpokenText: '点一点脑海猜想气泡和束口布袋，分清哪些只是想法、哪些还不知道。',
        unverifiedDiscoverySpokenText:
          '已经点亮猜想气泡与束口布袋的光圈啦！点一点分清想法与盲区吧。',
      },
    ],
    resolutionSummary:
      '没盖盖子的果酱瓶、餐垫上的圆弧滚印和格子餐布下的沾酱瓶盖，支持了“沾果酱的瓶盖滚过餐垫”的解释；怪小雨只是没有证据的猜想。不冤枉伙伴，一起擦净餐垫盖好瓶盖最开心！',
    resolutionSpokenText:
      '太棒了小侦探！没盖盖子的果酱瓶、餐垫的圆弧滚印和格子餐布下沾果酱的小瓶盖串起来啦，证明是瓶盖滚过留下的印子，没有证据支持是小雨乱抹的，绝不能凭猜测怪伙伴！',
    nextActionChoices: [
      {
        id: 'act_snack_wipe_and_cap',
        label: '不凭猜测怪小雨，把瓶盖擦净拧紧，用湿纸巾一起擦干净餐垫',
        feedbackText: '做得真棒！既查明了果酱印的原因，又保护了和小雨的友好点心时光！',
        isRecommended: true,
        requiredClueIds: ['hs_snack_jar_rim', 'hs_snack_table_trail', 'hs_snack_cloth_cap'],
        consequenceBenefit: '收益：餐垫干干净净，果酱瓶盖也稳稳拧回瓶口不会再滚丢。',
        consequenceTradeoff: '代价：需要先动手把瓶盖和餐垫上的果酱擦一擦。',
        worldChangeSummary: '点心台重新变得香甜整洁，小雨笑着分给大家一人一块小饼干！',
        unverifiedLabel: '先不凭猜测怪小雨，等把点心台全部线索查清后再动手清理',
        unverifiedFeedbackText: '真稳重！先不凭猜测怪伙伴，再去把点心台剩余的现场线索查齐吧！',
        unverifiedConsequenceBenefit: '收益：保护了点心台的友好气氛，没有急着下判断。',
        unverifiedConsequenceTradeoff: '代价：点心台现场线索还没全部查齐，还待继续查看确认。',
        unverifiedWorldChangeSummary: '大家友好地点点头，波波熊陪我们在点心台继续找齐剩余线索。',
      },
      {
        id: 'act_snack_deep_tray',
        label: '把果酱瓶和瓶盖放进深边点心盘里，防止下次随手放滚走',
        feedbackText: '好聪明的办法！深边小托盘能接住瓶盖，再也不怕沾着果酱到处滚啦！',
        isRecommended: true,
        requiredClueIds: ['hs_snack_jar_rim', 'hs_snack_table_trail', 'hs_snack_cloth_cap'],
        consequenceBenefit: '收益：以后抹完果酱顺手把瓶盖放进深托盘，桌面整洁省心。',
        consequenceTradeoff: '代价：点心台需要多摆一个深边小托盘占一小块位置。',
        worldChangeSummary: '点心台中央摆上了暖黄色深边托盘，果酱瓶和瓶盖稳稳住在一起。',
        unverifiedLabel: '先把果酱瓶稳稳扶好免得再倾倒，同时继续查齐剩余线索',
        unverifiedFeedbackText: '好细心！先稳住果酱瓶不洒出来，再去把点心台其余线索查验齐全吧！',
        unverifiedConsequenceBenefit: '收益：果酱瓶不会再倾斜滴落。',
        unverifiedConsequenceTradeoff: '代价：台面上的果酱印原因还没找齐线索确认。',
        unverifiedWorldChangeSummary: '果酱瓶稳稳站好在桌边，大家继续查找剩余现场线索。',
      },
      {
        id: 'act_snack_blame_peer',
        label: '不看餐布下的瓶盖物证，还是跑去责怪小雨乱抹果酱',
        feedbackText: '没有证据支持却责怪朋友会让伙伴很委屈哦，先看看餐布下留下的物证吧！',
        isRecommended: false,
        requiredClueIds: ['hs_snack_jar_rim', 'hs_snack_table_trail', 'hs_snack_cloth_cap'],
        consequenceBenefit: '收益：一时把心里的着急发泄了出来。',
        consequenceTradeoff: '代价：在没有证据时责怪小雨既伤了朋友的心，沾酱瓶盖也还藏在餐布下没收好。',
        worldChangeSummary: '小雨委屈地红了眼眶，波波熊指着餐布底下的小瓶盖提醒大家先看事实。',
        unverifiedLabel: '还没找齐点心台全部物证，就直接去责怪小雨乱抹果酱',
        unverifiedFeedbackText: '没有任何证据支持是小雨乱抹的，先把点心台现场物证找齐再判断吧！',
        unverifiedConsequenceBenefit: '收益：一时把心里的着急说了出来。',
        unverifiedConsequenceTradeoff: '代价：在现场线索未查齐、也没有证据支持时责怪小雨，既伤友谊也没查清原因。',
        unverifiedWorldChangeSummary: '小雨委屈地低下头，波波熊提醒大家先把点心台的真实物证找齐。',
      },
    ],
  },
  {
    id: 'case_sandbox_dual_footprints',
    caseNumber: 6,
    caseBadge: '案件六 · 沙池小铲子双脚印存疑案',
    title: '沙池小铲子双脚印存疑案',
    sceneTitle: '沙池小铲子双脚印存疑案',
    sceneDescription: '沙池边常用的黄色小铲子不见了，湿沙上留下了两路不一样的脚印，真能立刻断定去了哪里吗？',
    spokenIntro:
      '欢迎来到阳光沙池！黄色小铲子找不到了，地上有两条岔开的脚印，我们拿起放大镜，诚实查查看哪些能确定、哪些还不知道！',
    missingItemLabel: '沙池黄色小铲子',
    isInconclusiveCase: true,
    requiredKeyClueIds: ['hs_sand_tarp_mark', 'hs_sand_locked_chest'],
    hotspots: [
      {
        id: 'hs_sand_bucket_edge',
        name: '沙桶旁的双重脚印',
        xPercent: 22,
        yPercent: 52,
        radiusPercent: 12,
        foundDescription: '倒扣的蓝沙桶旁，湿沙上叠着一大一小两组不同的鞋印，看不出谁先踩谁后踩。',
        observationPrompt: '蓝沙桶旁叠着两组不一样的鞋印，只能看到有好几个脚印。',
        spokenText: '蓝沙桶旁的湿沙上叠着两组不同的鞋印，但只凭鞋印还看不出小铲子去了哪里。',
        category: 'FACT',
        hint: '沙桶旁叠着两组脚印是眼睛看到的事实，但还没有说明铲子的去向。',
        icon: '🪣',
        interactionVerb: '查看沙桶旁脚印',
        footprintGlowHint: '微光镜照出两组纹路不同的鞋印交错在一起，踩印先后完全分辨不出。',
      },
      {
        id: 'hs_sand_fork_tracks',
        name: '沙框边的分岔脚印',
        xPercent: 50,
        yPercent: 83,
        radiusPercent: 13,
        foundDescription: '湿润的沙框边，脚印清楚地分成了两条岔路：一路指向右侧防尘布，另一路指向锁着的工具木箱。',
        observationPrompt: '湿沙上的脚印在木框边分成了两条岔路，分别走向防尘布和工具木箱。',
        spokenText: '沙框边上的脚印分成了两条岔路，一条通向防尘布，一条通向关着的工具木箱！',
        category: 'FACT',
        hint: '两条分岔的脚印路线是小眼睛清清楚楚看到的事实。',
        icon: '👣',
        interactionVerb: '追踪分岔脚印',
        footprintGlowHint: '微光镜亮起两条平行岔道光纹：一路拐进防尘布，一路停在工具木箱门前。',
      },
      {
        id: 'hs_sand_tarp_mark',
        name: '防尘布下的空铲痕',
        xPercent: 78,
        yPercent: 55,
        radiusPercent: 13,
        foundDescription: '掀开蓝色沙池防尘布，沙面上只留着一道浅浅的铲柄压痕，黄色小铲子并不在防尘布底下！',
        observationPrompt: '掀开防尘布，沙面上只躺着一道空空的铲柄压痕，并没有黄色小铲子！',
        spokenText: '我们掀开沙池防尘布，底下只留着一道浅浅的铲柄压痕，黄色小铲子并不在这里！',
        category: 'FACT',
        hint: '掀开防尘布看到只有压痕没有铲子，直接排除了“压在防尘布下”的猜想。',
        icon: '🏖️',
        interactionVerb: '掀开沙池防尘布',
        requiresObjectReveal: true,
        unrevealedPrompt: '沙池防尘布掀开啦，沙面上只有一道长条压痕，再点一次仔细查验并收进线索册吧！',
        footprintGlowHint: '微光镜照见长条压痕边缘没有铲斗印，说明小铲子已经不在防尘布下了。',
      },
      {
        id: 'hs_sand_blame_peer',
        name: '怪小奇藏走的念头',
        xPercent: 21,
        yPercent: 16,
        radiusPercent: 13,
        foundDescription: '“刚才小奇第一个跑出沙池，肯定是他悄悄把黄色小铲子藏起来了！”',
        observationPrompt: '脑海里冒出一个想法：“肯定是最先跑出沙池的小奇偷偷把铲子藏走了！”',
        spokenText: '有人心里猜：“肯定是刚才第一个跑出沙池的小奇把小铲子藏起来了！”——没有看见他拿铲子，这只是猜想。',
        category: 'INFERENCE',
        hint: '没人看见小奇拿铲子，这只是脑海里的猜测念头。',
        icon: '💭',
        interactionVerb: '听听脑海猜想',
      },
      {
        id: 'hs_sand_locked_chest',
        name: '合紧的工具木箱',
        xPercent: 76,
        yPercent: 19,
        radiusPercent: 12,
        foundDescription: '沙池边的厚木头工具箱紧紧扣着门栓，从外面完全看不见里面有没有收着黄色小铲子。',
        observationPrompt: '沙池边的木头工具箱紧紧关着门，外面看不出里面有没有放着小铲子。',
        spokenText: '木头工具箱关得严严实实的，里面有没有收着黄色小铲子，我们现在谁也看不见、还不知道。',
        category: 'UNKNOWN',
        hint: '木箱关着看不见里面，小铲子在不在箱子里属于还不知道的事。',
        icon: '🔒',
        isPermanentUnknown: true,
        interactionVerb: '查看关紧的工具箱',
        footprintGlowHint: '微光镜只能照到门前停下的鞋印，穿透不了厚厚的木箱门板。',
      },
    ],
    sortingBaskets: SORTING_BASKETS,
    initialHypotheses: [
      {
        id: 'hyp_sand_peer',
        label: '肯定是最先离开的小奇把小铲子藏走了',
        feedbackText: '这是着急时容易冒出的猜想，虽然地面有两条脚印，快去掀开防尘布和看看工具箱吧！',
        supportingClueIds: [],
        contradictingClueIds: [],
        insufficientEvidenceFeedbackText:
          '目前找到的线索还不能证明就是小奇藏走的，再去把沙池防尘布和工具木箱等关键位置查验完吧！',
      },
      {
        id: 'hyp_sand_unknown',
        label: '现在证据还不够，我还不知道',
        isUnknownOption: true,
        isSupportedByEvidence: true,
        feedbackText: '真清醒！在脚印分岔、关键箱子又关着看不见时，诚实说“还不知道”最科学！',
        supportingClueIds: ['hs_sand_tarp_mark', 'hs_sand_locked_chest'],
        supportedFeedbackText:
          '太有科学精神了！防尘布下只有空压痕，两组脚印又指向不同地方且工具箱关着看不见，多种可能都存在，承认“现在证据还不够、还不知道”才是最准确的结论！',
        insufficientEvidenceFeedbackText:
          '很稳重！不过还有关键位置没查验完，快去掀开沙池防尘布、查看关紧的工具木箱检验一下吧！',
      },
      {
        id: 'hyp_sand_under_tarp',
        label: '黄色小铲子肯定就压在沙池防尘布底下',
        isSupportedByEvidence: false,
        feedbackText: '地面确实有一路脚印走向防尘布，我们亲手掀开沙池防尘布验证一下吧！',
        supportingClueIds: [],
        contradictingClueIds: ['hs_sand_tarp_mark'],
        contradictedFeedbackText:
          '我们已经亲手掀开沙池防尘布啦，下面只有一道空空的铲柄压痕，没有小铲子，证据直接反驳了“压在防尘布下”的猜想哦！',
        insufficientEvidenceFeedbackText:
          '还没亲手掀开沙池防尘布查看之前，还不能确定小铲子一定在里面哦。',
      },
    ],
    investigationLeads: [
      {
        id: 'lead_sand_tracks',
        label: '查看沙桶旁双脚印与分岔脚印',
        icon: '👣',
        targetHotspotIds: ['hs_sand_bucket_edge', 'hs_sand_fork_tracks'],
        discoverySpokenText: '沙桶旁和木框边有两组分岔脚印！请在场景中点一点这两处湿沙痕迹。',
        unverifiedDiscoverySpokenText:
          '已经点亮湿沙脚印的光圈啦！请直接在沙池场景里点一点查看吧。',
      },
      {
        id: 'lead_sand_tarp',
        label: '亲手掀开蓝色沙池防尘布',
        icon: '🏖️',
        targetHotspotIds: ['hs_sand_tarp_mark'],
        discoverySpokenText: '去场景右侧点一点蓝色沙池防尘布，亲手掀开看看底下有没有小铲子！',
        unverifiedDiscoverySpokenText:
          '已经点亮沙池防尘布的光圈啦！去场景右侧亲手掀开看看底下有什么吧。',
      },
      {
        id: 'lead_sand_chest',
        label: '听听小奇猜想并查看关紧的工具箱',
        icon: '🔒',
        targetHotspotIds: ['hs_sand_blame_peer', 'hs_sand_locked_chest'],
        discoverySpokenText: '点一点猜想气泡和关紧的工具木箱，看看哪些是猜测、哪些还看不见。',
        unverifiedDiscoverySpokenText:
          '已经点亮猜想气泡与工具木箱的光圈啦！点一点分清猜测与看不见的盲区吧。',
      },
    ],
    resolutionSummary:
      '掀开沙池防尘布只看到了空铲痕，直接排除了“压在防尘布下”；同时两组脚印分岔，另一路指向关得严严实实的工具木箱。因为箱子内部看不见，老师收走或同学放回箱子等可能都存在，承认“现在证据还不够、还不知道”才是最诚实的侦探结论！',
    resolutionSpokenText:
      '太棒了小侦探！防尘布底下只有空压痕，双脚印又各自岔开、木箱内部看不见，现在确实有多种可能，诚实承认“证据还不够、我还不知道”也不乱怪伙伴，真厉害！',
    nextActionChoices: [
      {
        id: 'act_sand_ask_teacher_chest',
        label: '不凭猜测怪小奇，和大家一起请老师打开工具木箱看一看',
        feedbackText: '太有办法啦！证据不足时不冤枉小奇，也不硬掰箱锁，请老师一起核实最稳妥！',
        isRecommended: true,
        requiredClueIds: [
          'hs_sand_bucket_edge',
          'hs_sand_fork_tracks',
          'hs_sand_tarp_mark',
          'hs_sand_locked_chest',
        ],
        consequenceBenefit: '收益：既没冤枉伙伴，又能请老师安全打开工具木箱核实真相。',
        consequenceTradeoff: '代价：需要跑几步请老师过来一起看，多等一会儿才知道结果。',
        worldChangeSummary: '大家友好地朝着小奇点点头，一起牵着手去请值班老师打开工具木箱看看。',
        unverifiedLabel: '先不凭猜测怪小奇，去把沙池里全部线索都查验完再请老师',
        unverifiedFeedbackText: '真稳妥！先不凭猜测怪伙伴，再去把沙池里剩余位置和盲区查齐吧！',
        unverifiedConsequenceBenefit: '收益：保护了沙池伙伴之间的信任，不急着下定论。',
        unverifiedConsequenceTradeoff: '代价：沙池所有可见线索和盲区还没全查完，需要再看清楚。',
        unverifiedWorldChangeSummary: '大家安静下来继续查看沙池周围，波波熊陪我们看清每一条痕迹。',
      },
      {
        id: 'act_sand_make_sign_rack',
        label: '给沙池边立一个挂小铲子的小木架，约定玩完一起挂回原位',
        feedbackText: '好主意！有了专门的挂钩木架，以后大家一眼就能看到小铲子挂在哪里啦！',
        isRecommended: true,
        requiredClueIds: [
          'hs_sand_bucket_edge',
          'hs_sand_fork_tracks',
          'hs_sand_tarp_mark',
          'hs_sand_locked_chest',
        ],
        consequenceBenefit: '收益：立好了收纳小木架，以后玩完沙子都能看清工具归位。',
        consequenceTradeoff: '代价：眼下这把黄色小铲子还需要等老师开箱确认后再挂上去。',
        worldChangeSummary: '沙池木框旁摆上了可爱的小工具挂架，大家开心地把小水桶先排整齐。',
        unverifiedLabel: '先整理好沙桶和小防尘布，再把沙池其余位置和箱门查清',
        unverifiedFeedbackText: '好主意！先把防尘布和沙桶整理好，再去把沙池其余线索查清吧！',
        unverifiedConsequenceBenefit: '收益：沙池周边先收拾整齐了，不会被工具绊倒。',
        unverifiedConsequenceTradeoff: '代价：沙池线索与盲区还没全部查齐，还待继续查看。',
        unverifiedWorldChangeSummary: '沙池周围变得整整齐齐，大家接着查看剩下的线索。',
      },
      {
        id: 'act_sand_blame_peer',
        label: '不管防尘布下没有铲子也不问老师，一口咬定就是小奇藏走了',
        feedbackText: '现场两种脚印、木箱又看不见里面，没有证据就责怪小奇会让好朋友很难过哦！',
        isRecommended: false,
        requiredClueIds: [
          'hs_sand_bucket_edge',
          'hs_sand_fork_tracks',
          'hs_sand_tarp_mark',
          'hs_sand_locked_chest',
        ],
        consequenceBenefit: '收益：一时把心里的着急发泄了出来。',
        consequenceTradeoff: '代价：万一小铲子是被放进了工具木箱，就会在缺乏证据时错怪小奇。',
        worldChangeSummary: '小奇委屈地愣在沙池边，果果指着关紧的工具木箱提醒大家“现在还不知道”。',
        unverifiedLabel: '还没查清沙池线索和盲区，就一口咬定是小奇藏走了小铲子',
        unverifiedFeedbackText: '在证据还不够、盲区也还没查看前，绝不能凭猜测责怪小奇哦！',
        unverifiedConsequenceBenefit: '收益：一时把心里的着急说了出来。',
        unverifiedConsequenceTradeoff: '代价：在现场线索尚未查清时指责伙伴，既伤感情也没查明铲子去了哪里。',
        unverifiedWorldChangeSummary: '小奇委屈地低下头，波波熊提醒大家先把沙池所有线索和盲区查齐。',
      },
    ],
  },
];

export function adaptCrayonCaseToThemedScenario(
  caseDef: CrayonDetectiveCaseDefinition
): ThemedDetectiveScenario {
  return {
    id: caseDef.id,
    caseNumber: caseDef.caseNumber === 1 ? 1 : 2,
    caseBadge: caseDef.caseBadge,
    structureId: StructureId.FACT_VS_INFERENCE,
    themeId: 'drawing',
    themeTitle: '画画与生活观察',
    sceneTitle: caseDef.sceneTitle,
    auditStatus: 'AUDITED_FROZEN_V1',
    auditorSignOff: 'ChildCognitiveSafetyCommittee-2026-03-A',
    frozenVersion: '1.0.0-frozen',
    sceneDescription: caseDef.sceneDescription,
    spokenIntro: caseDef.spokenIntro,
    missingItemLabel: caseDef.missingItemLabel,
    requiredKeyClueIds: caseDef.requiredKeyClueIds,
    isInconclusiveCase: Boolean(caseDef.isInconclusiveCase),
    hotspots: caseDef.hotspots,
    sortingBaskets: caseDef.sortingBaskets,
    initialHypotheses: caseDef.initialHypotheses,
    investigationLeads: caseDef.investigationLeads,
    resolutionSummary: caseDef.resolutionSummary,
    nextActionChoices: caseDef.nextActionChoices,
  };
}

export function getCrayonDetectiveCaseById(
  caseId: string
): CrayonDetectiveCaseDefinition {
  return (
    CRAYON_DETECTIVE_CASES.find((item) => item.id === caseId) ||
    CRAYON_DETECTIVE_CASES[0]
  );
}

export interface PlacementEvaluation {
  readonly isMatch: boolean;
  readonly spokenFeedback: string;
}

export function evaluateCluePlacement(
  clueCategory: string,
  targetBasket: SortingBasketType
): PlacementEvaluation {
  if (clueCategory === 'FACT') {
    if (targetBasket === 'EYES_OBSERVED') {
      return {
        isMatch: true,
        spokenFeedback: '找对啦！这是小眼睛和相机能拍到的真实事实。',
      };
    } else {
      return {
        isMatch: false,
        spokenFeedback: '再看一看，这是眼睛清清楚楚看到的证据哦，要不要试着放进“眼睛看到的”盒子里？',
      };
    }
  }

  if (clueCategory === 'INFERENCE') {
    if (targetBasket === 'MIND_GUESSED') {
      return {
        isMatch: true,
        spokenFeedback: '太棒了！这是小脑袋里的猜想和念头，可能对也可能不对。',
      };
    } else {
      return {
        isMatch: false,
        spokenFeedback: '温和提示：这是奇奇脑海里自己猜的念头，眼睛没有拍到证据哦，放进“脑子想到的”泡泡里更合适呢。',
      };
    }
  }

  if (clueCategory === 'UNKNOWN') {
    if (targetBasket === 'STILL_UNKNOWN') {
      return {
        isMatch: true,
        spokenFeedback: '非常清醒！不知道就是不知道，承认还不知道也是很有力量的事！',
      };
    } else {
      return {
        isMatch: false,
        spokenFeedback: '书包拉链拉着，我们谁也看不见里面，所以这是一件“还不知道”的事，不要凭空猜想哦。',
      };
    }
  }

  return {
    isMatch: false,
    spokenFeedback: '我们试着把卡片换个盒子摆摆看吧。',
  };
}
