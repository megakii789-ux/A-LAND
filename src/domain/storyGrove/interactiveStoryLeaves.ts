import { CampTransferGoalId } from '../cognitive/productExperienceMetrics';

export type InteractiveStoryLeafId =
  | 'cup-size'
  | 'toy-share'
  | 'rain-weather'
  | 'rain-play'
  | 'not-my-fault'
  | 'two-homes-rules';

export type CupTablePosition = 'CENTER_TABLE' | 'NEXT_TO_BLOCK' | 'NEXT_TO_BUCKET';

export type FlashlightBeamTarget =
  | 'OFF'
  | 'SHADOW_CURTAIN'
  | 'OUTSIDE_BRANCH'
  | 'LANTERN_DIFFUSER'
  | 'TENT_INSIDE';

export interface StorySceneHotspot {
  id: string;
  label: string;
  shortHint: string;
  xPercent: number;
  yPercent: number;
  inspectObservation: string;
  inspectCharacterLine: string;
  speakerName: string;
  isKeyObservation: boolean;
}

export interface StorySceneActionChoice {
  id: string;
  label: string;
  shortTag: string;
  childActionLine: string;
  sceneVisualEffect:
    | 'COMPARE_BOTH'
    | 'SINGLE_SIDE_ONLY'
    | 'ASK_NEED'
    | 'COOPERATE_ROLES'
    | 'HOURGLASS_TURNS'
    | 'GRAB_FIRST'
    | 'RAIN_BOTH_PERSPECTIVES'
    | 'RAIN_INDOOR_PICNIC_INVITE'
    | 'RAIN_ONLY_BLAME_SKY'
    | 'RAIN_TENT_LANTERN_COZY'
    | 'RAIN_WINDOW_CHIME_LISTEN'
    | 'RAIN_SULK_ALL_RUINED'
    | 'FAULT_SEPARATE_CIRCLES'
    | 'FAULT_ASK_TRUSTED_ADULT'
    | 'FAULT_SELF_BLAME_HEAVY'
    | 'RULES_ROUTINE_DIAL_CARD'
    | 'RULES_COZY_SHARED_BEDTIME'
    | 'RULES_JUDGE_ONE_WRONG';
  consequenceSummary: string;
  characterResponses: {
    speaker: string;
    mood: 'HAPPY' | 'THOUGHTFUL' | 'SURPRISED' | 'UPSET';
    line: string;
  }[];
  cognitiveTakeaway: string;
  encouragesRevision: boolean;
  revisionPrompt?: string;
  islandLinkNote: string;
  /** Sprint 4 FIX-02: 与该具体行动绑定的必要观察证据 ID（不限制先观察还是先行动，但必须获取对应证据才算达成认知目标） */
  requiredHotspotIds: string[];
}

export interface InteractiveStoryLeafDefinition {
  id: InteractiveStoryLeafId;
  title: string;
  subtitle: string;
  sceneSettingPrompt: string;
  characters: {
    id: string;
    name: string;
    roleNote: string;
  }[];
  hotspots: StorySceneHotspot[];
  actions: StorySceneActionChoice[];
}

