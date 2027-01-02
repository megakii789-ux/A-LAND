import type {
  ShapeMosaicKind,
  ShapeMosaicPuzzle,
  ShapeMosaicPuzzleId,
  ShapeMosaicRotation,
  ShapeMosaicTargetSlot,
} from './types';

export const SHAPE_MOSAIC_PUZZLES: ReadonlyArray<ShapeMosaicPuzzle> = [
  {
    id: 'mosaic_sailboat',
    title: '星光小帆船',
    subtitle: '转一转七巧积木，拼出漂在水面上的小帆船',
    slots: [
      {
        slotId: 'sail_top',
        kind: 'TRIANGLE_BIG',
        targetRotation: 0,
        xPercent: 60,
        yPercent: 24,
        widthPx: 68,
        heightPx: 68,
        label: '主白帆',
      },
      {
        slotId: 'sail_side',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 270,
        xPercent: 25,
        yPercent: 34,
        widthPx: 50,
        heightPx: 50,
        label: '副小帆',
      },
      {
        slotId: 'hull_mid',
        kind: 'SQUARE',
        targetRotation: 0,
        rotationInvariant: true,
        xPercent: 34,
        yPercent: 74,
        widthPx: 52,
        heightPx: 52,
        label: '方木船舱',
      },
      {
        slotId: 'hull_bow',
        kind: 'PARALLELOGRAM',
        targetRotation: 90,
        xPercent: 72,
        yPercent: 74,
        widthPx: 64,
        heightPx: 50,
        label: '翘翘船头',
      },
    ],
    trayPieces: [
      {
        id: 'sb_big_tri',
        kind: 'TRIANGLE_BIG',
        label: '大三角',
        initialRotation: 90,
        fillToken: 'var(--qy-ochre-bg)',
        borderToken: 'var(--qy-ochre-border)',
      },
      {
        id: 'sb_small_tri',
        kind: 'TRIANGLE_SMALL',
        label: '小三角',
        initialRotation: 180,
        fillToken: 'var(--qy-hibiscus-bg)',
        borderToken: 'var(--qy-hibiscus-border)',
      },
      {
        id: 'sb_square',
        kind: 'SQUARE',
        label: '正方形',
        initialRotation: 0,
        fillToken: 'var(--qy-moss-bg)',
        borderToken: 'var(--qy-moss-border)',
      },
      {
        id: 'sb_para',
        kind: 'PARALLELOGRAM',
        label: '斜方块',
        initialRotation: 0,
        fillToken: 'var(--qy-twilight-bg)',
        borderToken: 'var(--qy-twilight-border)',
      },
    ],
    spokenIntro:
      '小木桌上有 4 块彩色七巧板！先点一块积木，再点「转一转」把它转到和虚线影子一样的方向，放进小帆船里吧！',
    completionSpoken:
      '帆船的风帆鼓起来啦！每块积木都转到了刚好的角度，星光小帆船准备启航啰！',
  },
  {
    id: 'mosaic_butterfly',
    title: '花瓣小蝴蝶',
    subtitle: '把对称翅膀和小身体转动对齐，拼出小蝴蝶',
    slots: [
      {
        slotId: 'wing_left',
        kind: 'TRIANGLE_BIG',
        targetRotation: 90,
        xPercent: 22,
        yPercent: 26,
        widthPx: 68,
        heightPx: 68,
        label: '左大翅膀',
      },
      {
        slotId: 'wing_right',
        kind: 'TRIANGLE_BIG',
        targetRotation: 270,
        xPercent: 78,
        yPercent: 26,
        widthPx: 68,
        heightPx: 68,
        label: '右大翅膀',
      },
      {
        slotId: 'body_center',
        kind: 'SQUARE',
        targetRotation: 0,
        rotationInvariant: true,
        xPercent: 50,
        yPercent: 50,
        widthPx: 50,
        heightPx: 50,
        label: '蝴蝶身体',
      },
      {
        slotId: 'tail_left',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 180,
        xPercent: 24,
        yPercent: 77,
        widthPx: 50,
        heightPx: 50,
        label: '左下翅瓣',
      },
      {
        slotId: 'tail_right',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 0,
        xPercent: 76,
        yPercent: 77,
        widthPx: 50,
        heightPx: 50,
        label: '右下翅瓣',
      },
    ],
    trayPieces: [
      {
        id: 'bf_wing_l',
        kind: 'TRIANGLE_BIG',
        label: '大三角①',
        initialRotation: 0,
        fillToken: 'var(--qy-hibiscus-bg)',
        borderToken: 'var(--qy-hibiscus-border)',
      },
      {
        id: 'bf_wing_r',
        kind: 'TRIANGLE_BIG',
        label: '大三角②',
        initialRotation: 180,
        fillToken: 'var(--qy-ochre-bg)',
        borderToken: 'var(--qy-ochre-border)',
      },
      {
        id: 'bf_body',
        kind: 'SQUARE',
        label: '正方形',
        initialRotation: 0,
        fillToken: 'var(--qy-moonlit-bg)',
        borderToken: 'var(--qy-moonlit-border)',
      },
      {
        id: 'bf_tail_l',
        kind: 'TRIANGLE_SMALL',
        label: '小三角①',
        initialRotation: 90,
        fillToken: 'var(--qy-moss-bg)',
        borderToken: 'var(--qy-moss-border)',
      },
      {
        id: 'bf_tail_r',
        kind: 'TRIANGLE_SMALL',
        label: '小三角②',
        initialRotation: 270,
        fillToken: 'var(--qy-twilight-bg)',
        borderToken: 'var(--qy-twilight-border)',
      },
    ],
    spokenIntro:
      '花园里飞来一只透明翅膀的小蝴蝶！挑一块七巧板转一转方向，拼进翅膀和身体的虚线框里吧。',
    completionSpoken:
      '花瓣小蝴蝶拍拍翅膀飞起来啦！你把左翅膀和右翅膀都转得一样齐整！',
  },
  {
    id: 'mosaic_cottage',
    title: '森林小木屋',
    subtitle: '把屋顶、墙面和烟囱都稳稳转正拼进去',
    slots: [
      {
        slotId: 'roof_main',
        kind: 'TRIANGLE_BIG',
        targetRotation: 0,
        xPercent: 34,
        yPercent: 26,
        widthPx: 72,
        heightPx: 68,
        label: '尖尖屋顶',
      },
      {
        slotId: 'chimney',
        kind: 'PARALLELOGRAM',
        targetRotation: 90,
        xPercent: 74,
        yPercent: 24,
        widthPx: 58,
        heightPx: 48,
        label: '小烟囱',
      },
      {
        slotId: 'wall_left',
        kind: 'SQUARE',
        targetRotation: 0,
        rotationInvariant: true,
        xPercent: 32,
        yPercent: 74,
        widthPx: 54,
        heightPx: 54,
        label: '木屋客厅',
      },
      {
        slotId: 'porch_right',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 90,
        xPercent: 73,
        yPercent: 74,
        widthPx: 50,
        heightPx: 50,
        label: '小花门廊',
      },
    ],
    trayPieces: [
      {
        id: 'ct_roof',
        kind: 'TRIANGLE_BIG',
        label: '大三角',
        initialRotation: 180,
        fillToken: 'var(--qy-hibiscus-bg)',
        borderToken: 'var(--qy-hibiscus-border)',
      },
      {
        id: 'ct_chimney',
        kind: 'PARALLELOGRAM',
        label: '斜方块',
        initialRotation: 0,
        fillToken: 'var(--qy-ochre-bg)',
        borderToken: 'var(--qy-ochre-border)',
      },
      {
        id: 'ct_wall',
        kind: 'SQUARE',
        label: '正方形',
        initialRotation: 0,
        fillToken: 'var(--qy-moss-bg)',
        borderToken: 'var(--qy-moss-border)',
      },
      {
        id: 'ct_porch',
        kind: 'TRIANGLE_SMALL',
        label: '小三角',
        initialRotation: 270,
        fillToken: 'var(--qy-twilight-bg)',
        borderToken: 'var(--qy-twilight-border)',
      },
    ],
    spokenIntro:
      '森林里的暖暖小木屋需要屋顶、小烟囱和木墙！选中积木转一转，看看哪一块刚好嵌进影子里。',
    completionSpoken:
      '点亮森林小木屋啦！每一个角都严丝合缝，真像一个小手工匠！',
  },
  {
    id: 'mosaic_forest_fox',
    title: '森林小狐狸',
    subtitle: '把菱形星片和小耳朵转正，拼出机灵的森林小狐狸',
    slots: [
      {
        slotId: 'fox_ear_left',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 0,
        xPercent: 28,
        yPercent: 22,
        widthPx: 50,
        heightPx: 50,
        label: '左小狐狸耳',
      },
      {
        slotId: 'fox_ear_right',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 0,
        xPercent: 72,
        yPercent: 22,
        widthPx: 50,
        heightPx: 50,
        label: '右小狐狸耳',
      },
      {
        slotId: 'fox_face',
        kind: 'DIAMOND_STAR',
        targetRotation: 0,
        xPercent: 50,
        yPercent: 52,
        widthPx: 64,
        heightPx: 64,
        label: '菱形小狐脸',
      },
      {
        slotId: 'fox_tail',
        kind: 'TRIANGLE_BIG',
        targetRotation: 90,
        xPercent: 78,
        yPercent: 78,
        widthPx: 66,
        heightPx: 66,
        label: '蓬蓬大尾巴',
      },
    ],
    trayPieces: [
      {
        id: 'fx_ear_l',
        kind: 'TRIANGLE_SMALL',
        label: '小三角①',
        initialRotation: 90,
        fillToken: 'var(--qy-ochre-bg)',
        borderToken: 'var(--qy-ochre-border)',
      },
      {
        id: 'fx_ear_r',
        kind: 'TRIANGLE_SMALL',
        label: '小三角②',
        initialRotation: 270,
        fillToken: 'var(--qy-hibiscus-bg)',
        borderToken: 'var(--qy-hibiscus-border)',
      },
      {
        id: 'fx_face',
        kind: 'DIAMOND_STAR',
        label: '菱形星片',
        initialRotation: 90,
        fillToken: 'var(--qy-ochre-bg)',
        borderToken: 'var(--qy-ochre-border)',
      },
      {
        id: 'fx_tail',
        kind: 'TRIANGLE_BIG',
        label: '大三角',
        initialRotation: 180,
        fillToken: 'var(--qy-moss-bg)',
        borderToken: 'var(--qy-moss-border)',
      },
    ],
    spokenIntro:
      '森林里跑来一只红棕色的小狐狸！用两只小三角做尖耳朵，把菱形星片转成竖立的小脸，拼好还有一条大尾巴呢！',
    completionSpoken:
      '小狐狸竖起尖尖的耳朵向你点头啦！菱形小脸和蓬蓬大尾巴拼得真传神！',
  },
  {
    id: 'mosaic_harbor_lighthouse',
    title: '海岸小灯塔',
    subtitle: '把半圆拱窗转成圆灯罩，搭起守望海面的小灯塔',
    slots: [
      {
        slotId: 'lh_dome',
        kind: 'HALF_MOON_ARCH',
        targetRotation: 0,
        xPercent: 50,
        yPercent: 20,
        widthPx: 64,
        heightPx: 50,
        label: '灯塔半圆顶',
      },
      {
        slotId: 'lh_beacon',
        kind: 'DIAMOND_STAR',
        targetRotation: 90,
        xPercent: 50,
        yPercent: 48,
        widthPx: 62,
        heightPx: 54,
        label: '星光信号灯',
      },
      {
        slotId: 'lh_tower',
        kind: 'SQUARE',
        targetRotation: 0,
        rotationInvariant: true,
        xPercent: 50,
        yPercent: 78,
        widthPx: 54,
        heightPx: 54,
        label: '石头塔身',
      },
      {
        slotId: 'lh_wave',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 270,
        xPercent: 22,
        yPercent: 78,
        widthPx: 50,
        heightPx: 50,
        label: '浪花小帆',
      },
    ],
    trayPieces: [
      {
        id: 'lh_p_dome',
        kind: 'HALF_MOON_ARCH',
        label: '半圆拱窗',
        initialRotation: 180,
        fillToken: 'var(--qy-hibiscus-bg)',
        borderToken: 'var(--qy-hibiscus-border)',
      },
      {
        id: 'lh_p_beacon',
        kind: 'DIAMOND_STAR',
        label: '菱形星片',
        initialRotation: 0,
        fillToken: 'var(--qy-ochre-bg)',
        borderToken: 'var(--qy-ochre-border)',
      },
      {
        id: 'lh_p_tower',
        kind: 'SQUARE',
        label: '正方形',
        initialRotation: 0,
        fillToken: 'var(--qy-moss-bg)',
        borderToken: 'var(--qy-moss-border)',
      },
      {
        id: 'lh_p_wave',
        kind: 'TRIANGLE_SMALL',
        label: '小三角',
        initialRotation: 90,
        fillToken: 'var(--qy-twilight-bg)',
        borderToken: 'var(--qy-twilight-border)',
      },
    ],
    spokenIntro:
      '海边小山坡上要建一座守护小船的海岸灯塔！把半圆拱窗转成圆灯顶，再把菱形星片横过来当发光灯室吧！',
    completionSpoken:
      '海岸小灯塔亮起来啦！暖暖的光束照亮海面，小帆船一眼就能找到回家的方向！',
  },
  {
    id: 'mosaic_starlight_rocket',
    title: '星光小飞船',
    subtitle: '把半圆观察窗、菱形推进芯和左右尾翅都转对方向',
    slots: [
      {
        slotId: 'rk_nose',
        kind: 'TRIANGLE_BIG',
        targetRotation: 0,
        xPercent: 50,
        yPercent: 20,
        widthPx: 66,
        heightPx: 64,
        label: '尖尖飞船头',
      },
      {
        slotId: 'rk_window',
        kind: 'HALF_MOON_ARCH',
        targetRotation: 180,
        xPercent: 50,
        yPercent: 48,
        widthPx: 62,
        heightPx: 48,
        label: '拱形观察窗',
      },
      {
        slotId: 'rk_core',
        kind: 'DIAMOND_STAR',
        targetRotation: 0,
        xPercent: 50,
        yPercent: 76,
        widthPx: 60,
        heightPx: 60,
        label: '星光推进芯',
      },
      {
        slotId: 'rk_fin_left',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 270,
        xPercent: 22,
        yPercent: 76,
        widthPx: 48,
        heightPx: 48,
        label: '左翼小尾翅',
      },
      {
        slotId: 'rk_fin_right',
        kind: 'TRIANGLE_SMALL',
        targetRotation: 90,
        xPercent: 78,
        yPercent: 76,
        widthPx: 48,
        heightPx: 48,
        label: '右翼小尾翅',
      },
    ],
    trayPieces: [
      {
        id: 'rk_p_nose',
        kind: 'TRIANGLE_BIG',
        label: '大三角',
        initialRotation: 90,
        fillToken: 'var(--qy-hibiscus-bg)',
        borderToken: 'var(--qy-hibiscus-border)',
      },
      {
        id: 'rk_p_window',
        kind: 'HALF_MOON_ARCH',
        label: '半圆拱窗',
        initialRotation: 0,
        fillToken: 'var(--qy-twilight-bg)',
        borderToken: 'var(--qy-twilight-border)',
      },
      {
        id: 'rk_p_core',
        kind: 'DIAMOND_STAR',
        label: '菱形星片',
        initialRotation: 90,
        fillToken: 'var(--qy-ochre-bg)',
        borderToken: 'var(--qy-ochre-border)',
      },
      {
        id: 'rk_p_fin_l',
        kind: 'TRIANGLE_SMALL',
        label: '小三角①',
        initialRotation: 0,
        fillToken: 'var(--qy-moss-bg)',
        borderToken: 'var(--qy-moss-border)',
      },
      {
        id: 'rk_p_fin_r',
        kind: 'TRIANGLE_SMALL',
        label: '小三角②',
        initialRotation: 180,
        fillToken: 'var(--qy-ochre-bg)',
        borderToken: 'var(--qy-ochre-border)',
      },
    ],
    spokenIntro:
      '星光小飞船准备去云朵里探险啰！试着用顺时针或逆时针按钮把半圆拱窗和两片小尾翅转正，看到金边微光就点上去吧！',
    completionSpoken:
      '嗖——星光小飞船装好所有零件啦！向左向右转一转都难不倒你，真是细心的拼图小达人！',
  },
];

