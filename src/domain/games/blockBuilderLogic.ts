import type {
  BlockBuilderBlueprint,
  BlockBuilderBlueprintId,
  BlockBuilderPieceKind,
  BlockBuilderSlot,
} from './types';

export const BLOCK_BUILDER_ROWS = 4;
export const BLOCK_BUILDER_COLS = 4;

export interface BlockPieceMeta {
  readonly kind: BlockBuilderPieceKind;
  readonly label: string;
  readonly shortDesc: string;
}

export const BLOCK_PIECE_PALETTE: ReadonlyArray<BlockPieceMeta> = [
  { kind: 'SQUARE_BASE', label: '实木方砖', shortDesc: '稳稳垫在底下' },
  { kind: 'ARCH_DOOR', label: '拱门木块', shortDesc: '温暖小屋大门' },
  { kind: 'WINDOW_BLOCK', label: '小窗木块', shortDesc: '透光亮堂堂' },
  { kind: 'ROOF_TRIANGLE', label: '三角屋顶', shortDesc: '遮风又挡雨' },
  { kind: 'FLAG_TOP', label: '星星小旗', shortDesc: '摆在最顶上' },
  { kind: 'CHIMNEY_WARM', label: '暖光烟囱', shortDesc: '冒着暖暖轻烟' },
  { kind: 'EAVE_BEAM', label: '屋檐挑梁', shortDesc: '稳稳挑出屋檐' },
];