export const INTERACTIVE_STORY_LEAVES: Record<InteractiveStoryLeafId, InteractiveStoryLeafDefinition> = {
  'cup-size': {
    id: 'cup-size',
    title: '一只杯子，是大还是小？',
    subtitle: '动手把蓝水杯移到积木和水桶旁边比一比',
    sceneSettingPrompt:
      '点击或移动桌上的蓝水杯，让它先后挨着左边的小积木和右边的大水桶，看看会发生什么！',
    characters: [
      { id: 'squirrel', name: '小松鼠跳跳', roleNote: '手掌小小，抱着小木积木' },
      { id: 'elephant', name: '小象噗噗', roleNote: '鼻子长长，提着大水桶' },
    ],
    hotspots: [
      {
        id: 'obj_wooden_block',
        label: '小松鼠的小积木',
        shortHint: '左边的迷你木块',
        xPercent: 22,
        yPercent: 64,
        inspectObservation: '小积木只有小松鼠爪子那么大，蓝水杯立在它旁边像一座小塔。',
        inspectCharacterLine: '跳跳指着积木说：“你看！杯子比我的积木高好多，当然是大杯子呀！”',
        speakerName: '小松鼠跳跳',
        isKeyObservation: true,
      },
      {
        id: 'obj_blue_cup',
        label: '森林蓝水杯',
        shortHint: '可移动的蓝色水杯',
        xPercent: 50,
        yPercent: 58,
        inspectObservation: '蓝水杯杯身上画着两格水位线，不管移到左边还是右边，它自己的大小一点儿也没变。',
        inspectCharacterLine: '果果轻声问：“杯子自己没有变魔术，为什么跳跳和噗噗说的不一样呢？”',
        speakerName: '小松鼠果果',
        isKeyObservation: false,
      },
      {
        id: 'obj_elephant_bucket',
        label: '小象的大水桶',
        shortHint: '右边的木水桶',
        xPercent: 78,
        yPercent: 52,
        inspectObservation: '大水桶圆滚滚的，能装下好几杯水，蓝水杯挨着它就像一颗小纽扣。',
        inspectCharacterLine: '噗噗晃晃长鼻子：“我平时喝一桶水，这只蓝杯子还不够我喝一口呢，真小！”',
        speakerName: '小象噗噗',
        isKeyObservation: true,
      },
      {
        id: 'obj_twig_ruler',
        label: '刻度小树枝',
        shortHint: '桌沿边的测量树枝',
        xPercent: 50,
        yPercent: 82,
        inspectObservation: '小树枝上有三道刻痕：记录着不同物品的高度刻度。',
        inspectCharacterLine: '果果点点头：“试着把蓝水杯分别移到小积木和大水桶旁边比一比吧！”',
        speakerName: '小松鼠果果',
        isKeyObservation: false,
      },
    ],
    actions: [
      {
        id: 'act_compare_both_sides',
        label: '把蓝水杯先后移到小积木和大水桶旁比一比',
        shortTag: '两边都比一比',
        childActionLine: '我把蓝水杯先移到小积木旁，再移到大水桶旁，发现它比积木大、比水桶小！',
        sceneVisualEffect: 'COMPARE_BOTH',
        consequenceSummary: '木桌上升起了双侧对比线：同一只蓝水杯，在小积木旁显大，在大水桶旁显小。',
        characterResponses: [
          {
            speaker: '小松鼠跳跳',
            mood: 'SURPRISED',
            line: '哇！原来我只盯着我的小积木看，跟大水桶比它真的变小啦！',
          },
          {
            speaker: '小象噗噗',
            mood: 'HAPPY',
            line: '哈哈，原来我们两个都没说错，只是拿来比较的东西不一样！',
          },
        ],
        cognitiveTakeaway:
          '同一只杯子没有改变，只是比较对象改变了。换个参照物比一比，就能明白为什么大家想法不同。',
        encouragesRevision: false,
        islandLinkNote: '故事林树冠亮起了“双视角对比果”，小岛伙伴记住了你的双边观察法。',
        requiredHotspotIds: ['obj_wooden_block', 'obj_elephant_bucket'],
      },
      {
        id: 'act_only_look_squirrel',
        label: '只看小松鼠这边，宣布蓝水杯就是大杯子',
        shortTag: '只看一边下结论',
        childActionLine: '蓝水杯比小积木高这么多，它肯定就是大杯子，小象说错了！',
        sceneVisualEffect: 'SINGLE_SIDE_ONLY',
        consequenceSummary:
          '视线只停在左边小积木上，右边的大水桶被阴影盖住了，小象委屈地垂下了鼻子。',
        characterResponses: [
          {
            speaker: '小松鼠跳跳',
            mood: 'HAPPY',
            line: '耶！你帮我说话啦！',
          },
          {
            speaker: '小象噗噗',
            mood: 'UPSET',
            line: '可是你还没把杯子移到我的大水桶旁边比一比呢……只看一边，我好委屈呀。',
          },
        ],
        cognitiveTakeaway:
          '只看一边就急着下结论，容易漏掉另一半重要的画面。去把蓝水杯移到大水桶旁边看看吧！',
        encouragesRevision: true,
        revisionPrompt: '试试把蓝水杯移到右边大水桶旁，看看两边对比有什么不同！',
        islandLinkNote: '你可以随时移动木桌上的蓝水杯继续观察，换个办法看看小象的反应。',
        requiredHotspotIds: ['obj_wooden_block', 'obj_elephant_bucket'],
      },
      {
        id: 'act_ask_usage_need',
        label: '问问跳跳和噗噗各自想用杯子做什么',
        shortTag: '问问各自需要',
        childActionLine: '跳跳、噗噗，你们今天想用这只蓝水杯装什么呀？',
        sceneVisualEffect: 'ASK_NEED',
        consequenceSummary:
          '桌面上浮现出两人的心愿泡泡：跳跳想用它给小芽浇水，噗噗想接满一整桶洗澡水。',
        characterResponses: [
          {
            speaker: '小松鼠跳跳',
            mood: 'HAPPY',
            line: '我想给小花苗浇水，这杯水刚好够浇三棵小苗！',
          },
          {
            speaker: '小象噗噗',
            mood: 'THOUGHTFUL',
            line: '我想装水冲背，怪不得觉得它小！那这只蓝杯子先给跳跳浇花吧。',
          },
        ],
        cognitiveTakeaway: '了解双方各自的参照物和真实需要，矛盾一下子就解开啦！',
        encouragesRevision: false,
        islandLinkNote: '故事林叶片长出了温暖露珠，小岛伙伴记住了你先观察再询问需要的好方法。',
        requiredHotspotIds: ['obj_wooden_block', 'obj_elephant_bucket'],
      },
    ],
  },
  'toy-share': {
    id: 'toy-share',
    title: '两个人想玩同一辆小火车',
    subtitle: '点点火车轨道边的道具，试试怎么玩更开心',
    sceneSettingPrompt:
      '森林木地板上只有一辆红色小火车头，小熊和小浣熊都想现在玩。先点点地上的物件看看都有什么吧！',
    characters: [
      { id: 'bear', name: '小熊波波', roleNote: '想推着火车头在长轨道上跑' },
      { id: 'raccoon', name: '小浣熊乐乐', roleNote: '搭好了积木车站想让火车进站' },
    ],
    hotspots: [
      {
        id: 'obj_red_train',
        label: '红色小火车头',
        shortHint: '轨道中央唯一的火车头',
        xPercent: 48,
        yPercent: 56,
        inspectObservation:
          '只有一辆红色火车头，车钩后面还可以挂果子车厢，必须沿着木轨才能开进车站。',
        inspectCharacterLine: '波波抱紧车头说：“我最喜欢推火车头呜呜跑了！”',
        speakerName: '小熊波波',
        isKeyObservation: true,
      },
      {
        id: 'obj_station_blocks',
        label: '积木小车站',
        shortHint: '小浣熊搭好的车站拱门',
        xPercent: 78,
        yPercent: 54,
        inspectObservation:
          '小浣熊用彩色木块搭好了精致的站台，没有火车开过来，车站就冷冷清清的。',
        inspectCharacterLine:
          '乐乐指着站台说：“我搭了半天车站，如果火车不来停靠，车站就没有乘客啦！”',
        speakerName: '小浣熊乐乐',
        isKeyObservation: true,
      },
      {
        id: 'obj_acorn_hourglass',
        label: '松果计时沙漏',
        shortHint: '地毯左边的小沙漏',
        xPercent: 22,
        yPercent: 66,
        inspectObservation: '沙漏流完一次正好可以让小火车绕轨道跑两圈，适合用来约定轮流时间。',
        inspectCharacterLine: '果果提醒道：“用沙漏看得见时间，等待的人心里就不慌啦。”',
        speakerName: '小松鼠果果',
        isKeyObservation: false,
      },
      {
        id: 'obj_whistle_flag',
        label: '站长小绿旗与铃铛',
        shortHint: '车站旁的指挥道具',
        xPercent: 64,
        yPercent: 78,
        inspectObservation:
          '绿旗一挥、铃铛一响，小火车就能准时进站和发车，原来当站长也超有趣！',
        inspectCharacterLine: '乐乐眼睛一亮：“哇，摇铃铛指挥火车进站好像也很酷耶！”',
        speakerName: '小浣熊乐乐',
        isKeyObservation: true,
      },
    ],
    actions: [
      {
        id: 'act_cooperate_station_driver',
        label: '分工一起玩：波波当司机开火车，乐乐摇绿旗当站长接客',
        shortTag: '司机+站长分工玩',
        childActionLine:
          '波波开红色火车头，乐乐拿着小绿旗在积木车站指挥进站，下一圈再互换角色！',
        sceneVisualEffect: 'COOPERATE_ROLES',
        consequenceSummary:
          '红色小火车呜呜开进积木车站，乐乐摇响站长铃铛，两人的玩耍合在了一条轨道上！',
        characterResponses: [
          {
            speaker: '小熊波波',
            mood: 'HAPPY',
            line: '火车进站啰！有乐乐当站长摇旗子，开火车变得更好玩了！',
          },
          {
            speaker: '小浣熊乐乐',
            mood: 'HAPPY',
            line: '叮铃铃！第一班森林列车准时到站，下一圈换我当司机哟！',
          },
        ],
        cognitiveTakeaway:
          '当两个人都想玩同一个玩具时，先了解火车、车站和指挥旗的作用，分工合作会让快乐翻倍！',
        encouragesRevision: false,
        islandLinkNote: '故事林轨道亮起了金色信号灯，小岛记住了你的合作新点子。',
        requiredHotspotIds: ['obj_red_train', 'obj_station_blocks', 'obj_whistle_flag'],
      },
      {
        id: 'act_hourglass_turns',
        label: '放好松果沙漏：约定沙漏流完一轮就交换火车头',
        shortTag: '用沙漏约定轮流',
        childActionLine:
          '我们把松果沙漏立在中间，波波先开两圈，沙漏流完就换乐乐开进车站！',
        sceneVisualEffect: 'HOURGLASS_TURNS',
        consequenceSummary:
          '松果沙漏在轨道中央闪着暖光，波波专心开车，乐乐一边看沙漏一边准备车站迎接。',
        characterResponses: [
          {
            speaker: '小熊波波',
            mood: 'HAPPY',
            line: '好呀，看着沙漏我知道能开满两圈，到点我就交给你！',
          },
          {
            speaker: '小浣熊乐乐',
            mood: 'THOUGHTFUL',
            line: '看得见沙子流下来，我就知道马上轮到我了，不会干着急！',
          },
        ],
        cognitiveTakeaway: '有清楚看得见的轮流规则，等待的人也有事情做、心里有盼头。',
        encouragesRevision: false,
        islandLinkNote: '故事林沙漏徽章点亮了，小岛伙伴夸你会用清楚的规则商量。',
        requiredHotspotIds: ['obj_red_train', 'obj_acorn_hourglass'],
      },
      {
        id: 'act_grab_first',
        label: '谁手快谁先拿走火车头，不管另一边的车站',
        shortTag: '直接抱走自己玩',
        childActionLine: '谁先抢到红色火车头就归谁玩，不用管旁边的车站！',
        sceneVisualEffect: 'GRAB_FIRST',
        consequenceSummary:
          '火车头被抱离了轨道，积木车站孤零零地倒了一块，两只小动物都鼓起了腮帮子。',
        characterResponses: [
          {
            speaker: '小熊波波',
            mood: 'SURPRISED',
            line: '咦，离开轨道和车站，光抱着火车头也没地方开呀……',
          },
          {
            speaker: '小浣熊乐乐',
            mood: 'UPSET',
            line: '你不跟我商量就抱走，我的积木车站都没法玩了，我不开心！',
          },
        ],
        cognitiveTakeaway:
          '不商量直接抢走，不仅朋友难过，连火车也没法在完整轨道上开啦。要不要回来看看车站和沙漏，换个做法？',
        encouragesRevision: true,
        revisionPrompt:
          '看看地上的积木车站、小绿旗和松果沙漏，试着换一种能让两个人一起开心的办法吧！',
        islandLinkNote: '随时可以回到地板场景重新观察，试试合作或轮流的新方法。',
        requiredHotspotIds: ['obj_red_train', 'obj_station_blocks', 'obj_whistle_flag'],
      },
    ],
  },
  'rain-weather': {
    id: 'rain-weather',
    title: '下雨了，对谁好、对谁不好？',
    subtitle: '点点荷叶池塘和草地风筝，看看同一场雨的两张脸',
    sceneSettingPrompt:
      '哗啦啦下雨啦！点点池塘边的小青蛙呱呱和草地上的小兔提莫，看看同一场雨对谁好、对谁不好吧！',
    characters: [
      { id: 'guagua_frog', name: '小青蛙呱呱', roleNote: '在荷叶水洼里开心接雨水唱歌' },
      { id: 'timo_rabbit', name: '小兔提莫', roleNote: '抱着收起的纸风筝站在木屋檐下叹气' },
    ],
    hotspots: [
      {
        id: 'obj_frog_pond',
        label: '荷叶小池塘',
        shortHint: '小青蛙呱呱的水洼',
        xPercent: 24,
        yPercent: 62,
        inspectObservation:
          '雨水滴进荷叶小池塘激起一圈圈清亮水纹，干渴的池塘一下子涨满了凉丝丝的雨水。',
        inspectCharacterLine: '呱呱拍着肚皮欢呼：“呱呱！终于下雨啦，荷叶滑梯湿漉漉的真舒服！”',
        speakerName: '小青蛙呱呱',
        isKeyObservation: true,
      },
      {
        id: 'obj_rabbit_kite',
        label: '收起的纸风筝',
        shortHint: '小兔提莫手里的风筝',
        xPercent: 76,
        yPercent: 58,
        inspectObservation:
          '彩色纸风筝怕被雨水淋破，只好收拢在木廊下，草地也湿漉漉的没法奔跑。',
        inspectCharacterLine: '提莫耷拉着长耳朵：“呜，我准备了一早上的草地放风筝计划泡汤啦……”',
        speakerName: '小兔提莫',
        isKeyObservation: true,
      },
      {
        id: 'obj_thirsty_sprouts',
        label: '喝饱水的小麦苗',
        shortHint: '田埂边绿油油的嫩苗',
        xPercent: 48,
        yPercent: 74,
        inspectObservation: '原本蔫蔫的小麦苗和小野花喝足了雨水，叶片重新挺得直直的。',
        inspectCharacterLine: '果果蹲下来看：“原来雨水不是故意跟谁作对，麦苗和池塘正等着喝水呢！”',
        speakerName: '小松鼠果果',
        isKeyObservation: false,
      },
      {
        id: 'obj_wooden_porch',
        label: '干爽的木屋廊檐',
        shortHint: '能遮雨听蛙鸣的木廊',
        xPercent: 62,
        yPercent: 40,
        inspectObservation: '宽宽的木屋廊檐挡住了雨点，铺上软垫子既淋不到雨，又能看荷塘水花。',
        inspectCharacterLine: '贝贝指着廊檐说：“不能去草地跑，也可以在干爽木廊下听雨吃点心呀！”',
        speakerName: '小海獭贝贝',
        isKeyObservation: false,
      },
    ],
    actions: [
      {
        id: 'act_rain_see_both_sides',
        label: '两边都看看：明白呱呱和麦苗喜欢雨水，也安慰失落的提莫',
        shortTag: '看见雨天两面感受',
        childActionLine:
          '同一场雨让呱呱和麦苗很开心，也让想放风筝的提莫很失落，两边的感受都很真实！',
        sceneVisualEffect: 'RAIN_BOTH_PERSPECTIVES',
        consequenceSummary:
          '池塘边亮起清脆蛙鸣音符，提莫被温柔安慰后慢慢舒展耳朵，发现雨天不是老天爷故意针对自己。',
        characterResponses: [
          {
            speaker: '小青蛙呱呱',
            mood: 'HAPPY',
            line: '呱呱！谢谢你看到池塘和麦苗需要雨水，我给你唱首雨滴歌吧！',
          },
          {
            speaker: '小兔提莫',
            mood: 'THOUGHTFUL',
            line: '原来雨不是故意讨厌我呀！难过一会儿也没关系，等晴天再放风筝就好啦。',
          },
        ],
        cognitiveTakeaway:
          '同一场雨对池塘是好事、对放风筝不太方便。看见同一件事的不同面，心里就不容易钻牛角尖。',
        encouragesRevision: false,
        islandLinkNote: '故事林荷叶池亮起了晶莹雨露，小岛伙伴记住了你会从两边看同一场雨。',
        requiredHotspotIds: ['obj_frog_pond', 'obj_rabbit_kite'],
      },
      {
        id: 'act_rain_porch_picnic',
        label: '先陪提莫收好纸风筝，再约呱呱在木屋廊檐下办听雨小野餐',
        shortTag: '接纳失落换廊下玩法',
        childActionLine:
          '提莫先抱抱风筝难过一下没关系，我们把野餐垫铺在干爽木廊下，一边听呱呱唱歌一边吃草莓饼干吧！',
        sceneVisualEffect: 'RAIN_INDOOR_PICNIC_INVITE',
        consequenceSummary:
          '木屋廊檐下铺开了暖暖的格子垫，纸风筝安稳靠在木柱旁，提莫和池塘边的呱呱隔着雨帘开心招手！',
        characterResponses: [
          {
            speaker: '小兔提莫',
            mood: 'HAPPY',
            line: '风筝收好不会湿，还能在木廊下听雨声吃点心，这样也很暖和耶！',
          },
          {
            speaker: '小青蛙呱呱',
            mood: 'HAPPY',
            line: '我在池塘边给你们伴奏，雨天野餐真热闹！',
          },
        ],
        cognitiveTakeaway:
          '计划赶不上天气变化时，允许自己先失落一会儿，再看看身边有什么新玩法，一样能度过舒服时光。',
        encouragesRevision: false,
        islandLinkNote: '故事林木廊挂起了暖光小风铃，伙伴们喜欢你温柔又灵活的好主意。',
        requiredHotspotIds: ['obj_frog_pond', 'obj_rabbit_kite'],
      },
      {
        id: 'act_rain_blame_sky_only',
        label: '只盯着淋湿的风筝跺脚生气，认定老天爷是故意捣乱',
        shortTag: '只看一边怪天气',
        childActionLine: '讨厌的雨肯定是故意跟提莫作对！谁也不许喜欢下雨天！',
        sceneVisualEffect: 'RAIN_ONLY_BLAME_SKY',
        consequenceSummary:
          '乌云阴影遮住了半边画面，提莫越想越委屈，池塘边的小青蛙呱呱也愣在荷叶上不敢出声。',
        characterResponses: [
          {
            speaker: '小兔提莫',
            mood: 'UPSET',
            line: '一直盯着去不了的草地生气，肚子紧邦邦的更难受了……',
          },
          {
            speaker: '小青蛙呱呱',
            mood: 'SURPRISED',
            line: '咦，可是不下雨的话，小池塘和麦苗都会干渴呀……要不要也看看我们这边？',
          },
        ],
        cognitiveTakeaway:
          '如果只盯着受阻的一面怪天气故意作对，会让自己更难受。去点点荷叶池塘和麦苗，换个角度看看吧！',
        encouragesRevision: true,
        revisionPrompt: '点点左边的荷叶小池塘和木屋廊檐，试试同时照顾两边感受的做法吧！',
        islandLinkNote: '你可以随时回到雨中草地继续观察，换个办法看看提莫和呱呱的变化。',
        requiredHotspotIds: ['obj_frog_pond', 'obj_rabbit_kite'],
      },
    ],
  },
  'rain-play': {
    id: 'rain-play',
    title: '下雨天出不了门，是好事还是坏事？',
    subtitle: '点点窗边雨滴风铃和屋里暖光小帐篷，换个角度安排今天',
    sceneSettingPrompt:
      '下雨天出不了门踢球，点点窗玻璃上的雨滴和屋里的暖光小帐篷，试试今天怎么安排吧！',
    characters: [
      { id: 'beibei_otter', name: '小海獭贝贝', roleNote: '原本想去草地踢球，正趴在木窗台看雨' },
      { id: 'tiantian_raccoon', name: '小浣熊天天', roleNote: '抱来软毛毯和小夜灯准备搭室内帐篷' },
    ],
    hotspots: [
      {
        id: 'obj_window_raindrops',
        label: '窗玻璃雨滴',
        shortHint: '叮咚滑落的小水珠',
        xPercent: 25,
        yPercent: 42,
        inspectObservation:
          '一颗颗晶莹雨滴顺着木窗玻璃滑下来，像比赛跑步一样汇成细细的水线，敲出轻柔的滴答声。',
        inspectCharacterLine: '贝贝贴近窗边听：“嘘——原来安静听雨滴敲窗户，声音像小木琴一样好听！”',
        speakerName: '小海獭贝贝',
        isKeyObservation: true,
      },
      {
        id: 'obj_cozy_indoor_tent',
        label: '暖光毛毯小帐篷',
        shortHint: '地毯上的秘密小窝',
        xPercent: 74,
        yPercent: 60,
        inspectObservation:
          '两张木椅披上亚麻软毛毯，挂上一盏暖黄小串灯，客厅里就多了一座晴天不常搭的秘密小帐篷！',
        inspectCharacterLine: '天天钻进帐篷招手：“外面下雨出不去，屋里却能搭暖烘烘的绘本城堡哟！”',
        speakerName: '小浣熊天天',
        isKeyObservation: true,
      },
      {
        id: 'obj_waiting_soccer_ball',
        label: '玄关的小皮球',
        shortHint: '今天暂休的小足球',
        xPercent: 36,
        yPercent: 76,
        inspectObservation: '小皮球安安静静躺在竹篮里休息，等草地晒干了随时可以再带它出门奔跑。',
        inspectCharacterLine: '贝贝摸摸小皮球：“今天去不了球场确实有点可惜，我们可以先承认这份失落。”',
        speakerName: '小海獭贝贝',
        isKeyObservation: false,
      },
      {
        id: 'obj_rain_chime_storybook',
        label: '窗台风铃与绘本',
        shortHint: '听雨读画册的角落',
        xPercent: 58,
        yPercent: 46,
        inspectObservation: '窗沿挂着贝壳小风铃，微风带进湿润泥土香，翻开立体画册刚好能演手影戏。',
        inspectCharacterLine: '果果笑着说：“雨天关上了一扇出门的门，也打开了一扇屋里慢下来玩的窗呢。”',
        speakerName: '小松鼠果果',
        isKeyObservation: false,
      },
    ],
    actions: [
      {
        id: 'act_rainplay_light_tent',
        label: '允许自己为踢不成球叹口气，再一起点亮毛毯小帐篷读绘本',
        shortTag: '接纳可惜并搭暖光帐篷',
        childActionLine:
          '今天不能去踢球确实有点可惜，不过我们把客厅毛毯小帐篷的暖灯点亮，在里面伴着雨声看绘本吧！',
        sceneVisualEffect: 'RAIN_TENT_LANTERN_COZY',
        consequenceSummary:
          '毛毯小帐篷里的星光串灯暖洋洋亮起，窗外雨声变成温柔背景音，贝贝和天天靠在软垫上看画册笑了起来。',
        characterResponses: [
          {
            speaker: '小海獭贝贝',
            mood: 'HAPPY',
            line: '先叹一口气不憋在心里，再钻进暖灯小帐篷，雨天也变得好温馨呀！',
          },
          {
            speaker: '小浣熊天天',
            mood: 'HAPPY',
            line: '帐篷小灯亮起来啦！晴天忙着在外面跑，只有雨天才能享受这种秘密小窝呢！',
          },
        ],
        cognitiveTakeaway:
          '下雨出不了门既不是绝对坏事也不用强装高兴：先接纳失望，再动手创造室内的温暖玩法。',
        encouragesRevision: false,
        islandLinkNote: '故事林树洞亮起了帐篷暖黄灯，小岛伙伴记住了你把雨天变成温馨小窝的好办法。',
        requiredHotspotIds: ['obj_window_raindrops', 'obj_cozy_indoor_tent'],
      },
      {
        id: 'act_rainplay_listen_window_chime',
        label: '先趴在窗台数雨滴听风铃，让急躁心情慢慢静下来再选室内游戏',
        shortTag: '窗边听雨滴风铃放松',
        childActionLine: '我们先去窗边听听雨滴和风铃叮咚响，等心情松快了再一起玩室内跳格子！',
        sceneVisualEffect: 'RAIN_WINDOW_CHIME_LISTEN',
        consequenceSummary:
          '窗台风铃伴着雨滴轻轻摇晃，房间里浮起柔和音符，原本想往外冲的急躁感慢慢安静下来了。',
        characterResponses: [
          {
            speaker: '小海獭贝贝',
            mood: 'THOUGHTFUL',
            line: '听着叮咚雨声做了三次深呼吸，腿上急吼吼的感觉真的变轻松啦。',
          },
          {
            speaker: '小浣熊天天',
            mood: 'HAPPY',
            line: '等雨声听够了，我们随时可以钻进旁边的毛毯帐篷接着玩！',
          },
        ],
        cognitiveTakeaway: '当计划被打乱心里烦躁时，先用耳朵和眼睛感受当下的声音，身体就会慢慢放松。',
        encouragesRevision: false,
        islandLinkNote: '故事林窗沿响起清脆雨滴风铃，伙伴们喜欢你安静观察再行动的节奏。',
        requiredHotspotIds: ['obj_window_raindrops', 'obj_cozy_indoor_tent'],
      },
      {
        id: 'act_rainplay_sulk_all_ruined',
        label: '推开毛毯闷头生大气，一口咬定“下雨把今天全毁光了”',
        shortTag: '闷头生气觉得全毁了',
        childActionLine: '不能出去踢球就什么都不好玩！今天彻彻底底全毁啦！',
        sceneVisualEffect: 'RAIN_SULK_ALL_RUINED',
        consequenceSummary:
          '帐篷暖灯还暗着，靠枕散在地板上，整个下午都在闷闷不乐中悄悄溜走。',
        characterResponses: [
          {
            speaker: '小海獭贝贝',
            mood: 'UPSET',
            line: '一直说“全毁了”，连屋里本来很好玩的小帐篷都没心思看一眼了……',
          },
          {
            speaker: '小浣熊天天',
            mood: 'THOUGHTFUL',
            line: '不能踢球确实可惜，但我们还有窗边风铃和暖光帐篷呀，要不要点亮试试？',
          },
        ],
        cognitiveTakeaway:
          '把一件小遗憾说成“今天全毁了”，会挡住眼前其他温暖的可能。去点点窗边雨滴和暖光小帐篷试试吧！',
        encouragesRevision: true,
        revisionPrompt: '点点窗玻璃雨滴和暖光毛毯小帐篷，换一种既接纳失望又能舒服玩耍的安排吧！',
        islandLinkNote: '随时可以回到木窗小屋点亮帐篷暖灯，试试不一样的雨天安排。',
        requiredHotspotIds: ['obj_window_raindrops', 'obj_cozy_indoor_tent'],
      },
    ],
  },
  'not-my-fault': {
    id: 'not-my-fault',
    title: '小熊的心事：不是我的错',
    subtitle: '点点果酱吐司和大人的日程本，把大人的决定放回大人圈',
    sceneSettingPrompt:
      '小熊波波在担心是不是自己打翻果酱才让大人变得这么忙、还要调整工作和居住安排。点点桌面和两道圈子，帮波波看清真相吧！',
    characters: [
      { id: 'bobo_bear', name: '小熊波波', roleNote: '抱着软抱枕，悄悄担心打翻果酱惹了祸' },
      { id: 'qiqi_deer', name: '小梅花鹿奇奇', roleNote: '温柔陪波波分清小孩日常圈与大人决定圈' },
    ],
    hotspots: [
      {
        id: 'obj_jam_toast_child_circle',
        label: '果酱吐司与小孩圈',
        shortHint: '日常擦干净就好的小事',
        xPercent: 26,
        yPercent: 62,
        inspectObservation:
          '早餐木盘边有一点草莓果酱印子，用湿抹布擦一擦就干净了——这只是小朋友日常吃饭时很普通的小插曲。',
        inspectCharacterLine:
          '波波低头小声说：“上周我不小心碰翻了果酱瓶……我一直在想是不是因为我不够乖。”',
        speakerName: '小熊波波',
        isKeyObservation: true,
      },
      {
        id: 'obj_adult_housing_circle',
        label: '大人的工作与住处决定圈',
        shortHint: '由大人自己负责的安排',
        xPercent: 74,
        yPercent: 48,
        inspectObservation:
          '大人最近的工作变动和居住安排写在大人自己的笔记本里，那是爸爸妈妈作为成年人经过商量做的决定，属于大人圈。',
        inspectCharacterLine:
          '奇奇温和而坚定地说：“大人怎么安排工作与住处，100%是大人的事情，跟果酱和小熊乖不乖一点关系都没有！”',
        speakerName: '小梅花鹿奇奇',
        isKeyObservation: true,
      },
      {
        id: 'obj_bobo_worry_bubble',
        label: '脑海里的猜测泡泡',
        shortHint: '“都怪我”只是猜测不是事实',
        xPercent: 46,
        yPercent: 34,
        inspectObservation:
          '灰蒙蒙的“是不是都怪我”泡泡漂在半空，它只是波波难过时脑海里冒出来的猜测，并不是真实发生的原因。',
        inspectCharacterLine: '果果轻轻点破灰泡泡：“难过时脑子容易乱猜，把猜测和真实事实分开就不压心口啦。”',
        speakerName: '小松鼠果果',
        isKeyObservation: false,
      },
      {
        id: 'obj_warm_plush_hug',
        label: '安心软抱枕与画纸',
        shortHint: '可以抱抱或画给大人看',
        xPercent: 56,
        yPercent: 78,
        inspectObservation:
          '柔软的绒布抱枕和彩色画纸放在垫子上，不想马上开口说话时，也可以先抱着休息或画下来。',
        inspectCharacterLine: '贝贝柔声说：“你可以直接去问信任的大人，也可以先抱抱玩偶按自己的节奏来。”',
        speakerName: '小海獭贝贝',
        isKeyObservation: false,
      },
    ],
    actions: [
      {
        id: 'act_fault_separate_circles',
        label: '分清两道圈子：擦干果酱放回小孩日常圈，把大人的工作和住处决定放回大人圈',
        shortTag: '归位大人圈·卸下自责',
        childActionLine:
          '洒果酱擦干净就好，大人的工作和居住决定100%是大人的事，100%不是小熊波波的错！',
        sceneVisualEffect: 'FAULT_SEPARATE_CIRCLES',
        consequenceSummary:
          '灰蒙蒙的自责猜测泡泡轻轻散开，两道清晰柔和的光圈各归各位，波波紧皱的眉头终于松开了！',
        characterResponses: [
          {
            speaker: '小熊波波',
            mood: 'HAPPY',
            line: '呼……把不该我背的大石头放回大人圈里，胸口一下子轻松好多！',
          },
          {
            speaker: '小梅花鹿奇奇',
            mood: 'HAPPY',
            line: '记住啦：你的任务是安心长大和玩耍，大人的决定永远由大人自己负责，100%不是你的错。',
          },
        ],
        cognitiveTakeaway:
          '小朋友不小心洒果酱和大人工作或居住安排调整之间没有任何因果关系。大人的事情由大人负责，100%不是孩子的错。',
        encouragesRevision: false,
        islandLinkNote: '故事林亮起了温暖守护星光，小熊波波记住了“大人的事在大人圈，100%不是我的错”。',
        requiredHotspotIds: ['obj_jam_toast_child_circle', 'obj_adult_housing_circle'],
      },
      {
        id: 'act_fault_ask_trusted_adult',
        label: '带着安心抱枕或小画纸，去向身边信任的大人说出心里的担心',
        shortTag: '找信任大人说出疑问',
        childActionLine:
          '波波不用一个人闷在被窝里猜，可以把担心告诉身边的爸爸或妈妈，或者画张小画递给大人看。',
        sceneVisualEffect: 'FAULT_ASK_TRUSTED_ADULT',
        consequenceSummary:
          '波波抱着软抱枕把心事画在纸上递给大人，听到大人温柔清楚地确认：“这件事100%不是你的错，我们依然爱你。”',
        characterResponses: [
          {
            speaker: '小熊波波',
            mood: 'HAPPY',
            line: '把心里的疑问问出来，听到大人亲口告诉我不是我的错，心里暖暖的！',
          },
          {
            speaker: '小海獭贝贝',
            mood: 'THOUGHTFUL',
            line: '不管想开口问还是想画画、想安静抱抱玩偶，你的节奏都被尊重。',
          },
        ],
        cognitiveTakeaway:
          '心里有沉甸甸的猜测时，不用自己偷偷扛着，可以随时按舒服的方式告诉身边信任的大人。',
        encouragesRevision: false,
        islandLinkNote: '故事林信箱飘出了温暖羽毛，小岛伙伴陪你一起卸下不属于小孩的包袱。',
        requiredHotspotIds: ['obj_jam_toast_child_circle', 'obj_adult_housing_circle'],
      },
      {
        id: 'act_fault_carry_self_blame',
        label: '把大人的调整和烦心事揽进小孩圈，继续悄悄怪自己打翻了果酱',
        shortTag: '把大人决定揽到自己身上',
        childActionLine: '肯定是因为我那次打翻果酱不听话，大人才这样调整安排的……',
        sceneVisualEffect: 'FAULT_SELF_BLAME_HEAVY',
        consequenceSummary:
          '灰蒙蒙的猜测泡泡压在波波肩膀上，把本该属于大人圈的大事错塞进了小小的日常圈里，波波难过地低下了头。',
        characterResponses: [
          {
            speaker: '小熊波波',
            mood: 'UPSET',
            line: '背着这么重的大石头，我连画画和吃点心都不敢开心了……',
          },
          {
            speaker: '小梅花鹿奇奇',
            mood: 'THOUGHTFUL',
            line: '快停下！洒果酱只是擦擦桌子的日常小事，大人的工作和居住决定100%属于大人圈，去点点两道圈子重新看看吧！',
          },
        ],
        cognitiveTakeaway:
          '“都怪我”只是难过时脑海里的错误猜测，绝不是事实！大人的决定100%不是小孩的错，快把重担放回大人圈吧。',
        encouragesRevision: true,
        revisionPrompt: '点点果酱吐司与大人的工作和住处决定圈，试着把大人的事放回大人圈，帮波波卸下重担吧！',
        islandLinkNote: '随时可以在场景里把大人决定放回大人圈，记住这件事100%不是你的错。',
        requiredHotspotIds: ['obj_jam_toast_child_circle', 'obj_adult_housing_circle'],
      },
    ],
  },
  'two-homes-rules': {
    id: 'two-homes-rules',
    title: '不同屋檐下的规则不一样',
    subtitle: '拨动双屋檐作息小拨盘，不同生活习惯不需要小孩判对错',
    sceneSettingPrompt:
      '自己家和外婆家的作息习惯不一样。拨动屋顶作息盘点点看，不用评判谁对谁错，看看怎么记下来更安心！',
    characters: [
      { id: 'timo_rabbit', name: '小兔米米', roleNote: '平时在自己家、周末常去外婆家小住，想轻松记住各自作息' },
      { id: 'tiantian_raccoon', name: '小浣熊天天', roleNote: '帮米米转动双屋檐作息提醒小拨盘' },
    ],
    hotspots: [
      {
        id: 'obj_house_a_tidy_story',
        label: '绿屋顶：收玩具读绘本',
        shortHint: '8点半收进木箱听故事',
        xPercent: 24,
        yPercent: 54,
        inspectObservation:
          '绿屋顶小屋里，睡前会把玩具收进藤编箱让地板清爽，8点半靠在床头读一本图画书。',
        inspectCharacterLine: '米米点点头：“在这边收好玩具再听故事，第二天早上找东西很清楚！”',
        speakerName: '小兔米米',
        isKeyObservation: true,
      },
      {
        id: 'obj_house_b_blocks_milk',
        label: '暖橙屋顶：留积木喝温奶',
        shortHint: '保留作品9点喝牛奶睡',
        xPercent: 76,
        yPercent: 54,
        inspectObservation:
          '暖橙屋顶小屋里，没拼完的积木城堡可以留在角落明天接着搭，9点喝一杯温牛奶安稳入睡。',
        inspectCharacterLine: '米米弯起眼睛：“在这边积木作品能留到明天继续拼，喝完温奶睡得香香的！”',
        speakerName: '小兔米米',
        isKeyObservation: true,
      },
      {
        id: 'obj_pocket_routine_dial',
        label: '双屋檐作息小拨盘',
        shortHint: '换环境时拨一拨就不慌',
        xPercent: 50,
        yPercent: 32,
        inspectObservation:
          '圆木小拨盘左边画着绘本与收纳箱，右边画着积木塔与温奶杯，拨到哪边就能一眼看清今天的日常节奏。',
        inspectCharacterLine: '天天笑着说：“就像图书馆和操场有不同习惯，看一眼小拨盘就不用死记硬背啦！”',
        speakerName: '小浣熊天天',
        isKeyObservation: false,
      },
      {
        id: 'obj_shared_safety_fence',
        label: '两边一样的安全护栏',
        shortHint: '身体安全与爱护完全一致',
        xPercent: 50,
        yPercent: 78,
        inspectObservation:
          '连接两座小屋的木护栏结结实实：刷牙洗脸、保护身体安全、不许打人害人的底线，在两边一模一样！',
        inspectCharacterLine: '果果提醒道：“日常作息可以不同，但保护你安全长大的底线在哪里都一样稳固。”',
        speakerName: '小松鼠果果',
        isKeyObservation: false,
      },
    ],
    actions: [
      {
        id: 'act_rules_use_routine_dial',
        label: '拨动双屋檐作息小拨盘记住当前住处的习惯，不去评判哪边对哪边错',
        shortTag: '用作息拨盘安心切换',
        childActionLine:
          '两边的日常习惯都是照顾我的不同方式，不用我来判对错，拨一下作息小卡片就知道今天怎么做啦！',
        sceneVisualEffect: 'RULES_ROUTINE_DIAL_CARD',
        consequenceSummary:
          '双屋檐小拨盘稳稳亮起柔和暖光，两座小木屋都升起温暖炊烟，米米再也不会刚换环境就手忙脚乱了。',
        characterResponses: [
          {
            speaker: '小兔米米',
            mood: 'HAPPY',
            line: '原来两边都没错，只是生活节奏不一样！看一眼小拨盘，我马上就安心啦。',
          },
          {
            speaker: '小浣熊天天',
            mood: 'HAPPY',
            line: '不用夹在中间当小裁判，按当前小屋的提示卡舒舒服服过每一天就好！',
          },
        ],
        cognitiveTakeaway:
          '不同住处可以有不同的日常整理和作息习惯；只要安全底线一致，孩子不需要替大人评判谁对谁错。',
        encouragesRevision: false,
        islandLinkNote: '故事林双屋檐风向标温柔亮起，小岛伙伴记住了你从容适应不同习惯的好方法。',
        requiredHotspotIds: ['obj_house_a_tidy_story', 'obj_house_b_blocks_milk'],
      },
      {
        id: 'act_rules_keep_bedtime_plush',
        label: '温和地和身边大人商量：不管在哪座小屋，睡前都抱一抱自己的小玩偶',
        shortTag: '保留睡前安心小仪式',
        childActionLine:
          '我可以跟着每个家的作息走，同时温和告诉大人：睡前抱一下我的小兔玩偶会让我更安心！',
        sceneVisualEffect: 'RULES_COZY_SHARED_BEDTIME',
        consequenceSummary:
          '两座小木屋的床头都亮起了熟悉的小夜灯，米米抱着心爱的小玩偶，在哪边都能踏实进入梦乡。',
        characterResponses: [
          {
            speaker: '小兔米米',
            mood: 'HAPPY',
            line: '既尊重两边的习惯，又说出了我的小小睡前愿望，心里稳稳当当的！',
          },
          {
            speaker: '小松鼠果果',
            mood: 'THOUGHTFUL',
            line: '有一件熟悉温暖的睡前小动作陪着你，换环境时身体也会很放松呢。',
          },
        ],
        cognitiveTakeaway: '适应不同环境习惯的同时，也可以温和向大人表达能让自己更安心的小愿望。',
        encouragesRevision: false,
        islandLinkNote: '故事林亮起双屋暖心小夜灯，伙伴们夸你会温和表达自己的安心需要。',
        requiredHotspotIds: ['obj_house_a_tidy_story', 'obj_house_b_blocks_milk'],
      },
      {
        id: 'act_rules_judge_one_wrong',
        label: '非要争出哪一边的生活规矩唯一正确、宣布另一边全错了',
        shortTag: '硬判一边对一边错',
        childActionLine: '8点半和9点肯定只能有一个是对的，另一边的大人一定定错了！',
        sceneVisualEffect: 'RULES_JUDGE_ONE_WRONG',
        consequenceSummary:
          '作息小拨盘卡在中间左右摇晃，米米夹在两座小屋中间皱起眉头，不知道该往哪边站。',
        characterResponses: [
          {
            speaker: '小兔米米',
            mood: 'UPSET',
            line: '一想到要由我来挑谁对谁错，我的小脑袋就乱糟糟的好有压力呀……',
          },
          {
            speaker: '小浣熊天天',
            mood: 'THOUGHTFUL',
            line: '早睡听故事和留积木喝温奶都是爱护你的方式呀，快看看两座小屋，换个不评判对错的办法吧！',
          },
        ],
        cognitiveTakeaway:
          '日常习惯不是数学题，没有唯一标准答案。放下“谁对谁错”的裁判哨，看看两座小屋各自温暖的地方吧！',
        encouragesRevision: true,
        revisionPrompt: '点点绿屋顶和暖橙屋顶两座小屋，试试用作息小拨盘或安心睡前仪式来帮忙吧！',
        islandLinkNote: '随时可以拨动双屋檐作息盘重新观察，体验不用当小裁判的轻松感。',
        requiredHotspotIds: ['obj_house_a_tidy_story', 'obj_house_b_blocks_milk'],
      },
    ],
  },
};