export function getShapeMosaicPuzzle(id: ShapeMosaicPuzzleId | string): ShapeMosaicPuzzle {
  return SHAPE_MOSAIC_PUZZLES.find((p) => p.id === id) ?? SHAPE_MOSAIC_PUZZLES[0];
}

export function rotatePiece(current: ShapeMosaicRotation): ShapeMosaicRotation {
  return (((current + 90) % 360) as ShapeMosaicRotation);
}

export function rotatePieceCounterClockwise(
  current: ShapeMosaicRotation
): ShapeMosaicRotation {
  return (((current + 270) % 360) as ShapeMosaicRotation);
}

export function doesPieceRotationMatchSlot(
  slot: ShapeMosaicTargetSlot,
  pieceRotation: ShapeMosaicRotation
): boolean {
  if (slot.rotationInvariant) return true;
  if (slot.kind === 'DIAMOND_STAR') {
    return pieceRotation % 180 === slot.targetRotation % 180;
  }
  return pieceRotation === slot.targetRotation;
}

export interface MosaicPlacementRecord {
  readonly pieceId: string;
  readonly kind: ShapeMosaicKind;
  readonly rotation: ShapeMosaicRotation;
}

export interface MosaicHistoryEntry {
  readonly placements: Record<string, MosaicPlacementRecord>;
}

