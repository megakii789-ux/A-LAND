import { LeafScenario, ParentScript, ParentObservation, WeeklyLesson, MedalRecord } from '../types';

export const INITIAL_LEAF_SCENARIOS: LeafScenario[] = [
  {
    id: 'cup-size',
    title: '一只杯子，是大还是小？',
    subtitle: '认识物与名：同一个东西换个位置看就不一样',
    category: '物与名',
    weight: 'light',
    character: '小松鼠跳跳与小象噗噗',
    boundary: 'NONE',
    summary: '桌上放着一只蓝色的水杯。小松鼠拿着一块小积木走过来，小象拿着大水桶走过来。他们为了杯子是大还是小争吵起来……',
    doors: {
      fen: {
        question: '发生了什么？杯子到底是什么样子的？',
        description: '我们先来量一量、看一看杯子的真实样子。'
      },
      tong: {
        question: '站在小积木和小水桶的角度看呢？',
        description: '换个眼睛看看：对积木它是大山，对水桶它是一小滴。'
      },
      ze: {
        question: '如果我们要用这个杯子，可以怎么选？',
        description: '装积木还是装大象洗澡水？看我们拿它来做什么。'
      }
    },
    walkSteps: {
      fenContent: {
        fact: '事实：杯子高10厘米，里面能装一杯温水。',
        guess: '小积木猜：“它是一座高山，我爬不上去！”',
        feeling: '小积木觉得高大，大象觉得它很袖珍。'
      },
      tongContent: {
        sideA: '站在小积木身边看：杯子比积木大好多好多！',
        sideB: '站在大水桶旁边看：杯子在大水桶面前好小好小！',
        whoseView: '杯子没有变，变的是我们在拿它和谁比。'
      },
      zeContent: {
        choiceA: {
          text: '说它“大”还是“小”都可以，看跟谁比',
          benefit: '可能大家都能听懂对方的意思，减少争吵',
          cost: '要多说一句“它比积木大，但比水桶小”'
        },
        choiceB: {
          text: '不管别人怎么说，直接量一量它有多高',
          benefit: '清楚准确，讲的是眼睛看到的事实',
          cost: '需要一把尺子花点时间量'
        }
      }
    },
    choices: [
      {
        id: 'cup-1',
        label: '换位置说话',
        description: '对积木说“它很大”，对水桶说“它很小”。名字是相对的。',
        benefit: '尝试看到不同位置看到的不同信息',
        cost: '需要多想一秒再回答'
      },
      {
        id: 'cup-2',
        label: '只说事实',
        description: '这是一只装水的杯子，它就是它自己。',
        benefit: '清楚明白，不被标签绕晕',
        cost: '有时候大家还是想比大小'
      }
    ],
    offscreenTask: {
      action: '在家里找一只平时喝水的小杯子，然后找一个比它小的东西（比如橡皮），再找一个比它大的东西（比如锅）。指给身边的大人看！',
      tipForAdult: '当孩子拿给你看时，温和地复述：“对橡皮来说杯子是大，对锅来说它是小，杯子本身没有变呢。”'
    },
    compareWithOtherLeaf: {
      otherLeafTitle: '下雨了，对谁好、对谁不好',
      question: '这个杯子的大小，和下雨天有什么像的地方？',
      keyAnalogy: '事情本身是一样的，但换一个位置看，感觉和用处完全不一样！'
    }
  },
  {
    id: 'rain-weather',
    title: '下雨了，对谁好、对谁不好？',
    subtitle: '一事多面：同一场雨，两张不同的笑脸',
    category: '一事多面',
    weight: 'light',
    character: '小青蛙呱呱与小兔提莫',
    boundary: 'NONE',
    summary: '天空中乌云密布，哗啦啦下起了一场大雨。小青蛙跳进池塘呱呱欢呼，拿着风筝准备去草地野餐的小兔子却难过地低下了头……',
    doors: {
      fen: {
        question: '天上发生了什么？谁湿了，谁在笑？',
        description: '分一分：雨是真的落下来了，草地湿了，心里的感觉不同。'
      },
      tong: {
        question: '翻转双面币：种地的伯伯高兴，野餐的小朋友呢？',
        description: '每一面都有感觉，两面都很真实。'
      },
      ze: {
        question: '雨停不了，小兔子今天可以怎么选？',
        description: '在小天平上掂量：允许自己先难过一会儿，或者换个雨天玩法？'
      }
    },
    walkSteps: {
      fenContent: {
        fact: '事实：今天下雨了，地面湿漉漉的，不能在草地放风筝。',
        guess: '小兔猜：“老天爷肯定是故意针对我，讨厌我出去玩。”',
        feeling: '小兔子好失望（失望是完全正常的），种麦子的老伯伯心里很高兴。'
      },
      tongContent: {
        sideA: '正面（对种地的伯伯和小荷花好）：麦苗喝足了水，会长得绿油油！',
        sideB: '反面（对想去野餐的小朋友不好）：风筝飞不起来，衣服鞋子容易湿。',
        whoseView: '雨不是故意为谁下的，它只是自然的天气。'
      },
      zeContent: {
        choiceA: {
          text: '在家里搭一个室内帐篷野餐，听窗外的雨声',
          benefit: '可能还是能和小伙伴一起吃到美味的点心',
          cost: '不能在草地上奔跑放风筝了'
        },
        choiceB: {
          text: '先安静坐一会儿，或者穿雨衣小雨靴去看看小水洼',
          benefit: '允许自己失望，也可能发现雨天特有的水洼声音',
          cost: '裤脚可能会溅到泥水，回家要洗脚'
        }
      }
    },
    choices: [
      {
        id: 'rain-1',
        label: '搭屋里小帐篷野餐',
        description: '把垫子铺在客厅，吃草莓小蛋糕。',
        benefit: '暖和舒适，不受窗外下雨影响',
        cost: '空间比草地小一点点'
      },
      {
        id: 'rain-2',
        label: '穿小靴子去踩踩小水坑（或安静看雨）',
        description: '听雨滴掉在伞面上的咚咚声。',
        benefit: '观察大自然的另一面',
        cost: '需要穿雨衣慢慢走'
      }
    ],
    offscreenTask: {
      action: '推开窗户或者走出房门，深吸一口气，看看今天的天空，想想除了我以外，小树、小鸟或者小蚂蚁在做什么？',
      tipForAdult: '陪伴孩子感知自然的多面性，接纳计划被打乱的失望感，不强迫孩子立刻高兴起来。'
    },
    compareWithOtherLeaf: {
      otherLeafTitle: '一只杯子，是大还是小？',
      question: '下雨天翻看双面币，跟看杯子大小哪里很像？',
      keyAnalogy: '同一件事对不同的人带来不一样的感受，不用强求别人和我想的一模一样！'
    }
  },
  {
    id: 'not-my-fault',
    title: '小熊的心事：不是我的错',
    subtitle: '生活变化与责任圈：大人的决定在大人圈，不是小孩的错',
    category: '家的形状',
    weight: 'deep',
    character: '小熊波波',
    boundary: 'ADULT_RESPONSIBILITY_CROSSING',
    summary: '最近家里大人忙着工作调动和居住安排调整，脸上常有些发愁。一天晚上，小熊波波掉了眼泪，小声问：“是不是因为上周我打翻了果酱，大人才变这么忙的？”',
    doors: {
      fen: {
        question: '哪些是真正发生的事，哪些是小熊脑子里的猜测？',
        description: '分一分：大人调整工作和居住安排是事实；“都怪我”只是小熊脑海里的一个猜测。'
      },
      tong: {
        question: '用天上的眼睛看：大人的责任圈和小熊的圈子。',
        description: '大人的决定是因为大人之间有大人的工作与生活事情要处理，和小熊乖不乖没有关系。'
      },
      ze: {
        question: '心里堵堵的时候，小熊可以选怎么做？',
        description: '可以告诉信任的大人，也可以画下来或先安静休息。'
      }
    },
    walkSteps: {
      fenContent: {
        fact: '事实：大人需要商量工作和居住安排，这属于大人世界里的变化。',
        guess: '脑子里的猜测：“是我不听话、打翻了果酱，大人才这样安排的。”（这不是事实！）',
        feeling: '难过、担心、心里有点紧绷。'
      },
      tongContent: {
        sideA: '大人的圈子：工作、生活关系与大决定都属于大人自己的责任圈。',
        sideB: '小熊的圈子：小熊是小孩子，长大、玩耍、被照顾是小熊的圈子。',
        whoseView: '大人的生活安排改变，不是因为小孩子做错了事。'
      },
      zeContent: {
        choiceA: {
          text: '走到身边信任的大人面前，问出心里的疑问',
          benefit: '可能听到大人说明“这不是你的错”，心里慢慢松一口气',
          cost: '需要一点勇气开口（如果不愿开口也可以先不说）'
        },
        choiceB: {
          text: '给可信的大人画一张小纸条，或者先抱抱小玩偶休息',
          benefit: '不用勉强说话，也能按自己的节奏表达或休息',
          cost: '需要花几分钟画出来'
        },
        fenceReminder: '安全围栏：大人的关系与生活决定绝不属于小孩的责任，不需要把大人的压力背在自己身上。'
      }
    },
    choices: [
      {
        id: 'fault-1',
        label: '跟身边信任的大人说一说',
        description: '“妈妈/爸爸，大人忙和换安排不是因为我，对不对？”',
        benefit: '把心里的疑问说出来，请大人帮你放下重担',
        cost: '可能眼眶会有点红'
      },
      {
        id: 'fault-2',
        label: '画一张小画或先安静抱抱玩偶',
        description: '不想说话的时候，也可以只画下来或安静待一会儿。',
        benefit: '尊重自己的节奏，不强迫自己马上表达',
        cost: '可以等准备好了再给大人看'
      }
    ],
    offscreenTask: {
      action: '如果你愿意，可以找今天在身边的信任大人要一个拥抱，或者拍拍自己的肩膀说“这不是我的错”。',
      tipForAdult: '请看着孩子的眼睛，温和而清楚地告诉孩子：“大人的决定和安排是大人的事，这件事100%不是你的错。”'
    },
    compareWithOtherLeaf: {
      otherLeafTitle: '一只杯子，是大还是小？',
      question: '小熊脑子里的“都怪我”，像不像给杯子乱贴的旗子？',
      keyAnalogy: '那面沉重的旗子只是脑袋猜出来的，把旗子摘下来，大人的事由大人负责！'
    }
  },
  {
    id: 'two-homes-rules',
    title: '不同屋檐下的规则不一样',
    subtitle: '对错与规则：不同环境有不同习惯，安全底线一样稳',
    category: '对错与规则',
    weight: 'medium',
    character: '小兔提莫',
    boundary: 'ADULT_RESPONSIBILITY_CROSSING',
    summary: '在自己家，晚上要把玩具收进箱子里，8点半上床看绘本；去外婆家小住时，积木可以留在客厅地毯上，9点喝温牛奶睡觉。提莫有点困惑：“到底谁的规则才是对的呢？”',
    doors: {
      fen: {
        question: '先看清：两边各自定了什么日常习惯？',
        description: '看清楚两条日常习惯的不同，哪些是生活习惯，哪些是安全底线。'
      },
      tong: {
        question: '换位置看：为什么两边会有不同的生活安排？',
        description: '一边看重整洁作息，一边希望保留拼搭作品，各有不同的照顾方式。'
      },
      ze: {
        question: '面对不同的生活习惯，提莫可以怎么选？',
        description: '可以看看日常提醒卡，也可以向大人温和表达自己的小愿望。'
      }
    },
    walkSteps: {
      fenContent: {
        fact: '事实：不同屋檐下有不同的作息时间和玩具整理方式。',
        guess: '猜想：“他们定不一样，是不是故意让我为难？”',
        feeling: '刚换环境的时候有点手忙脚乱，不知道按哪个做。'
      },
      tongContent: {
        sideA: '自己家的考虑：收纳整齐能让房间清爽，早睡让早晨精神饱满。',
        sideB: '外婆屋檐的考虑：积木连着做不打断想法，喝温奶能放松入睡。',
        whoseView: '不同的小家有不同的生活习惯，不需要由小孩来评判谁对谁错。'
      },
      zeContent: {
        choiceA: {
          text: '用日程小卡片帮自己记住当前屋檐的作息习惯',
          benefit: '可能更容易记住当天的安排，减少手忙脚乱',
          cost: '需要转换环境时看一看提醒'
        },
        choiceB: {
          text: '温和地向大人表达：“如果也能留一点积木，我会很开心”',
          benefit: '表达自己的小小愿望，和大人一起商量',
          cost: '大人可能同意，也可能有他们的理由'
        },
        fenceReminder: '绝对围栏：身体保护、不许打人害人的安全底线，在任何地方都一样严格！'
      }
    },
    choices: [
      {
        id: 'rules-1',
        label: '看一看当前屋檐的小习惯卡片',
        description: '用小卡片提醒自己今天的作息。',
        benefit: '不用自己死记硬背，减少紧张',
        cost: '需要花一点时间适应'
      },
      {
        id: 'rules-2',
        label: '和大人商量一条睡前共同小习惯',
        description: '比如无论在哪里，睡前都可以抱抱自己的小玩偶。',
        benefit: '可能保留一件熟悉安心的睡前小事',
        cost: '需要和身边大人简单说一声'
      }
    ],
    offscreenTask: {
      action: '想一件你最喜欢的睡前安心小动作（比如抱抱玩偶或听故事），今天试着做一做。',
      tipForAdult: '尊重不同照护环境的合理习惯差异，不在孩子面前贬低另一方的生活习惯；核心安全底线保持一致。'
    },
    compareWithOtherLeaf: {
      otherLeafTitle: '一只杯子，是大还是小？',
      question: '不同地方的习惯不一样，和杯子在积木和水桶面前的样子有什么像？',
      keyAnalogy: '环境不同，日常习惯可以不同；只要安全底线守住，不需要评判哪边才唯一正确。'
    }
  },
  {
    id: 'rain-play',
    title: '下雨天出不了门，是好事还是坏事？',
    subtitle: '一事多面：窗外下雨去不了球场，屋里也能搭起温暖小天地',
    category: '一事多面',
    weight: 'light',
    character: '小海獭贝贝与小浣熊天天',
    boundary: 'NONE',
    summary: '外面下起了大雨，原定去草地踢球的计划泡汤了。小海獭贝贝趴在窗前，脑子里想着下雨的好处与坏处……',
    doors: {
      fen: {
        question: '发生了什么？事实是怎样的？',
        description: '事实是天上下雨，地上湿漉漉，室外球赛改期。'
      },
      tong: {
        question: '换个眼睛看呢？小青蛙怎么看？草地怎么看？',
        description: '小青蛙喜欢雨天洗澡，草地正好喝饱水。'
      },
      ze: {
        question: '不出门的话，我们今天可以怎么选？',
        description: '在室内搭帐篷读绘本，还是先安静听听雨声？都可以。'
      }
    },
    walkSteps: {
      fenContent: {
        fact: '事实：今天下雨不能去球场。',
        guess: '小海獭猜：“下雨天太讨厌了，今天全毁了！”',
        feeling: '心里有点失望，腿想跑跑动动。'
      },
      tongContent: {
        sideA: '🪙 这一面：去不了球场踢球，确实有点可惜，允许自己感到失望。',
        sideB: '🪙 翻过来的另一面：也许可以在家里客厅搭一个毛毯城堡，换一种室内玩法。',
        whoseView: '雨水没有好坏之分，看我们怎样安排这一天。'
      },
      zeContent: {
        choiceA: {
          text: '在客厅搭建读书帐篷',
          benefit: '可能在室内也能玩出温馨的新花样',
          cost: '需要收拾一下沙发上的靠枕'
        },
        choiceB: {
          text: '去窗边听雨点打在玻璃上的声音',
          benefit: '安静观察雨滴，也让失望的心情慢慢缓一缓',
          cost: '鞋子不能踩进泥巴里'
        }
      }
    },
    choices: [
      {
        id: 'rain-1',
        label: '在室内搭毛毯城堡',
        description: '用沙发垫和毛毯搭一个属于自己的小天地。',
        benefit: '温暖好玩，还能听雨声',
        cost: '需要收拾一下沙发'
      },
      {
        id: 'rain-2',
        label: '在走廊跳格子或窗边看雨',
        description: '在室内做不吵到别人的小活动。',
        benefit: '舒展身体或安静休息',
        cost: '不能大喊大叫吵到邻居'
      }
    ],
    offscreenTask: {
      action: '走到窗前，用耳朵听 30 秒雨点或窗外的声音，数数能听到几种不一样的声音。',
      tipForAdult: '与孩子一起平静听雨，接纳孩子不能出门的失望感，陪伴完成室内游戏。'
    },
    compareWithOtherLeaf: {
      otherLeafTitle: '一只杯子，是大还是小？',
      question: '下雨天的心情，是不是也像杯子一样，换个角度就不一样？',
      keyAnalogy: '雨就是雨，我们可以先接纳失望，再选择手里的下一步行动！'
    }
  },
  {
    id: 'toy-share',
    title: '两个人想玩同一辆小火车',
    subtitle: '物与名 · 协作商量：一辆红色小火车，试试轮流开或分工搭车站',
    category: '物与名',
    weight: 'light',
    character: '小熊波波与小刺猬绒绒',
    boundary: 'NONE',
    summary: '活动角只有一辆红色的小火车，小刺猬先拿到了，小浣熊也急着想玩。他们两个都抓着车头不放……',
    doors: {
      fen: {
        question: '发生了什么？谁想要小火车？',
        description: '事实是一辆小火车，两个人都在伸手，心里都想玩。'
      },
      tong: {
        question: '换位置看：站在对方的角度他现在急不急？',
        description: '对方也等了很久，对方也想体验开火车的感觉。'
      },
      ze: {
        question: '我们可以怎么商量这个小火车？',
        description: '轮流开、一起搭长轨道、或者请老师帮忙协调？'
      }
    },
    walkSteps: {
      fenContent: {
        fact: '事实：只有一辆小火车，两个人都想玩。',
        guess: '小刺猬猜：“他就是故意抢我的玩具！”',
        feeling: '两个人心里都有点急，怕自己玩不到。'
      },
      tongContent: {
        sideA: '🪙 站在小刺猬看：我先拿到的，我想先把这趟送完。',
        sideB: '🪙 站在小浣熊看：我也喜欢小火车，我带了车站积木想一起拼！',
        whoseView: '两个人都很想玩火车游戏，可以试试商量办法。'
      },
      zeContent: {
        choiceA: {
          text: '设一个5分钟小沙漏，商量轮流当司机',
          benefit: '如果对方同意，每个人都能轮流当司机；如果商量不下也可以请大人帮忙',
          cost: '需要等待沙漏漏完一轮'
        },
        choiceB: {
          text: '提议一个人当司机，另一个人搭车站和乘客',
          benefit: '可能两个人马上都能一起玩起来，把轨道搭得更大',
          cost: '其中一个人暂时不能直接握着车头'
        }
      }
    },
    choices: [
      {
        id: 'toy-1',
        label: '提议用沙漏轮流玩',
        description: '试试用沙漏计时，倒完一次换另一个人开。',
        benefit: '是一种公平商量的尝试',
        cost: '要先等一等，或者请大人帮忙计时'
      },
      {
        id: 'toy-2',
        label: '提议分工合作玩',
        description: '一个开火车，一个修铁轨和造火车站。',
        benefit: '可能让游戏变得更丰富有趣',
        cost: '需要商量谁先当司机'
      }
    ],
    offscreenTask: {
      action: '找身边的一件玩具，和大人或朋友练习一次“轮流玩一分钟”的商量话术。',
      tipForAdult: '肯定孩子尝试商量的做法，同时告诉孩子：如果同伴不肯商量甚至抢夺，可以随时找大人帮忙。'
    },
    compareWithOtherLeaf: {
      otherLeafTitle: '一只杯子，是大还是小？',
      question: '火车只有一辆，像不像杯子只有一只？',
      keyAnalogy: '看到两个人都想玩的心意，就能试试轮流或合作的不同办法！'
    }
  },
  {
    id: 'hitting-boundary',
    title: '他动手打了人，可以吗？',
    subtitle: '身体安全保护盾：生气可以有，伤害身体绝不可以，先保护身体找大人',
    category: '对错与规则',
    weight: 'deep',
    character: '小野猪皮皮',
    boundary: 'PHYSICAL_HARM',
    summary: '积木城堡被撞倒了，皮皮非常生气，挥起拳头打了旁边的同伴。同伴哭了，皮皮也喘着粗气……',
    doors: {
      fen: {
        question: '先分清事实与情绪：发生了什么？',
        description: '事实是城堡倒了，皮皮心里极度生气，动手打了人。'
      },
      tong: {
        question: '他可能有原因吗？原因会改变红线吗？',
        description: '原因可以被理解（他真的委屈愤怒），但打人永远不可以！'
      },
      ze: {
        question: '绝对安全的做法是什么？',
        description: '后退保护身体，大声说停，立刻找身边的安全大人！'
      }
    },
    walkSteps: {
      fenContent: {
        fact: '事实：皮皮生气了，动手打了同伴。',
        guess: '皮皮脑子里想：“他撞我城堡，我就该打回去！”',
        feeling: '皮皮心里像火烧一样气愤，同伴身体受了疼很害怕。'
      },
      tongContent: {
        sideA: '承认原因与情绪：皮皮精心搭的城堡被弄坏，生气是完全可以理解的正常感受。',
        sideB: '边界绝对清楚：但动手打人伤害身体，是绝对不可以做的事！有原因不代表可以打人。',
        whoseView: '情绪都可以有，但伤害身体的拳头必须停下。'
      },
      zeContent: {
        choiceA: {
          text: '后退保护身体，走到安全大人身边求助',
          benefit: '优先保护自己的身体离开危险现场，请身边大人介入处理',
          cost: '需要先停下手脚离开冲突区'
        },
        choiceB: {
          text: '大声说“停下！不可以打人！”并离开现场找大人',
          benefit: '明确亮出红线并撤离，如果对方没停下就立刻跑向大人',
          cost: '需要深呼吸先离开现场'
        },
        fenceReminder: '绝对红线：身体伤害绝不能上小天平称好处！绝不能讨论打人有什么好处。'
      }
    },
    choices: [
      {
        id: 'hit-safe-1',
        label: '后退保护身体，找大人求助',
        description: '退后三步，走到老师或家人身边，说出刚才发生的事。',
        benefit: '优先保护身体安全，让安全大人来帮忙',
        cost: '需要先离开现场'
      },
      {
        id: 'hit-safe-2',
        label: '大声说停，离开现场并找大人',
        description: '两手护住身体大声说“停下！”，然后离开打人现场找大人。',
        benefit: '拉开安全距离，不让自己继续受伤',
        cost: '如果对方不听，不要缠斗，直接跑向大人'
      }
    ],
    offscreenTask: {
      action: '练习一次“后退三步”安全口诀：1后退护住身体、2大声说停、3走向身边的安全大人。',
      tipForAdult: '明确告诉孩子：“你可以非常非常生气，但打人绝对不行。如果有人要打你，不需要原谅或忍受，立刻离开并跑向大人！”'
    },
    compareWithOtherLeaf: {
      otherLeafTitle: '一只杯子，是大还是小？',
      question: '杯子大小可以换位置看，打人可不可以换位置说“有时候打人很好”？',
      keyAnalogy: '绝不可以！身体安全是一道结结实实的围栏，永远不能商量。'
    }
  }
];