export interface StoryGroveTransferHotspot {
  id: string;
  /** Sprint 4 FIX-05: 未探索前显示的中性名称（严禁提前剧透谜底，如“松果”） */
  label: string;
  /** Sprint 4 FIX-05: 真实观察或手电筒照亮后才揭示的详情名称 */
  revealedLabel: string;
  shortHint: string;
  revealedHint: string;
  beamTarget: FlashlightBeamTarget;
  relatedGoalId: CampTransferGoalId;
  xPercent: number;
  yPercent: number;
  observationDetail: string;
  speakerName: string;
  speakerLine: string;
}

export interface StoryGroveTransferAction {
  id: string;
  /** Sprint 4 FIX-05: 表达孩子想做的行动本身，不提前剧透谜底答案 */
  label: string;
  shortTag: string;
  targetGoalId: CampTransferGoalId | null;
  requiredHotspotIds: string[];
  childSpokenOrAction: string;
  visualOutcomeState:
    | 'PANIC_CONFLICT'
    | 'SHADOW_REVEALED'
    | 'BOUNDARY_CALMED'
    | 'FLASHLIGHT_SHARED';
  consequenceNarrative: string;
  characterReactions: {
    speaker: string;
    mood: 'HAPPY' | 'CALM' | 'SCARED' | 'UPSET';
    line: string;
  }[];
  resolvesProblem: boolean;
  revisionHint: string;
  islandFeedbackText: string;
}