export function isMosaicPuzzleComplete(
  puzzle: ShapeMosaicPuzzle,
  placements: Readonly<Record<string, MosaicPlacementRecord>>
): boolean {
  return puzzle.slots.every((slot) => Boolean(placements[slot.slotId]));
}

export interface PlaceMosaicResult {
  readonly placed: boolean;
  readonly placements: Record<string, MosaicPlacementRecord>;
  readonly history: MosaicHistoryEntry[];
  readonly status: 'MATCHED' | 'NEEDS_ROTATION' | 'WRONG_SHAPE' | 'SLOT_OCCUPIED' | 'UNKNOWN_SLOT';
  readonly isComplete: boolean;
  readonly message: string;
}

export function placePieceInSlot(
  puzzle: ShapeMosaicPuzzle,
  placements: Readonly<Record<string, MosaicPlacementRecord>>,
  history: ReadonlyArray<MosaicHistoryEntry>,
  pieceId: string,
  pieceRotation: ShapeMosaicRotation,
  slotId: string
): PlaceMosaicResult {
  const piece = puzzle.trayPieces.find((p) => p.id === pieceId);
  const slot = puzzle.slots.find((s) => s.slotId === slotId);
  if (!piece || !slot) {
    return {
      placed: false,
      placements: { ...placements },
      history: [...history],
      status: 'UNKNOWN_SLOT',
      isComplete: isMosaicPuzzleComplete(puzzle, placements),
      message: '先从下面小木盒挑一块积木，再点画板上的虚线轮廓哦！',
    };
  }

  if (placements[slotId]) {
    return {
      placed: false,
      placements: { ...placements },
      history: [...history],
      status: 'SLOT_OCCUPIED',
      isComplete: isMosaicPuzzleComplete(puzzle, placements),
      message: '这一格已经拼好积木啦，点它一下可以取回小木盒哦！',
    };
  }

  if (piece.kind !== slot.kind) {
    return {
      placed: false,
      placements: { ...placements },
      history: [...history],
      status: 'WRONG_SHAPE',
      isComplete: isMosaicPuzzleComplete(puzzle, placements),
      message: '这块积木的形状和这个影子轮廓不太一样，试试别的虚线轮廓或换一块积木吧！',
    };
  }

  const rotationMatches = doesPieceRotationMatchSlot(slot, pieceRotation);
  if (!rotationMatches) {
    return {
      placed: false,
      placements: { ...placements },
      history: [...history],
      status: 'NEEDS_ROTATION',
      isComplete: isMosaicPuzzleComplete(puzzle, placements),
      message: '快拼好啦，点转一转换个方向试试',
    };
  }

  const nextPlacements: Record<string, MosaicPlacementRecord> = { ...placements };
  // Remove piece if it had been placed in another slot previously
  for (const [existingSlotId, rec] of Object.entries(nextPlacements)) {
    if (rec.pieceId === pieceId) {
      delete nextPlacements[existingSlotId];
    }
  }
  nextPlacements[slotId] = {
    pieceId: piece.id,
    kind: piece.kind,
    rotation: pieceRotation,
  };

  const nextHistory = [...history, { placements: { ...placements } }];
  const isComplete = isMosaicPuzzleComplete(puzzle, nextPlacements);

  return {
    placed: true,
    placements: nextPlacements,
    history: nextHistory,
    status: 'MATCHED',
    isComplete,
    message: isComplete ? puzzle.completionSpoken : `嗒！${slot.label}刚刚好嵌进去啦！`,
  };
}

export function removeMosaicPlacement(
  placements: Readonly<Record<string, MosaicPlacementRecord>>,
  history: ReadonlyArray<MosaicHistoryEntry>,
  slotId: string
): {
  placements: Record<string, MosaicPlacementRecord>;
  history: MosaicHistoryEntry[];
  removed: boolean;
} {
  if (!placements[slotId]) {
    return { placements: { ...placements }, history: [...history], removed: false };
  }
  const nextPlacements = { ...placements };
  delete nextPlacements[slotId];
  return {
    placements: nextPlacements,
    history: [...history, { placements: { ...placements } }],
    removed: true,
  };
}

export function undoMosaicPlacement(
  placements: Readonly<Record<string, MosaicPlacementRecord>>,
  history: ReadonlyArray<MosaicHistoryEntry>
): {
  placements: Record<string, MosaicPlacementRecord>;
  history: MosaicHistoryEntry[];
  undone: boolean;
} {
  if (history.length === 0) {
    return { placements: { ...placements }, history: [], undone: false };
  }
  const prev = history[history.length - 1];
  return {
    placements: { ...prev.placements },
    history: history.slice(0, -1),
    undone: true,
  };
}