export const BLOCK_BUILDER_BLUEPRINTS: ReadonlyArray<BlockBuilderBlueprint> = [
  {
    id: 'block_acorn_hut',
    title: '橡果对称小木屋',
    subtitle: '照着镜子左边，把右边半座小木屋也搭起来',
    rows: 4,
    cols: 4,
    leftTemplate: [
      { row: 3, col: 0, kind: 'SQUARE_BASE' },
      { row: 3, col: 1, kind: 'ARCH_DOOR' },
      { row: 2, col: 0, kind: 'WINDOW_BLOCK' },
      { row: 2, col: 1, kind: 'SQUARE_BASE' },
      { row: 1, col: 1, kind: 'ROOF_TRIANGLE' },
    ],
    spokenIntro:
      '你看左边有一半像镜子一样的小木屋，先从最底下一层摆起，把右边也摆成一模一样的对称小屋吧！',
    completionSpoken:
      '哇！左边和右边像照镜子一样稳稳对称，一座暖洋洋的橡果小木屋搭好啦！',
  },
  {
    id: 'block_river_tower',
    title: '河畔对称瞭望塔',
    subtitle: '从底座一层层往上搭高，不要让积木悬空哦',
    rows: 4,
    cols: 4,
    leftTemplate: [
      { row: 3, col: 0, kind: 'SQUARE_BASE' },
      { row: 3, col: 1, kind: 'SQUARE_BASE' },
      { row: 2, col: 1, kind: 'WINDOW_BLOCK' },
      { row: 1, col: 1, kind: 'WINDOW_BLOCK' },
      { row: 0, col: 1, kind: 'FLAG_TOP' },
    ],
    spokenIntro:
      '这座河畔瞭望塔高高的，先在草地底座放稳方砖，再一块一块往上叠窗块和星星小旗！',
    completionSpoken:
      '真稳当！你一层接着一层把对称瞭望塔搭到了最顶上，风吹过来也不会晃啦！',
  },
  {
    id: 'block_twin_arch',
    title: '双拱门花桥亭',
    subtitle: '仔细看看左边每一层用哪块积木，对称拼出来',
    rows: 4,
    cols: 4,
    leftTemplate: [
      { row: 3, col: 0, kind: 'SQUARE_BASE' },
      { row: 3, col: 1, kind: 'ARCH_DOOR' },
      { row: 2, col: 0, kind: 'ROOF_TRIANGLE' },
      { row: 2, col: 1, kind: 'WINDOW_BLOCK' },
      { row: 1, col: 1, kind: 'FLAG_TOP' },
    ],
    spokenIntro:
      '花桥亭有大拱门、斜屋顶和小花窗，记住要垫稳下面一层再放上面，照着左边的样子试试看！',
    completionSpoken:
      '两扇对称的小拱门真好看！你既记住了先垫稳底座，又学会了左右对称！',
  },
  {
    id: 'block_chimney_cottage',
    title: '暖烟囱松果屋',
    subtitle: '把暖光烟囱和小窗对称放上去，再点亮小灯火试试看',
    rows: 4,
    cols: 4,
    leftTemplate: [
      { row: 3, col: 0, kind: 'SQUARE_BASE' },
      { row: 3, col: 1, kind: 'ARCH_DOOR' },
      { row: 2, col: 0, kind: 'CHIMNEY_WARM' },
      { row: 2, col: 1, kind: 'WINDOW_BLOCK' },
      { row: 1, col: 1, kind: 'ROOF_TRIANGLE' },
    ],
    spokenIntro:
      '冬天里暖暖的松果屋少不了暖光烟囱和透亮小窗！先摆稳底下实木方砖，再把小烟囱和屋顶对称拼起来吧！',
    completionSpoken:
      '哇！两只对称的暖光烟囱冒着温柔的热气，松果小屋变得好暖和！',
  },
  {
    id: 'block_starlight_observatory',
    title: '星光对称观星台',
    subtitle: '先用屋檐挑梁撑住高处小窗，再插上顶上的星星小旗',
    rows: 4,
    cols: 4,
    leftTemplate: [
      { row: 3, col: 0, kind: 'SQUARE_BASE' },
      { row: 3, col: 1, kind: 'SQUARE_BASE' },
      { row: 2, col: 0, kind: 'WINDOW_BLOCK' },
      { row: 2, col: 1, kind: 'EAVE_BEAM' },
      { row: 1, col: 1, kind: 'WINDOW_BLOCK' },
      { row: 0, col: 1, kind: 'FLAG_TOP' },
    ],
    spokenIntro:
      '高高的星光观星台需要屋檐挑梁托住二楼小窗哦！从最底排方砖开始一层层叠上去，照着左边镜子搭起来吧！',
    completionSpoken:
      '太稳当啦！屋檐挑梁托住了两层亮晶晶的小窗，在观星台上看星星最清楚啰！',
  },
  {
    id: 'block_lantern_pavilion',
    title: '暖灯双檐花亭',
    subtitle: '用大拱门、屋檐挑梁和暖光烟囱搭一座双檐花亭',
    rows: 4,
    cols: 4,
    leftTemplate: [
      { row: 3, col: 0, kind: 'SQUARE_BASE' },
      { row: 3, col: 1, kind: 'ARCH_DOOR' },
      { row: 2, col: 0, kind: 'EAVE_BEAM' },
      { row: 2, col: 1, kind: 'WINDOW_BLOCK' },
      { row: 1, col: 0, kind: 'CHIMNEY_WARM' },
      { row: 1, col: 1, kind: 'ROOF_TRIANGLE' },
      { row: 0, col: 1, kind: 'FLAG_TOP' },
    ],
    spokenIntro:
      '最后是一座漂亮的暖灯双檐花亭！每一层都有不一样的木块，记住先垫好下层再摆上层，搭完还可以点亮小窗灯火哦！',
    completionSpoken:
      '好漂亮的暖灯双檐花亭！你已经是个懂得上下支撑又会左右对称的小建筑师啦！',
  },
];

export type BlockGrid = (BlockBuilderPieceKind | null)[][];

export interface BlockPlacementHistoryEntry {
  readonly row: number;
  readonly col: number;
  readonly prevKind: BlockBuilderPieceKind | null;
}