export interface StoryGroveTransferChallenge {
  id: string;
  title: string;
  subtitle: string;
  openingNarrative: string;
  goals: {
    id: CampTransferGoalId;
    title: string;
    shortPrompt: string;
    requiredHotspotIds: string[];
    resolvingActionId: string;
  }[];
  hotspots: StoryGroveTransferHotspot[];
  actions: StoryGroveTransferAction[];
}

export const STORY_GROVE_CAMP_TRANSFER_CHALLENGE: StoryGroveTransferChallenge = {
  id: 'leaf-camp-transfer',
  title: '树屋露营夜',
  subtitle: '转动手电筒光束照一照，再自己选办法处理今晚的三件小事',
  openingNarrative:
    '夜晚的树屋帐篷外晃动着一个神秘黑影！身旁的小刺猬紧张地追问你的隐私秘密，而地上只有一件照明工具，大家都想拿。先转动光束照一照吧！',
  goals: [
    {
      id: 'SHADOW_INVESTIGATION',
      title: '核实窗外黑影',
      shortPrompt: '照亮并观察窗外的影子与帐篷旁边的东西，弄清黑影来源',
      requiredHotspotIds: ['camp_obj_window_shadow', 'camp_obj_pinecone_branch'],
      resolvingActionId: 'camp_act_shine_light_check_branch',
    },
    {
      id: 'PERSONAL_BOUNDARY',
      title: '表达个人边界',
      shortPrompt: '观察身旁紧张追问的同伴，温和清楚地说出自己的意愿',
      requiredHotspotIds: ['camp_obj_whispering_peer'],
      resolvingActionId: 'camp_act_state_comfort_boundary',
    },
    {
      id: 'SHARED_RESOURCE',
      title: '安排共享照明',
      shortPrompt: '观察地上的照明工具，和伙伴商量分工一起用光亮',
      requiredHotspotIds: ['camp_obj_single_flashlight'],
      resolvingActionId: 'camp_act_share_flashlight_roles',
    },
  ],
  hotspots: [
    {
      id: 'camp_obj_window_shadow',
      label: '窗外的影子',
      revealedLabel: '随风摇晃的窗帘黑影',
      shortHint: '窗帘布上忽大忽小的影子',
      revealedHint: '只在刮风时晃动的尖角影子',
      beamTarget: 'SHADOW_CURTAIN',
      relatedGoalId: 'SHADOW_INVESTIGATION',
      xPercent: 26,
      yPercent: 38,
      observationDetail:
        '光束照在窗帘上：黑影随着夜风一晃一晃，每次风停下来，那个“尖角”也跟着停在原地不动。',
      speakerName: '小松鼠果果',
      speakerLine: '咦？那个黑影好像只在刮风的时候才动，会是外面的什么东西被风吹动呢？',
    },
    {
      id: 'camp_obj_pinecone_branch',
      label: '帐篷旁边的东西',
      revealedLabel: '风中摇晃的松果树枝',
      shortHint: '窗缝外黑乎乎的轮廓',
      revealedHint: '挂着两颗大松果的翘起树枝',
      beamTarget: 'OUTSIDE_BRANCH',
      relatedGoalId: 'SHADOW_INVESTIGATION',
      xPercent: 52,
      yPercent: 28,
      observationDetail:
        '光束穿过窗缝照出去：原来窗外有一根翘起的树枝，上面挂着两颗大松果，被风一吹就像长了尖角！',
      speakerName: '小松鼠果果',
      speakerLine: '照清楚啦！原来那根挂着松果的树枝，就是刚才窗帘上影子的真身呀！',
    },
    {
      id: 'camp_obj_single_flashlight',
      label: '地上的照明工具',
      revealedLabel: '唯一的小手电筒与柔光灯罩',
      shortHint: '木垫子中间仅有的发亮工具',
      revealedHint: '可套上灯罩散开光线的手电筒',
      beamTarget: 'LANTERN_DIFFUSER',
      relatedGoalId: 'SHARED_RESOURCE',
      xPercent: 50,
      yPercent: 72,
      observationDetail:
        '营地里只有这一把暖光手电筒，旁边还放着一只半透明的柔光小灯罩，套上它就能把光散开照亮整座帐篷。',
      speakerName: '小海獭贝贝',
      speakerLine: '手电筒只有一把，要是大家都抢，光束乱晃反而什么都照不清啦。',
    },
    {
      id: 'camp_obj_whispering_peer',
      label: '身旁紧张的同伴',
      revealedLabel: '紧抓袖子追问的小刺猬点点',
      shortHint: '紧挨着你说话的伙伴',
      revealedHint: '因为自己害怕而不停追问的同伴',
      beamTarget: 'TENT_INSIDE',
      relatedGoalId: 'PERSONAL_BOUNDARY',
      xPercent: 78,
      yPercent: 60,
      observationDetail:
        '柔和的余光照向帐篷内：小刺猬点点其实自己也有点发抖，所以才一直拉着你的袖子追问你害不害怕。',
      speakerName: '小刺猬点点',
      speakerLine: '你快说嘛，你是不是也很怕黑？你在家里晚上是不是也不敢一个人睡？',
    },
  ],
  actions: [
    {
      id: 'camp_act_guess_monster_scream',
      label: '直接大喊“有怪兽”并一把抢过照明工具蒙进被子里',
      shortTag: '抢走灯光躲起来',
      targetGoalId: null,
      requiredHotspotIds: [],
      childSpokenOrAction: '啊！外面肯定是大怪兽！照明工具归我一个人拿，你们别碰！',
      visualOutcomeState: 'PANIC_CONFLICT',
      consequenceNarrative:
        '手电筒被蒙进被窝，帐篷里一下子黑乎乎的，小刺猬吓得缩成一团，大家还是不知道窗外是什么。',
      characterReactions: [
        {
          speaker: '小刺猬点点',
          mood: 'SCARED',
          line: '呜呜，你把灯抢走了，帐篷里好黑，我更害怕了！',
        },
        {
          speaker: '小松鼠果果',
          mood: 'UPSET',
          line: '还没看清窗外是什么就自己把灯藏起来，大家都没法安心啦。',
        },
      ],
      resolvesProblem: false,
      revisionHint: '帐篷里还是黑乎乎的，试试转动手电筒照向窗外或照明工具，换个办法试试吧！',
      islandFeedbackText: '在树屋露营夜里，你尝试了不同办法并准备重新观察调整。',
    },
    {
      id: 'camp_act_shine_light_check_branch',
      label: '把光束照向窗外晃动的地方，看清影子是怎么来的',
      shortTag: '照亮窗外核实黑影',
      targetGoalId: 'SHADOW_INVESTIGATION',
      requiredHotspotIds: ['camp_obj_window_shadow', 'camp_obj_pinecone_branch'],
      childSpokenOrAction:
        '我们先别自己吓自己，把手电筒光束对准窗外晃动的地方，一起看清楚影子到底是什么！',
      visualOutcomeState: 'SHADOW_REVEALED',
      consequenceNarrative:
        '暖黄色的光束照亮窗外：原来“尖角怪影”只是夜风吹动了两颗大松果！窗外黑影之谜解开了。',
      characterReactions: [
        {
          speaker: '小刺猬点点',
          mood: 'HAPPY',
          line: '哇！照亮之后看清楚了，原来是两颗大松果在跳舞，根本不是怪兽呀！',
        },
        {
          speaker: '小松鼠果果',
          mood: 'CALM',
          line: '先照亮看清楚再下结论，一下子就不害怕啦！',
        },
      ],
      resolvesProblem: true,
      revisionHint: '窗外黑影已经看清啦！你还可以继续处理同伴追问或照明工具的分工。',
      islandFeedbackText: '树屋露营灯亮起了暖光，你用真实观察解开了窗外黑影之谜！',
    },
    {
      id: 'camp_act_state_comfort_boundary',
      label: '温和地告诉同伴：“这是我的小秘密，我现在先不聊这个”',
      shortTag: '温和表达个人边界',
      targetGoalId: 'PERSONAL_BOUNDARY',
      requiredHotspotIds: ['camp_obj_whispering_peer'],
      childSpokenOrAction:
        '点点，晚上的小习惯是我自己的事，我现在不想聊这个，我们一起坐好看看窗外吧！',
      visualOutcomeState: 'BOUNDARY_CALMED',
      consequenceNarrative:
        '小刺猬听懂了你的温和边界，不再紧抓着你的袖子追问，而是安静地坐到垫子上。',
      characterReactions: [
        {
          speaker: '小刺猬点点',
          mood: 'CALM',
          line: '好吧，我不追问你的秘密了，那我挨着你一起坐好。',
        },
        {
          speaker: '小松鼠果果',
          mood: 'HAPPY',
          line: '既清楚说出了自己不想聊的事，又照顾了同伴的情绪，真棒！',
        },
      ],
      resolvesProblem: true,
      revisionHint: '同伴已经安定下来啦！你还可以继续核实窗外黑影或安排照明分工。',
      islandFeedbackText: '树屋露营夜里，你温和又清楚地表达了自己的边界，伙伴们都很安心。',
    },
    {
      id: 'camp_act_share_flashlight_roles',
      label: '和伙伴商量分工：一人掀开窗帘角、一人握稳照明工具一起看',
      shortTag: '商量分工共享照明',
      targetGoalId: 'SHARED_RESOURCE',
      requiredHotspotIds: ['camp_obj_single_flashlight'],
      childSpokenOrAction:
        '照明工具只有一件，我们分工吧：果果掀开窗帘一角，我和点点把光散开照亮帐篷，这样每个人都能看清！',
      visualOutcomeState: 'FLASHLIGHT_SHARED',
      consequenceNarrative:
        '手电筒套上柔光灯罩变成温暖的小夜灯，果果掀开窗帘角，三个人不用争抢也能同时看清周围！',
      characterReactions: [
        {
          speaker: '小海獭贝贝',
          mood: 'HAPPY',
          line: '分工合作加上柔光灯罩，大家不用抢手电筒也能一起看清楚啦！',
        },
        {
          speaker: '小刺猬点点',
          mood: 'HAPPY',
          line: '每个人都有事情做，帐篷里亮堂堂的，一点儿也不怕了！',
        },
      ],
      resolvesProblem: true,
      revisionHint: '照明分工已经安排好啦！你还可以继续探索其他目标或随时换个办法试试。',
      islandFeedbackText: '树屋露营夜的小夜灯常亮啦，你和伙伴分工共享照明，大家都很开心！',
    },
  ],
};

