import type {
  ForestBridgeCellKind,
  ForestBridgeCoord,
  ForestBridgeLevel,
  ForestBridgeLevelId,
} from './types';

export const FOREST_BRIDGE_ROWS = 4;
export const FOREST_BRIDGE_COLS = 5;

export const FOREST_BRIDGE_LEVELS: ReadonlyArray<ForestBridgeLevel> = [
  {
    id: 'bridge_shallow_stream',
    title: '浅水小溪木桥',
    subtitle: '绕开大石头，把小木板铺到草地对岸',
    rows: 4,
    cols: 5,
    start: { r: 1, c: 0 },
    goal: { r: 1, c: 4 },
    grid: [
      ['ROCK', 'WATER', 'WATER', 'ROCK', 'WATER'],
      ['START_DOCK', 'WATER', 'ROCK', 'WATER', 'GOAL_MEADOW'],
      ['WATER', 'WATER', 'WATER', 'ACORN_STOP', 'WATER'],
      ['ROCK', 'WATER', 'ROCK', 'WATER', 'ROCK'],
    ],
    spokenIntro:
      '小溪中间有圆滚滚的大石头，点一点蓝色水面放上小木板，帮伙伴从木码头走到对岸绿草地吧！',
    completionSpoken:
      '木板一块连着一块，稳稳搭通了小溪木桥！伙伴顺着你搭的路开心地走到对岸啦！',
  },
  {
    id: 'bridge_frog_detour',
    title: '绕开午睡小青蛙',
    subtitle: '荷叶上有打盹的小青蛙，轻轻绕道过去哦',
    rows: 4,
    cols: 5,
    start: { r: 2, c: 0 },
    goal: { r: 0, c: 4 },
    grid: [
      ['WATER', 'WATER', 'WATER', 'WATER', 'GOAL_MEADOW'],
      ['WATER', 'ROCK', 'LILYPAD_FROG', 'ROCK', 'WATER'],
      ['START_DOCK', 'WATER', 'LILYPAD_FROG', 'WATER', 'ACORN_STOP'],
      ['ROCK', 'WATER', 'WATER', 'WATER', 'WATER'],
    ],
    spokenIntro:
      '荷叶上的小青蛙正在打呼噜呢！不要打扰它，从上面或者下面绕过去搭一条安安静静的小桥吧。',
    completionSpoken:
      '你轻轻绕开了午睡的小青蛙，又顺路找到了小橡果，真是个细心的造桥小工程师！',
  },
  {
    id: 'bridge_acorn_fork',
    title: '橡果岔路小木桥',
    subtitle: '走哪条路能顺便捡到小橡果？试试看',
    rows: 4,
    cols: 5,
    start: { r: 1, c: 0 },
    goal: { r: 2, c: 4 },
    grid: [
      ['WATER', 'ACORN_STOP', 'WATER', 'LILYPAD_FROG', 'ROCK'],
      ['START_DOCK', 'WATER', 'WATER', 'WATER', 'WATER'],
      ['ROCK', 'LILYPAD_FROG', 'ROCK', 'WATER', 'GOAL_MEADOW'],
      ['WATER', 'WATER', 'WATER', 'ACORN_STOP', 'WATER'],
    ],
    spokenIntro:
      '小溪前面有两条岔路，小路石墩上还有香香的小橡果。选一条你喜欢的路线铺好木板吧！',
    completionSpoken:
      '太棒了！不管是哪条路，你都是一步步接通小木板的，没有小桥难得倒你！',
  },
];

export function getForestBridgeLevel(id: ForestBridgeLevelId | string): ForestBridgeLevel {
  return FOREST_BRIDGE_LEVELS.find((l) => l.id === id) ?? FOREST_BRIDGE_LEVELS[0];
}

export function coordKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function parseCoordKey(key: string): ForestBridgeCoord {
  const [rStr, cStr] = key.split(',');
  return { r: Number(rStr), c: Number(cStr) };
}

export function isPlankBuildable(cellKind: ForestBridgeCellKind): boolean {
  return cellKind === 'WATER';
}

export function isCellWalkable(
  cellKind: ForestBridgeCellKind,
  placedPlankKeys: ReadonlySet<string>,
  r: number,
  c: number
): boolean {
  if (cellKind === 'START_DOCK' || cellKind === 'GOAL_MEADOW' || cellKind === 'ACORN_STOP') {
    return true;
  }
  if (cellKind === 'WATER') {
    return placedPlankKeys.has(coordKey(r, c));
  }
  return false;
}

export interface TogglePlankResult {
  readonly placedPlanks: string[];
  readonly history: string[][];
  readonly changed: boolean;
  readonly action: 'PLACED' | 'REMOVED' | 'BLOCKED';
  readonly message: string;
}