export const INITIAL_PARENT_SCRIPTS: ParentScript[] = [
  {
    id: 'script-blame',
    title: '孩子自责说：“都怪我不乖/弄坏东西才让大人发愁……”',
    category: '通用 · 去自责责任圈',
    scenario: '打翻果汁、弄坏玩具，或大人最近因工作、生活变故眉头紧锁时，孩子把问题往自己身上揽。',
    canSay: [
      '“宝贝，蹲下来看着我的眼睛。这是大人之间的大事，100%不是因为你。”',
      '“即便你把整盒积木都打翻，大人的工作烦恼或生活决定也和你一点关系都没有。”',
      '“你只是一个6岁的小朋友，你的任务是安心玩耍和长大，大人的事由大人负责。”'
    ],
    shouldNotSay: [
      '“行了行了，别胡说八道。”（生硬打断，孩子会以为真被自己猜中了）',
      '“要是你少惹我生气，我们也不至于这么累。”（加重孩子自我归因内疚）'
    ],
    why: '6岁儿童处于自我中心思维阶段，容易用“魔法因果”把大人脸色不佳或生活变动归因于自己的小错误。清晰的责任圈能立刻卸下重担。'
  },
  {
    id: 'script-bedtime-agency',
    title: '孩子抵触睡前收拾或赖床：“我不要刷牙！我不要收玩具！”',
    category: '通用 · 有限二选一自主权',
    scenario: '晚上睡觉或日常准备出门前，孩子为了争夺掌控感而抗拒刷牙、穿衣或收拾绘本。',
    canSay: [
      '“8点半准备刷牙洗脸是每天都要守住的安全和作息线，这个不变。”',
      '“不过今晚怎么开始由你当小队长：你是想先选蓝色牙杯，还是先把恐龙玩具送回箱子？”'
    ],
    shouldNotSay: [
      '“数到三再不过来就别想听故事了！”（威胁对抗，诱发权力拉锯）',
      '“好吧好吧今晚随便你，不收也不刷了。”（彻底放弃可预测作息边界）'
    ],
    why: '守住大方向底线，同时给出两个大人都能接受的具体小选项，能让6岁孩子感到尊重并恢复合作感。'
  },
  {
    id: 'script-peer-conflict',
    title: '小伙伴撞倒积木或拒绝一起玩：“他肯定存心讨厌我！”',
    category: '通用 · 区分意外与故意',
    scenario: '在公园或幼儿园，同伴无意碰坏了作品或暂不想一起玩，孩子瞬间崩溃贴标签。',
    canSay: [
      '“积木被撞倒确实好让人心疼，换作我也会又难过又生气。”',
      '“我们拿隐形双面币看一看：你的这面是作品倒了很伤心；他那面可能是刚才跑太快没看清路。”',
      '“如果不是故意的，我们可以告诉他‘我不喜欢你撞倒我的积木，下次请看路’。”'
    ],
    shouldNotSay: [
      '“人家又不是故意的，你怎么这么小气！”（否定委屈，反而堵住共情能力）',
      '“以后别跟那个坏孩子玩了！”（固化敌意归因标签）'
    ],
    why: '6岁儿童容易出现敌意归因偏差。先共情痛感，再做“意外 vs 故意”区分与温和立边界，比直接说教更有效。'
  },
  {
    id: 'script-tired-parent',
    title: '大人疲惫黑脸时，孩子试探哭闹：“妈妈/爸爸是不是不喜欢我？”',
    category: '通用 · 情绪去个人化',
    scenario: '家长下班后体力耗尽、没力气陪笑，孩子误以为自己做错了事而被冷落。',
    canSay: [
      '“看着妈妈/爸爸的眼睛：我今天眉头皱着，是因为工作电量只剩5%，百分之百不是因为你。”',
      '“我还是非常爱你！请给我10分钟定个小闹钟充会儿电，铃响就来陪你读绘本。”'
    ],
    shouldNotSay: [
      '“我哪有空烦这些！别黏着我！”（加剧被拒绝感与试探性粘人）',
      '沉默冷脸走开什么都不解释（让孩子自行脑补负面猜测）'
    ],
    why: '大人主动把自己的疲惫归因于“自身身体电量”，用可预测的10分钟闹钟给孩子定心丸，就能防止焦虑升级。'
  },
  {
    id: 'script-school-ask',
    title: '同学或老师问：“今天怎么不是爸爸/妈妈来接你？”',
    category: '通用 · 同伴与披露三句话',
    scenario: '幼儿园放学时，同学好奇接送安排或家里日常小事，孩子犹豫不知该说多少。',
    canSay: [
      '“同学可能只是随口好奇，我们可以挑自己舒服的话回答：”',
      '“说法一（轻描淡写）：‘大人们今天各有忙的事，今晚外婆/妈妈来接我，我们约好去吃点心。’”',
      '“说法二（简短边界）：‘这是我们家的安排，我先去搭积木啦！’”',
      '“如果有人故意起哄嘲笑，不用解释，直接转身告诉老师或爸爸妈妈。”'
    ],
    shouldNotSay: [
      '“有什么不敢说的，逢人就全部解释清楚！”（强迫曝光家庭隐私）',
      '“别理任何人，谁问都别说话！”（把礼貌交流变成过度防备）'
    ],
    why: '无论日常接送由长辈轮换还是特殊家庭安排，赋予孩子“说多少自己做主”的隐私工具箱，能建立社交底气。'
  },
  {
    id: 'script-retaliation-hitting',
    title: '孩子说：“可是他是因为先被打才打回去！”',
    category: '身体边界与红线守则',
    scenario: '同伴冲突或打人事件后，孩子为还手辩解，认为“对方先动手，我就可以打回去”。',
    canSay: [
      '“我完全听懂了你的委屈，被人先动手打，心里肯定又疼又愤怒，想还手太正常了。”',
      '“但是听妈妈/爸爸说：打人和伤害身体永远是红线，即便别人先做错，打人也解决不了问题，还会让你陷入危险。”',
      '“第一要务永远是：后退一步护住身体，大声喊‘停下’，然后立刻跑向身边的老师或家长！”',
      '“保护自己绝不等于动手打人；寻求大人帮助才是最有力量的自我保护，大人一定会为你主持公道。”'
    ],
    shouldNotSay: [
      '“打得好！谁打你你就给我狠狠打回去！”（以暴制暴，破坏身体安全第一原则，诱发严重校园伤害）',
      '“你懂不懂礼貌？人家打你你就忍着！”（压抑委屈，剥夺儿童自我保护与求助意志）',
      '“苍蝇不叮无缝的蛋，他怎么不打别人就打你？”（归咎受害者，彻底摧毁亲子信任）'
    ],
    why: '儿童将“动机/被攻击的委屈”与“行为合法性”混淆。家长必须先100%肯定情绪与委屈，而后坚定立下“保护身体与找大人”的行动红线，杜绝动机合理化暴力。'
  },
  {
    id: 'script-love',
    title: '专项支持 · 家庭调整期：孩子担心另一位大人难过或不再爱自己',
    category: '可选 · 依恋与事实猜测分离',
    scenario: '当孩子去外婆家小住，或在父母分住过渡期玩得开心时突然内疚、担心见不到的大人不开心。',
    canSay: [
      '“我能确定地告诉你：我一直在这里照顾你。至于没在身边的家人现在想什么，没看到时只是猜测，见面或通话再问他就好。”',
      '“大人的住处或工作安排变了，100%不是因为你；你在任何地方玩得开心，都不需要觉得对不起谁。”',
      '“如果你同时想念两边，或者现在不想画画、不想写信、只想静一静，都完全可以。”'
    ],
    shouldNotSay: [
      '“他要是真爱你，怎么不来看你？”（把大人的情绪抱怨转嫁给孩子）',
      '“有我爱你还不够吗？”（迫使孩子在家人之间二选一）',
      '“两个家一模一样好，你不许说不喜欢！”（强迫压抑孩子对环境差异的真实感受）'
    ],
    why: '把“可确认的当场照顾”和“对别人心情的猜测”分开，不强迫孩子说两边一模一样好，能帮孩子放下愧疚与讨好。'
  },
  {
    id: 'script-transition',
    title: '专项支持 · 出行小住过渡与“不当传话筒”',
    category: '可选 · 过渡节奏、边界与安全分流',
    scenario: '准备去长辈家或另一位父母处小住，或孩子在照护者之间无意替大人传话。',
    canSay: [
      '“【先听具体感受】出门小住时，不管今天觉得开心、舍不得、有点不习惯，还是暂时说不清楚，都可以先按自己的节奏来。”',
      '“【绝不当传话筒】大人的日程和联系由大人直接在手机上说，你完全不用替任何大人传半句话或打听消息。”',
      '“【安全底线第一】如果任何地方有人让你感到害怕、受到推搡或伤害，马上停下普通收拾步骤，立刻找信任的大人或老师！”'
    ],
    shouldNotSay: [
      '“不想去就别去了，再也别理他！”（无安全风险时切断孩子正常亲情联结）',
      '“必须抱一下笑一个才能走！”（强迫身体接触或假装没有不舍）',
      '“你刚才去那边，他有没有说我坏话？回去替我问问！”（将孩子拖入成人夹缝）'
    ],
    why: '覆盖去长辈家外宿与双照护过渡：尊重无焦虑的轻松出发、划清“大人沟通不上孩子肩”围栏，并守住受伤害时立即停用日常仪式的安全底线。'
  }
];