export function getBlockBuilderBlueprint(
  id: BlockBuilderBlueprintId | string
): BlockBuilderBlueprint {
  return (
    BLOCK_BUILDER_BLUEPRINTS.find((b) => b.id === id) ?? BLOCK_BUILDER_BLUEPRINTS[0]
  );
}

export function getMirroredTargets(
  blueprint: BlockBuilderBlueprint
): ReadonlyArray<BlockBuilderSlot> {
  return blueprint.leftTemplate.map((slot) => ({
    row: slot.row,
    col: blueprint.cols - 1 - slot.col,
    kind: slot.kind,
  }));
}

export function createInitialBlockGrid(blueprint: BlockBuilderBlueprint): BlockGrid {
  const grid: BlockGrid = Array.from({ length: blueprint.rows }, () =>
    Array.from({ length: blueprint.cols }, () => null)
  );
  for (const slot of blueprint.leftTemplate) {
    grid[slot.row][slot.col] = slot.kind;
  }
  return grid;
}

export function cloneBlockGrid(grid: BlockGrid): BlockGrid {
  return grid.map((row) => [...row]);
}

export function isBlueprintComplete(
  blueprint: BlockBuilderBlueprint,
  grid: BlockGrid
): boolean {
  const targets = getMirroredTargets(blueprint);
  const targetMap = new Map<string, BlockBuilderPieceKind>();
  for (const t of targets) {
    targetMap.set(`${t.row},${t.col}`, t.kind);
  }
  for (let r = 0; r < blueprint.rows; r++) {
    for (let c = 2; c < blueprint.cols; c++) {
      const expected = targetMap.get(`${r},${c}`) ?? null;
      if (grid[r][c] !== expected) {
        return false;
      }
    }
  }
  return true;
}

export function getSymmetryMismatchCoords(
  blueprint: BlockBuilderBlueprint,
  grid: BlockGrid
): Array<{ row: number; col: number }> {
  const targets = getMirroredTargets(blueprint);
  const targetMap = new Map<string, BlockBuilderPieceKind>();
  for (const t of targets) {
    targetMap.set(`${t.row},${t.col}`, t.kind);
  }
  const mismatches: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < blueprint.rows; r++) {
    for (let c = 2; c < blueprint.cols; c++) {
      const placed = grid[r][c];
      if (placed === null) continue;
      const expected = targetMap.get(`${r},${c}`) ?? null;
      if (placed !== expected) {
        mismatches.push({ row: r, col: c });
      }
    }
  }
  return mismatches;
}

export interface PlaceBlockResult {
  readonly placed: boolean;
  readonly grid: BlockGrid;
  readonly history: BlockPlacementHistoryEntry[];
  readonly status:
    | 'PLACED_MATCH'
    | 'PLACED_MISMATCH'
    | 'NEEDS_SUPPORT'
    | 'OUT_OF_BUILD_ZONE'
    | 'REMOVED'
    | 'HAS_ABOVE_BLOCK';
  readonly isComplete: boolean;
  readonly message: string;
}