export function togglePlankAt(
  level: ForestBridgeLevel,
  placedPlanks: ReadonlyArray<string>,
  history: ReadonlyArray<ReadonlyArray<string>>,
  r: number,
  c: number
): TogglePlankResult {
  if (!Number.isInteger(r) || !Number.isInteger(c)) {
    return {
      placedPlanks: [...placedPlanks],
      history: history.map((h) => [...h]),
      changed: false,
      action: 'BLOCKED',
      message: '这里不在小溪画框里哦。',
    };
  }
  const row = level.grid[r];
  if (!row || c < 0 || c >= row.length) {
    return {
      placedPlanks: [...placedPlanks],
      history: history.map((h) => [...h]),
      changed: false,
      action: 'BLOCKED',
      message: '这里不在小溪画框里哦。',
    };
  }
  const kind = row[c];
  if (kind === 'ROCK') {
    return {
      placedPlanks: [...placedPlanks],
      history: history.map((h) => [...h]),
      changed: false,
      action: 'BLOCKED',
      message: '这里有圆滚滚的大石头，换旁边的水面铺木板吧！',
    };
  }
  if (kind === 'LILYPAD_FROG') {
    return {
      placedPlanks: [...placedPlanks],
      history: history.map((h) => [...h]),
      changed: false,
      action: 'BLOCKED',
      message: '小青蛙正在荷叶上打盹呢，我们轻轻绕开它！',
    };
  }
  if (kind === 'START_DOCK' || kind === 'GOAL_MEADOW' || kind === 'ACORN_STOP') {
    return {
      placedPlanks: [...placedPlanks],
      history: history.map((h) => [...h]),
      changed: false,
      action: 'BLOCKED',
      message:
        kind === 'ACORN_STOP'
          ? '这是带橡果的小石墩，直接走上去就能踩稳啦！'
          : '这里已经稳稳的，点蓝色水面铺木板哦。',
    };
  }

  const key = coordKey(r, c);
  const nextHistory = [...history.map((h) => [...h]), [...placedPlanks]];
  if (placedPlanks.includes(key)) {
    return {
      placedPlanks: placedPlanks.filter((k) => k !== key),
      history: nextHistory,
      changed: true,
      action: 'REMOVED',
      message: '收起了一块小木板，可以再改道试别的地方。',
    };
  }
  return {
    placedPlanks: [...placedPlanks, key],
    history: nextHistory,
    changed: true,
    action: 'PLACED',
    message: '放好了一块小木板！看看能不能连到对岸吧。',
  };
}

export function undoPlankAction(
  placedPlanks: ReadonlyArray<string>,
  history: ReadonlyArray<ReadonlyArray<string>>
): { placedPlanks: string[]; history: string[][]; undone: boolean } {
  if (history.length === 0) {
    return {
      placedPlanks: [...placedPlanks],
      history: [],
      undone: false,
    };
  }
  const nextHistory = history.slice(0, -1).map((h) => [...h]);
  const prevPlanks = [...history[history.length - 1]];
  return {
    placedPlanks: prevPlanks,
    history: nextHistory,
    undone: true,
  };
}

export interface ForestBridgeEvalResult {
  readonly connected: boolean;
  readonly path: ForestBridgeCoord[];
  readonly collectedAcorns: ForestBridgeCoord[];
  readonly firstGap: ForestBridgeCoord | null;
  readonly guidanceText: string;
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export function evaluateBridgePath(
  level: ForestBridgeLevel,
  placedPlanks: ReadonlyArray<string>
): ForestBridgeEvalResult {
  const plankSet = new Set(placedPlanks);
  const { start, goal, rows, cols, grid } = level;
  const startKey = coordKey(start.r, start.c);
  const goalKey = coordKey(goal.r, goal.c);

  const visited = new Set<string>([startKey]);
  const parent = new Map<string, string>();
  const queue: ForestBridgeCoord[] = [start];

  let foundGoal = false;

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currKey = coordKey(curr.r, curr.c);
    if (currKey === goalKey) {
      foundGoal = true;
      break;
    }

    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = curr.r + dr;
      const nc = curr.c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const nKey = coordKey(nr, nc);
      if (visited.has(nKey)) continue;
      if (!isCellWalkable(grid[nr][nc], plankSet, nr, nc)) continue;
      visited.add(nKey);
      parent.set(nKey, currKey);
      queue.push({ r: nr, c: nc });
    }
  }

  if (foundGoal) {
    const path: ForestBridgeCoord[] = [];
    let trace: string | undefined = goalKey;
    while (trace) {
      path.unshift(parseCoordKey(trace));
      trace = parent.get(trace);
    }
    const collectedAcorns = path.filter((pt) => grid[pt.r][pt.c] === 'ACORN_STOP');
    return {
      connected: true,
      path,
      collectedAcorns,
      firstGap: null,
      guidanceText:
        collectedAcorns.length > 0
          ? `桥通啦！一共踩过 ${path.length} 步，还顺路收到了 ${collectedAcorns.length} 颗小橡果！`
          : `桥通啦！伙伴顺着你搭的 ${path.length} 步小路稳稳走到了草地对岸！`,
    };
  }

  // Find reachable cell closest to goal, and pick an adjacent unplanked WATER tile closest to goal
  let bestFrontier: ForestBridgeCoord = start;
  let bestDist = Infinity;
  let firstGap: ForestBridgeCoord | null = null;
  let bestGapDist = Infinity;

  for (const key of visited) {
    const pt = parseCoordKey(key);
    const dist = Math.abs(pt.r - goal.r) + Math.abs(pt.c - goal.c);
    if (dist < bestDist) {
      bestDist = dist;
      bestFrontier = pt;
    }
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = pt.r + dr;
      const nc = pt.c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (grid[nr][nc] === 'WATER' && !plankSet.has(coordKey(nr, nc))) {
        const gDist = Math.abs(nr - goal.r) + Math.abs(nc - goal.c);
        if (gDist < bestGapDist) {
          bestGapDist = gDist;
          firstGap = { r: nr, c: nc };
        }
      }
    }
  }

  const partialPath: ForestBridgeCoord[] = [];
  let trace: string | undefined = coordKey(bestFrontier.r, bestFrontier.c);
  while (trace) {
    partialPath.unshift(parseCoordKey(trace));
    trace = parent.get(trace);
  }

  return {
    connected: false,
    path: partialPath,
    collectedAcorns: [],
    firstGap,
    guidanceText: firstGap
      ? '前面这里还是蓝色的水波，点一点发光提示的水面放上一块木板就能继续往前走啦！'
      : '这里被石头或小青蛙挡住啦，试着从另一侧绕过去铺木板吧！',
  };
}