// Phase 3 P1 #2: 默认观察记录全部为 0，仅在显式 Demo Mode 时注入演示数据
export const INITIAL_PARENT_OBSERVATIONS: ParentObservation[] = [
  {
    id: 'obs-frustration',
    dimension: '挫折之后的第一句话',
    oldBehavior: '常说“都怪我”或“都怪他把事情搞砸了”',
    targetBehavior: '会说“我再看看还有什么可能”或“刚才有点急，现在退后一步看看”',
    selfInitiatedCount: 0
  },
  {
    id: 'obs-others-action',
    dimension: '对别人举动的说法',
    oldBehavior: '常断定“他就是故意跟我过不去、故意抢我玩具”',
    targetBehavior: '能表达“他可能不是故意的，也可能是在着急，我不确定”',
    selfInitiatedCount: 0
  },
  {
    id: 'obs-after-choice',
    dimension: '做完选择之后',
    oldBehavior: '常说“反正没办法了”或“我选了又后悔”',
    targetBehavior: '能表达“我知道这个选择有代价，我愿意自己试试”',
    selfInitiatedCount: 0
  },
  {
    id: 'obs-person-label',
    dimension: '对人与事的区分（摘旗子）',
    oldBehavior: '常直接贴标签说“他是坏孩子、我是可怜的孩子”',
    targetBehavior: '能区分“他打人是不对的，但他还在学做朋友”',
    selfInitiatedCount: 0
  },
  {
    id: 'obs-own-emotion',
    dimension: '对自己的情绪命名',
    oldBehavior: '只会发脾气大喊大叫“我就是气死了！”',
    targetBehavior: '能主动说“我现在像一团红色的暴风雨，肚子里紧紧的”',
    selfInitiatedCount: 0
  }
];