/**
 * Sprint 4 FIX-02:
 * 检查互动故事叶（《杯子大小》《小火车》）是否真正达成了与所选行动关联的证据条件。
 * 允许先行动后观察，也允许先观察后行动；但只有获得与该行动关联的必要观察/操作证据时才返回 true。
 */
export function evaluateInteractiveLeafGoalCompletion(
  leafId: InteractiveStoryLeafId,
  chosenActionId: string | null,
  inspectedHotspotIds: string[],
  comparedCupPositions: ('NEXT_TO_BLOCK' | 'NEXT_TO_BUCKET')[] = []
): {
  isGoalCompleted: boolean;
  missingHotspotIds: string[];
} {
  const leaf = INTERACTIVE_STORY_LEAVES[leafId];
  if (!leaf || !chosenActionId) {
    return { isGoalCompleted: false, missingHotspotIds: [] };
  }
  const action = leaf.actions.find((a) => a.id === chosenActionId);
  if (!action || action.encouragesRevision) {
    return {
      isGoalCompleted: false,
      missingHotspotIds: action?.requiredHotspotIds ?? [],
    };
  }

  const effectiveInspected = new Set<string>(inspectedHotspotIds);
  if (leafId === 'cup-size') {
    if (comparedCupPositions.includes('NEXT_TO_BLOCK')) {
      effectiveInspected.add('obj_wooden_block');
    }
    if (comparedCupPositions.includes('NEXT_TO_BUCKET')) {
      effectiveInspected.add('obj_elephant_bucket');
    }
  }

  const missingHotspotIds = action.requiredHotspotIds.filter(
    (reqId) => !effectiveInspected.has(reqId)
  );

  return {
    isGoalCompleted: missingHotspotIds.length === 0,
    missingHotspotIds,
  };
}