export function placeBlockInGrid(
  blueprint: BlockBuilderBlueprint,
  grid: BlockGrid,
  history: ReadonlyArray<BlockPlacementHistoryEntry>,
  row: number,
  col: number,
  kind: BlockBuilderPieceKind
): PlaceBlockResult {
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    row < 0 ||
    row >= blueprint.rows ||
    col < 2 ||
    col >= blueprint.cols
  ) {
    return {
      placed: false,
      grid: cloneBlockGrid(grid),
      history: [...history],
      status: 'OUT_OF_BUILD_ZONE',
      isComplete: isBlueprintComplete(blueprint, grid),
      message: '左边是镜子样板区哦，在右边虚线小格子里面搭积木吧！',
    };
  }

  // Enforce physical support: bottom row (row === rows - 1) rests on grass, higher rows need a block below
  if (row < blueprint.rows - 1 && grid[row + 1][col] === null) {
    return {
      placed: false,
      grid: cloneBlockGrid(grid),
      history: [...history],
      status: 'NEEDS_SUPPORT',
      isComplete: isBlueprintComplete(blueprint, grid),
      message: '积木不能悬在半空中哦！先把底下那一格的底座积木摆好吧。',
    };
  }

  const nextGrid = cloneBlockGrid(grid);
  const prevKind = nextGrid[row][col];
  nextGrid[row][col] = kind;
  const nextHistory = [...history, { row, col, prevKind }];

  const mirroredCol = blueprint.cols - 1 - col;
  const mirrorSlot = blueprint.leftTemplate.find(
    (s) => s.row === row && s.col === mirroredCol
  );
  const isComplete = isBlueprintComplete(blueprint, nextGrid);

  if (mirrorSlot && mirrorSlot.kind === kind) {
    return {
      placed: true,
      grid: nextGrid,
      history: nextHistory,
      status: 'PLACED_MATCH',
      isComplete,
      message: isComplete
        ? blueprint.completionSpoken
        : '摆得真稳！和镜子左边这一格刚刚好对称！',
    };
  }

  return {
    placed: true,
    grid: nextGrid,
    history: nextHistory,
    status: 'PLACED_MISMATCH',
    isComplete,
    message: mirrorSlot
      ? '先放上去试试啦！不过再对照镜子左边看看，这一格好像换另一块积木更对称哦。'
      : '这里照镜子看本来是蓝天小空位，点它一下或点「撤一步」就能拿走哦。',
  };
}

export function removeBlockAt(
  blueprint: BlockBuilderBlueprint,
  grid: BlockGrid,
  history: ReadonlyArray<BlockPlacementHistoryEntry>,
  row: number,
  col: number
): PlaceBlockResult {
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    row < 0 ||
    row >= blueprint.rows ||
    col < 2 ||
    col >= blueprint.cols
  ) {
    return {
      placed: false,
      grid: cloneBlockGrid(grid),
      history: [...history],
      status: 'OUT_OF_BUILD_ZONE',
      isComplete: isBlueprintComplete(blueprint, grid),
      message: '左边是镜子样板，不用动它哦。',
    };
  }
  const prevKind = grid[row][col];
  if (prevKind === null) {
    return {
      placed: false,
      grid: cloneBlockGrid(grid),
      history: [...history],
      status: 'OUT_OF_BUILD_ZONE',
      isComplete: isBlueprintComplete(blueprint, grid),
      message: '这一格现在是空的，挑一块积木放上去吧！',
    };
  }
  if (row > 0 && grid[row - 1][col] !== null) {
    return {
      placed: false,
      grid: cloneBlockGrid(grid),
      history: [...history],
      status: 'HAS_ABOVE_BLOCK',
      isComplete: isBlueprintComplete(blueprint, grid),
      message: '上面还顶着一块积木呢，先拿走上面那一块，小屋才不会塌哦！',
    };
  }
  const nextGrid = cloneBlockGrid(grid);
  nextGrid[row][col] = null;
  const nextHistory = [...history, { row, col, prevKind }];
  return {
    placed: true,
    grid: nextGrid,
    history: nextHistory,
    status: 'REMOVED',
    isComplete: isBlueprintComplete(blueprint, nextGrid),
    message: '轻轻取下这块积木啦，现在可以换一块摆上去！',
  };
}

export function undoBlockPlacement(
  grid: BlockGrid,
  history: ReadonlyArray<BlockPlacementHistoryEntry>
): { grid: BlockGrid; history: BlockPlacementHistoryEntry[]; undone: boolean } {
  if (history.length === 0) {
    return { grid: cloneBlockGrid(grid), history: [], undone: false };
  }
  const last = history[history.length - 1];
  const nextGrid = cloneBlockGrid(grid);
  nextGrid[last.row][last.col] = last.prevKind;
  return {
    grid: nextGrid,
    history: history.slice(0, -1),
    undone: true,
  };
}