export const INITIAL_WEEKLY_LESSONS: WeeklyLesson[] = [
  {
    week: 1,
    pillar: 'P1 安全与可预测性',
    title: '建立安全港：可预测的日常与出行过渡仪式',
    duration: '4 分钟微课',
    coreAction: '本周只做一件事：固定睡前15分钟相同的流程，出门小住前提前把小书包和接送时间说清楚。',
    description: '不论是平时居家还是去长辈家、另一边小住，清晰的日程提示与可选日常整理清单都能提升生活可预测性，同时尊重孩子各自不同的感受与节奏。'
  },
  {
    week: 2,
    pillar: 'P2 情绪接纳与共同调节',
    title: '情绪接纳三句话：在说理之前先抱抱',
    duration: '3 分钟微课',
    coreAction: '本周只做一件事：孩子发脾气时，先说“你现在很难过/生气，可以哭，我陪着你”，忍住不批评。',
    description: '情绪优先是底层法则。6岁孩子情绪中枢尚未发育成熟，先接住感受、共情身体感觉，理性思考才能重新上线。'
  },
  {
    week: 3,
    pillar: 'P3 责任圈与去中间人',
    title: '守住大人边界：孩子绝不是大人矛盾的信使',
    duration: '5 分钟微课',
    coreAction: '本周只做一件事：所有关于日程、开销与大人分歧的沟通，由父母或长辈之间直接手机文字完成，绝不让孩子传半句话或站队。',
    description: '减少成年人之间分歧在孩子面前的暴露，守住“大人的事大人解决”围栏，保护6岁孩子的心理轻松感。'
  },
  {
    week: 4,
    pillar: 'P5 联结与胜任感',
    title: '“特别时光”：每周15分钟无条件陪伴',
    duration: '4 分钟微课',
    coreAction: '本周只做一件事：安排一次15分钟亲子特别时光，孩子主导，大人不提问不纠正，只跟随描述。',
    description: '源自亲子互动治疗（PCIT）的黄金法则，给予孩子确定性的安全感和掌控感，迅速修复亲子关系。'
  }
];

