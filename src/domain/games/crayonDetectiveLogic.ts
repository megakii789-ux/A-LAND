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
];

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
