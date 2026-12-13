/**
 * ThoughtDetectiveLabValidation.ts
 * Fixes BUG-DETECTIVE-01:
 *   1. Validates `chosenBox === item.target` in Three Boxes (`看得见的 / 心里的 / 猜的`).
 *   2. Validates `chosenCircle === item.target` in Responsibility Circles (`大人的事 / 我的事 / 一起商量 / 我决定不了`).
 *   3. Provides a psychological safety guardrail when a child places adult responsibilities
 *      (e.g., "大人决定工作调动和搬家计划" or "大人之间商量上班时间和家里大额开销") into "我的事" (`mine`),
 *      immediately delivering gentle, non-shaming voice + visual guidance.
 */

export type BoxType = 'visible' | 'heart' | 'guess';
export type ResponsibilityCircle = 'adult' | 'mine' | 'together' | 'outside';

export interface ClassificationItem {
  id: string;
  text: string;
  target: string;
  placed: string | null;
}

export interface ClassificationAttemptResult {
  isMatch: boolean;
  isPsychologicalSafetyGuard?: boolean;
  updatedItems: ClassificationItem[];
  feedbackMessage: string;
  spokenGuidance: string;
}

// A new unsuccessful attempt must not retain a green check from an earlier match.
function clearPlacement(items: ClassificationItem[], itemId: string): ClassificationItem[] {
  return items.map(item => item.id === itemId ? { ...item, placed: null } : item);
}

export function evaluateThreeBoxesPlacement(
  items: ClassificationItem[],
  itemId: string,
  chosenBox: BoxType
): ClassificationAttemptResult {
  const item = items.find(i => i.id === itemId);
  if (!item) {
    return {
      isMatch: false,
      updatedItems: items,
      feedbackMessage: '',
      spokenGuidance: '',
    };
  }

  const boxNames: Record<BoxType, string> = {
    visible: '看得见的事实盒',
    heart: '心里的感受盒',
    guess: '脑子猜的想法盒',
  };

  if (item.target === chosenBox) {
    const updatedItems = items.map(i =>
      i.id === itemId ? { ...i, placed: chosenBox } : i
    );
    const msg = `「${item.text}」放在【${boxNames[chosenBox]}】，我们看清它啦。`;
    return {
      isMatch: true,
      updatedItems,
      feedbackMessage: msg,
      spokenGuidance: msg,
    };
  }

  const cleanLabel = item.text.replace(/[“”"]/g, '');
  const hintByTarget: Record<string, string> = {
    visible: `再看一看：「${cleanLabel}」是眼睛能直接拍下来的画面，试试放进【看得见的】盒子里吧！`,
    heart: `感受一下：「${cleanLabel}」是身体或心里的感觉，试试放进【心里的】盒子里吧！`,
    guess: `停一停想一想：「${cleanLabel}」是我们脑子里猜出来的故事，还没亲眼确认，试试放进【猜的】盒子里吧！`,
  };

  const guidance = hintByTarget[item.target] || '再仔细分一分看它属于哪个盒子吧！';
  return {
    isMatch: false,
    updatedItems: clearPlacement(items, itemId),
    feedbackMessage: `💡 ${guidance}`,
    spokenGuidance: guidance,
  };
}

export function evaluateResponsibilityCirclePlacement(
  items: ClassificationItem[],
  itemId: string,
  chosenCircle: ResponsibilityCircle
): ClassificationAttemptResult {
  const item = items.find(i => i.id === itemId);
  if (!item) {
    return {
      isMatch: false,
      updatedItems: items,
      feedbackMessage: '',
      spokenGuidance: '',
    };
  }

  const circleNames: Record<ResponsibilityCircle, string> = {
    adult: '大人的事',
    mine: '我的事',
    together: '一起商量的事',
    outside: '我决定不了的事',
  };

  if (item.target === chosenCircle) {
    const updatedItems = items.map(i =>
      i.id === itemId ? { ...i, placed: chosenCircle } : i
    );
    const msg = `「${item.text}」放在【${circleNames[chosenCircle]}】，不用把所有事情都背在身上。`;
    return {
      isMatch: true,
      updatedItems,
      feedbackMessage: msg,
      spokenGuidance: msg,
    };
  }

  // Psychological safety guardrail: explicitly protect children from taking responsibility for adult issues
  if (item.target === 'adult' && chosenCircle === 'mine') {
    const msg = `💛 轻轻放下：「${item.text}」是【大人的事】，不需要小朋友背在自己身上！试试把它放回【大人的事】圈里吧。`;
    return {
      isMatch: false,
      isPsychologicalSafetyGuard: true,
      updatedItems: clearPlacement(items, itemId),
      feedbackMessage: msg,
      spokenGuidance: `${item.text}是大人的事，不需要小朋友来扛，把它放回大人的事里面吧。`,
    };
  }

  if (item.target === 'outside' && chosenCircle === 'mine') {
    const guidance = `「${item.text}」不是你能决定的，不需要你来负责。你可以选择怎么照顾自己，试试放到【我决定不了的事】。`;
    return {
      isMatch: false,
      isPsychologicalSafetyGuard: true,
      updatedItems: clearPlacement(items, itemId),
      feedbackMessage: `💛 ${guidance}`,
      spokenGuidance: guidance,
    };
  }

  const hintByTarget: Record<string, string> = {
    outside: `「${item.text}」不是你能决定的，试试放到【我决定不了的事】。你仍然可以照顾自己的感受。`,
    adult: `想一想：「${item.text}」应该由大人们自己去处理，放进【大人的事】最合适哦。`,
    mine: `想一想：「${item.text}」是你自己可以做主和照顾自己的小事，试试放进【我的事】吧！`,
    together: `想一想：「${item.text}」可以由你和大人坐下来一起讨论，试试放进【一起商量】吧！`,
  };

  const guidance = hintByTarget[item.target] || '再看看这件事归谁负责吧！';
  return {
    isMatch: false,
    updatedItems: clearPlacement(items, itemId),
    feedbackMessage: `💡 ${guidance}`,
    spokenGuidance: guidance,
  };
}