// Phase 3 P1 #2 & R3-01: 默认活动标记全部为 unlocked: false，仅作为客观活动计数，不代表心理能力
export const INITIAL_MEDALS: MedalRecord[] = [
  {
    id: 'sun-awareness',
    title: '晨光觉察徽章',
    type: 'sun',
    emoji: '☀️',
    category: 'weather',
    description: '记录了一次今天的心情天气！',
    meaning: '客观活动记录：完成了天气与身体感觉点选练习。',
    offscreenAction: '走出房门看看今天的天空，做一次深深的吸气！',
    unlocked: false
  },
  {
    id: 'breaker-master',
    title: '小锤粉碎徽章',
    type: 'sun',
    emoji: '🔨',
    category: 'breaker',
    description: '在大困难拆解台，把一块大石头拆解成 3 个小动作！',
    meaning: '客观活动记录：体验了把困难拆解为具体小动作的流程。',
    offscreenAction: '找一块家里的小积木，代表你的第一步小动作，握在手心3秒钟！',
    unlocked: false
  },
  {
    id: 'coin-flipper',
    title: '双面翻转徽章',
    type: 'sun',
    emoji: '🪙',
    category: 'leaves',
    description: '体验了翻转双面币，看看同一件事的不同面！',
    meaning: '客观活动记录：体验了换个位置观察信息的工具。',
    offscreenAction: '对今天陪你的大人说一句：“我刚才翻过硬币，看到了另一面哦！”',
    unlocked: false
  },
  {
    id: 'action-pioneer',
    title: '踏脚石小勇士',
    type: 'sun',
    emoji: '👣',
    category: 'breaker',
    description: '在故事里挑选了一个小动作！',
    meaning: '客观活动记录：体验了在可选行动中做出一次选择。',
    offscreenAction: '离开屏幕，去喝一小口温水！',
    unlocked: false
  },
  {
    id: 'rain-acceptance',
    title: '温柔接雨徽章',
    type: 'rain',
    emoji: '💧',
    category: 'weather',
    description: '记录了一次下雨或雷雨天，允许自己难过与流泪！',
    meaning: '客观活动记录：点选了一次阴雨或雷雨天气。',
    offscreenAction: '把双手轻轻放在心口，对自己小声说一句：“难过也没关系，我陪着自己。”',
    unlocked: false
  },
  {
    id: 'rain-flow',
    title: '晴雨流动徽章',
    type: 'rain',
    emoji: '🌧️',
    category: 'weather',
    description: '记录了 3 次天气变化！',
    meaning: '客观活动记录：累计完成了 3 次天气记录。',
    offscreenAction: '看看窗外今天的天空是什么颜色。',
    unlocked: false
  },
  {
    id: 'hug-courage',
    title: '温暖求助徽章',
    type: 'rain',
    emoji: '❤️',
    category: 'hug',
    description: '打开了本地找大人帮忙入口！',
    meaning: '客观活动记录：查看了找身边大人帮忙的指引。',
    offscreenAction: '抱一抱今天在身边的家人，数到 5 听听心跳声！',
    unlocked: false
  },
  {
    id: 'calm-breather',
    title: '绿草静心徽章',
    type: 'rain',
    emoji: '🌿',
    category: 'weather',
    description: '在绿草平静角完成了深呼吸与着陆练习！',
    meaning: '客观活动记录：完成了一次呼吸与感官着陆流程。',
    offscreenAction: '再吹灭一朵想象里的小蒲公英，把清风吹向身旁的大人！',
    unlocked: false
  },
  {
    id: 'spatial-builder',
    title: '巧手搭搭乐徽章',
    type: 'sun',
    emoji: '🧱',
    category: 'adventure',
    description: '动手动脑，在小岛完成了一次搭桥、积木或拼图探索！',
    meaning: '客观活动记录：体验了空间拼搭与动手摆放的小探险。',
    offscreenAction: '在家找几块积木或小卡片，和身边的家人一起摆出左右对称的小图案！',
    unlocked: false
  },
  {
    id: 'detective-listener',
    title: '细心观察家徽章',
    type: 'sun',
    emoji: '🔎',
    category: 'adventure',
    description: '拿起放大镜仔细看清楚线索，没有急着乱猜！',
    meaning: '客观活动记录：体验了区分眼睛看到的线索与脑海想法。',
    offscreenAction: '在家找 3 样眼睛真的能看到的小物件，指给身边的家人说说它们的样子！',
    unlocked: false
  }
];