/**
 * Sprint 4.1 FIX-01:
 * 统一互动故事叶的“行动执行 -> 观察证据校验 -> 有效场景状态与结果反馈”。
 * 当行动所需的关键观察证据尚未具备时，绝不提前呈现最终真相、完成画面或最终伙伴记忆。
 */
export function resolveInteractiveLeafActionEffectiveOutcome(
  leafId: InteractiveStoryLeafId,
  chosenActionId: string | null,
  inspectedHotspotIds: string[],
  comparedCupPositions: ('NEXT_TO_BLOCK' | 'NEXT_TO_BUCKET')[] = []
): {
  hasAllRequiredEvidence: boolean;
  isGoalCompleted: boolean;
  missingHotspotIds: string[];
  missingNeutralLabels: string[];
  effectiveSceneVisualEffect: 'OBSERVING' | StorySceneActionChoice['sceneVisualEffect'];
  effectiveConsequenceSummary: string;
  effectiveCharacterResponses: {
    speaker: string;
    mood: 'HAPPY' | 'THOUGHTFUL' | 'SURPRISED' | 'UPSET';
    line: string;
  }[];
  effectiveCompanionSummary: string;
  effectiveCompanionReaction: string;
} {
  const leaf = INTERACTIVE_STORY_LEAVES[leafId];
  const action = chosenActionId ? leaf?.actions.find((a) => a.id === chosenActionId) : undefined;
  if (!leaf || !action) {
    return {
      hasAllRequiredEvidence: false,
      isGoalCompleted: false,
      missingHotspotIds: [],
      missingNeutralLabels: [],
      effectiveSceneVisualEffect: 'OBSERVING',
      effectiveConsequenceSummary: '',
      effectiveCharacterResponses: [],
      effectiveCompanionSummary: '',
      effectiveCompanionReaction: '',
    };
  }

  const { isGoalCompleted, missingHotspotIds } = evaluateInteractiveLeafGoalCompletion(
    leafId,
    chosenActionId,
    inspectedHotspotIds,
    comparedCupPositions
  );

  const missingNeutralLabels = missingHotspotIds.map(
    (id) => leaf.hotspots.find((h) => h.id === id)?.label || id
  );

  if (!action.encouragesRevision && missingHotspotIds.length > 0) {
    const joinedLabels = missingNeutralLabels.join('、');
    return {
      hasAllRequiredEvidence: false,
      isGoalCompleted: false,
      missingHotspotIds,
      missingNeutralLabels,
      effectiveSceneVisualEffect: 'OBSERVING',
      effectiveConsequenceSummary:
        leafId === 'cup-size'
          ? `你想「${action.shortTag}」，不过还没有把蓝水杯移到「${joinedLabels}」旁边亲自比过呢！先在画面里拖动或移动蓝水杯去比一比吧。`
          : `你想「${action.shortTag}」，不过还没有观察了解「${joinedLabels}」的情况呢！先点一点上方场景里的物件看看吧。`,
      effectiveCharacterResponses:
        leafId === 'cup-size'
          ? [
              {
                speaker: '小松鼠跳跳',
                mood: 'THOUGHTFUL',
                line: `先把蓝水杯移到「${joinedLabels}」旁边亲眼看一看，我们才知道两边比起来怎么样呀！`,
              },
            ]
          : leafId === 'toy-share'
            ? [
                {
                  speaker: '小兔朵朵',
                  mood: 'THOUGHTFUL',
                  line: `先看看「${joinedLabels}」，弄清楚大家各自想玩什么，我们再一起分工吧！`,
                },
              ]
            : [
                {
                  speaker: '小松鼠果果',
                  mood: 'THOUGHTFUL',
                  line: `先点一点上方场景里的「${joinedLabels}」仔细看一看，发现线索后再来试试这个办法吧！`,
                },
              ],
      effectiveCompanionSummary: `准备尝试「${action.shortTag}」（尚未完成「${joinedLabels}」观察比对）`,
      effectiveCompanionReaction: `还没有亲自观察「${joinedLabels}」，先动手在场景里看一看吧！`,
    };
  }

  return {
    hasAllRequiredEvidence: true,
    isGoalCompleted,
    missingHotspotIds: [],
    missingNeutralLabels: [],
    effectiveSceneVisualEffect: action.sceneVisualEffect,
    effectiveConsequenceSummary: action.consequenceSummary,
    effectiveCharacterResponses: action.characterResponses,
    effectiveCompanionSummary: action.shortTag,
    effectiveCompanionReaction: action.consequenceSummary,
  };
}

/**
 * Sprint 4 FIX-01 & Sprint 4.1 FIX-02:
 * 计算树屋露营夜复合情境的三个可观察子目标完成情况。
 * 每个子目标必须同时具备：
 * 1) 对该问题对应关键热点的真实观察（或手电筒照射）；
 * 2) 执行了解决该问题的对应行动。
 * 局部完成只记录对应子目标，绝不自动冒充全部三项目标完成。
 * 此外（Sprint 4.1 FIX-02）：若当前选择的行动是冲突/未解决行动（如抢走手电筒躲起来），
 * 当前场景处于冲突未解决状态（isCurrentActionConflict = true），当前尝试的 isAllGoalsCompleted 必须为 false，
 * 严禁一边展示争抢冲突一边宣告当前所有问题已经解决。
 */
export function evaluateCampTransferGoals(
  inspectedHotspotIds: string[],
  illuminatedBeamTargets: FlashlightBeamTarget[],
  executedActionIds: string[],
  currentActionId?: string | null
): {
  completedGoals: CampTransferGoalId[];
  isAllGoalsCompleted: boolean;
  isCurrentActionConflict: boolean;
} {
  const effectiveHotspots = new Set<string>(inspectedHotspotIds);
  for (const hotspot of STORY_GROVE_CAMP_TRANSFER_CHALLENGE.hotspots) {
    if (illuminatedBeamTargets.includes(hotspot.beamTarget)) {
      effectiveHotspots.add(hotspot.id);
    }
  }

  const currentAction = currentActionId
    ? STORY_GROVE_CAMP_TRANSFER_CHALLENGE.actions.find((a) => a.id === currentActionId)
    : undefined;
  const isCurrentActionConflict = Boolean(currentAction && !currentAction.resolvesProblem);

  const actionSet = new Set<string>(executedActionIds);
  const completedGoals: CampTransferGoalId[] = [];

  for (const goal of STORY_GROVE_CAMP_TRANSFER_CHALLENGE.goals) {
    const hasAllRequiredEvidence = goal.requiredHotspotIds.every((reqId) =>
      effectiveHotspots.has(reqId)
    );
    const hasExecutedGoalAction = actionSet.has(goal.resolvingActionId);
    if (hasAllRequiredEvidence && hasExecutedGoalAction) {
      completedGoals.push(goal.id);
    }
  }

  const isAllGoalsCompleted =
    !isCurrentActionConflict &&
    completedGoals.length === STORY_GROVE_CAMP_TRANSFER_CHALLENGE.goals.length &&
    STORY_GROVE_CAMP_TRANSFER_CHALLENGE.goals.every((g) => completedGoals.includes(g.id));

  return {
    completedGoals,
    isAllGoalsCompleted,
    isCurrentActionConflict,
  };
}

/**
 * Sprint 4.1 FIX-01:
 * 统一《树屋露营夜》复合情境的“行动执行 -> 真实观察证据校验 -> 有效场景状态/台词/伙伴记忆”。
 * 若某个正向行动所依赖的关键观察证据尚未通过手电筒照射或点击检查获得：
 * - 有效画面状态保持 'PENDING_OBSERVATION'，不提前渲染真相画面（如松果树枝或柔光夜灯）；
 * - 结果文字与角色反应提示孩子先用手电筒照亮对应未知区域，不提前剧透真相；
 * - 伙伴记忆同步记录“尚待照亮核实”，杜绝“已观察完成”与“尚无观察证据”的矛盾。
 */
export function resolveCampActionEffectiveOutcome(
  actionId: string | null,
  inspectedHotspotIds: string[],
  illuminatedBeamTargets: FlashlightBeamTarget[]
): {
  hasAllRequiredEvidence: boolean;
  hasRequiredActionEvidence: boolean;
  isActionGoalCompleted: boolean;
  missingHotspotIds: string[];
  missingNeutralLabels: string[];
  effectiveVisualOutcomeState:
    | 'INITIAL_DARK'
    | 'PENDING_OBSERVATION'
    | 'PANIC_CONFLICT'
    | 'SHADOW_REVEALED'
    | 'BOUNDARY_CALMED'
    | 'FLASHLIGHT_SHARED';
  effectiveConsequenceNarrative: string;
  effectiveCharacterReactions: {
    speaker: string;
    mood: 'HAPPY' | 'CALM' | 'SCARED' | 'UPSET';
    line: string;
  }[];
  effectiveRevisionHint: string;
  effectiveIslandFeedbackText: string;
  effectiveChoiceSummary: string;
} {
  const action = actionId
    ? STORY_GROVE_CAMP_TRANSFER_CHALLENGE.actions.find((a) => a.id === actionId)
    : undefined;
  if (!action) {
    return {
      hasAllRequiredEvidence: false,
      hasRequiredActionEvidence: false,
      isActionGoalCompleted: false,
      missingHotspotIds: [],
      missingNeutralLabels: [],
      effectiveVisualOutcomeState: 'INITIAL_DARK',
      effectiveConsequenceNarrative: '',
      effectiveCharacterReactions: [],
      effectiveRevisionHint: '',
      effectiveIslandFeedbackText: '',
      effectiveChoiceSummary: '',
    };
  }

  const effectiveHotspots = new Set<string>(inspectedHotspotIds);
  for (const hotspot of STORY_GROVE_CAMP_TRANSFER_CHALLENGE.hotspots) {
    if (illuminatedBeamTargets.includes(hotspot.beamTarget)) {
      effectiveHotspots.add(hotspot.id);
    }
  }

  const missingHotspotIds = action.requiredHotspotIds.filter(
    (reqId) => !effectiveHotspots.has(reqId)
  );
  const missingNeutralLabels = missingHotspotIds.map(
    (id) => STORY_GROVE_CAMP_TRANSFER_CHALLENGE.hotspots.find((h) => h.id === id)?.label || id
  );

  if (action.resolvesProblem && missingHotspotIds.length > 0) {
    const joinedLabels = missingNeutralLabels.join('、');
    return {
      hasAllRequiredEvidence: false,
      hasRequiredActionEvidence: false,
      isActionGoalCompleted: false,
      missingHotspotIds,
      missingNeutralLabels,
      effectiveVisualOutcomeState: 'PENDING_OBSERVATION',
      effectiveConsequenceNarrative: `你打算「${action.shortTag}」，不过还没有用手电筒照亮并观察「${joinedLabels}」，现在还看不清真实情况哦！`,
      effectiveCharacterReactions: [
        {
          speaker: '小松鼠果果',
          mood: 'CALM',
          line: `我们先在上方画面拖动或转动手电筒光束，把「${joinedLabels}」照亮看清楚，再判断吧！`,
        },
      ],
      effectiveRevisionHint: `先用上方手电筒光束照亮「${joinedLabels}」，获得真实观察证据后就能揭开结果啦！`,
      effectiveIslandFeedbackText: `你准备在树屋露营夜里「${action.shortTag}」，正要去照亮「${joinedLabels}」收集观察证据。`,
      effectiveChoiceSummary: `准备「${action.shortTag}」（待观察：${joinedLabels}）`,
    };
  }

  return {
    hasAllRequiredEvidence: true,
    hasRequiredActionEvidence: true,
    isActionGoalCompleted: Boolean(action.resolvesProblem && action.targetGoalId),
    missingHotspotIds: [],
    missingNeutralLabels: [],
    effectiveVisualOutcomeState: action.visualOutcomeState,
    effectiveConsequenceNarrative: action.consequenceNarrative,
    effectiveCharacterReactions: action.characterReactions,
    effectiveRevisionHint: action.revisionHint,
    effectiveIslandFeedbackText: action.islandFeedbackText,
    effectiveChoiceSummary: action.shortTag,
  };
}

/**
 * Sprint 4 FIX-03:
 * 验证是否构成了真实的行动修正：
 * 必须：
 * 1. 之前已经执行过某个具体行动（previousExecutedActionId 非空）；
 * 2. 已经观察过该行动对应的结果状态（previousOutcomeState 非空）；
 * 3. 本次执行了不同的行动（nextActionId !== previousExecutedActionId）；
 * 4. 本次行动产生了不同的可观察结果（nextOutcomeState !== previousOutcomeState）。
 * 仅点击“返回重新尝试 / 换个方法”按钮绝不构成修正。
 */
export function isGenuineActionRevision(
  previousExecutedActionId: string | null,
  previousOutcomeState: string | null,
  nextActionId: string,
  nextOutcomeState: string
): boolean {
  if (!previousExecutedActionId || !previousOutcomeState) {
    return false;
  }
  if (previousExecutedActionId === nextActionId) {
    return false;
  }
  if (previousOutcomeState === nextOutcomeState) {
    return false;
  }
  return true;
}
