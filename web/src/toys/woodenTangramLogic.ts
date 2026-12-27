export type TangramShapeKind =
  | 'right_tri'
  | 'equil_tri'
  | 'square'
  | 'rect'
  | 'rhombus'
  | 'trapezoid'
  | 'hexagon'
  | 'semicircle'
  | 'circle'
  | 'star';

export const SHAPE_NAMES_VI: Record<TangramShapeKind, string> = {
  right_tri: 'Hình tam giác',
  equil_tri: 'Hình tam giác',
  square: 'Hình vuông',
  rect: 'Hình chữ nhật',
  rhombus: 'Hình thoi',
  trapezoid: 'Hình thang',
  hexagon: 'Hình lục giác',
  semicircle: 'Nửa hình tròn',
  circle: 'Hình tròn',
  star: 'Ngôi sao gỗ',
};

export const SHAPE_VOICE_IDS: Record<TangramShapeKind, string> = {
  right_tri: 'shape_triangle',
  equil_tri: 'shape_triangle',
  square: 'shape_square',
  rect: 'shape_rect',
  rhombus: 'shape_rhombus',
  trapezoid: 'shape_trapezoid',
  hexagon: 'shape_hexagon',
  semicircle: 'shape_semicircle',
  circle: 'shape_circle',
  star: 'shape_star',
};

export interface Vec2 {
  x: number;
  y: number;
}

/**
 * Canonical local vertices for every geometric wooden tile (used for rendering,
 * inlay cutouts, and hit-testing so visuals and bounds match 100%).
 */
export function getShapeLocalVertices(shape: TangramShapeKind, scale = 1): Vec2[] {
  const s = scale;
  switch (shape) {
    case 'right_tri':
      return [
        { x: 0, y: -42 * s },
        { x: 84 * s, y: 42 * s },
        { x: -84 * s, y: 42 * s },
      ];
    case 'equil_tri':
      return [
        { x: 0, y: -52 * s },
        { x: 60 * s, y: 52 * s },
        { x: -60 * s, y: 52 * s },
      ];
    case 'square':
      return [
        { x: -42 * s, y: -42 * s },
        { x: 42 * s, y: -42 * s },
        { x: 42 * s, y: 42 * s },
        { x: -42 * s, y: 42 * s },
      ];
    case 'rect':
      return [
        { x: -60 * s, y: -34 * s },
        { x: 60 * s, y: -34 * s },
        { x: 60 * s, y: 34 * s },
        { x: -60 * s, y: 34 * s },
      ];
    case 'rhombus':
      return [
        { x: 0, y: -64 * s },
        { x: 44 * s, y: 0 },
        { x: 0, y: 64 * s },
        { x: -44 * s, y: 0 },
      ];
    case 'trapezoid':
      return [
        { x: -46 * s, y: -38 * s },
        { x: 46 * s, y: -38 * s },
        { x: 86 * s, y: 38 * s },
        { x: -86 * s, y: 38 * s },
      ];
    case 'hexagon': {
      const pts: Vec2[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        pts.push({ x: Math.cos(a) * 56 * s, y: Math.sin(a) * 56 * s });
      }
      return pts;
    }
    case 'semicircle': {
      const pts: Vec2[] = [];
      const steps = 13;
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI + (Math.PI * i) / steps;
        pts.push({ x: Math.cos(a) * 60 * s, y: 24 * s + Math.sin(a) * 60 * s });
      }
      return pts;
    }
    case 'circle': {
      const pts: Vec2[] = [];
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        pts.push({ x: Math.cos(a) * 38 * s, y: Math.sin(a) * 38 * s });
      }
      return pts;
    }
    case 'star': {
      const pts: Vec2[] = [];
      for (let i = 0; i < 10; i++) {
        const rad = (i % 2 === 0 ? 40 : 19) * s;
        const a = (Math.PI * i) / 5 - Math.PI / 2;
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      return pts;
    }
  }
}

export function getShapeRadius(shape: TangramShapeKind, scale = 1): number {
  switch (shape) {
    case 'right_tri':
      return 62 * scale;
    case 'equil_tri':
      return 56 * scale;
    case 'square':
      return 48 * scale;
    case 'rect':
      return 56 * scale;
    case 'rhombus':
      return 56 * scale;
    case 'trapezoid':
      return 68 * scale;
    case 'hexagon':
      return 56 * scale;
    case 'semicircle':
      return 50 * scale;
    case 'circle':
      return 38 * scale;
    case 'star':
      return 40 * scale;
  }
}

export interface TangramSlotBlueprint {
  shape: TangramShapeKind;
  dx: number;
  dy: number;
  scale: number;
  rot: number;
  color: string;
}

export interface TangramPuzzleBlueprint {
  id:
    | 'fish'
    | 'boat'
    | 'rocket'
    | 'house'
    | 'butterfly'
    | 'dino'
    | 'cat'
    | 'duck';
  label: string;
  voiceId: string;
  slots: TangramSlotBlueprint[];
}

export const TANGRAM_PUZZLES: TangramPuzzleBlueprint[] = [
  {
    id: 'fish',
    label: 'Cá Vàng Bơi',
    voiceId: 'tangram_fish',
    slots: [
      { shape: 'right_tri', dx: -34, dy: 0, scale: 0.7, rot: -Math.PI / 2, color: '#DC7558' },
      { shape: 'right_tri', dx: 34, dy: 0, scale: 0.7, rot: Math.PI / 2, color: '#F29E52' },
      { shape: 'equil_tri', dx: 0, dy: -94, scale: 0.56, rot: 0, color: '#F2C14E' },
      { shape: 'equil_tri', dx: 0, dy: 94, scale: 0.56, rot: Math.PI, color: '#F2C14E' },
      { shape: 'right_tri', dx: 96, dy: 0, scale: 0.54, rot: -Math.PI / 2, color: '#6798C1' },
    ],
  },
  {
    id: 'boat',
    label: 'Thuyền Buồm',
    voiceId: 'tangram_boat',
    slots: [
      { shape: 'trapezoid', dx: 4, dy: 92, scale: 1.24, rot: Math.PI, color: '#DC7558' },
      { shape: 'equil_tri', dx: -38, dy: -22, scale: 1.1, rot: 0, color: '#FBF7F0' },
      { shape: 'equil_tri', dx: 70, dy: -6, scale: 0.8, rot: 0, color: '#6798C1' },
      { shape: 'rhombus', dx: -8, dy: -102, scale: 0.42, rot: Math.PI / 2, color: '#7CAE95' },
      { shape: 'circle', dx: -154, dy: -94, scale: 0.82, rot: 0, color: '#F2C14E' },
    ],
  },
  {
    id: 'rocket',
    label: 'Tên Lửa Vũ Trụ',
    voiceId: 'tangram_rocket',
    slots: [
      { shape: 'equil_tri', dx: 0, dy: -124, scale: 0.88, rot: 0, color: '#DC7558' },
      { shape: 'square', dx: 0, dy: -24, scale: 1.18, rot: 0, color: '#EFE6D5' },
      { shape: 'square', dx: 0, dy: 80, scale: 1.18, rot: 0, color: '#6798C1' },
      { shape: 'trapezoid', dx: 0, dy: 156, scale: 0.56, rot: 0, color: '#F2C14E' },
      { shape: 'equil_tri', dx: -95, dy: 96, scale: 0.64, rot: 0, color: '#D97278' },
      { shape: 'equil_tri', dx: 95, dy: 96, scale: 0.64, rot: 0, color: '#D97278' },
    ],
  },
  {
    id: 'house',
    label: 'Ngôi Nhà Ấm',
    voiceId: 'tangram_house',
    slots: [
      { shape: 'equil_tri', dx: -30, dy: -74, scale: 1.46, rot: 0, color: '#DC7558' },
      { shape: 'rect', dx: -30, dy: 54, scale: 1.32, rot: 0, color: '#F2C14E' },
      { shape: 'trapezoid', dx: -30, dy: 144, scale: 1.04, rot: 0, color: '#C39058' },
      { shape: 'equil_tri', dx: 134, dy: 22, scale: 0.9, rot: 0, color: '#7CAE95' },
      { shape: 'square', dx: 134, dy: 100, scale: 0.58, rot: 0, color: '#9A693E' },
    ],
  },
  {
    id: 'butterfly',
    label: 'Bướm Mùa Xuân',
    voiceId: 'tangram_butterfly',
    slots: [
      { shape: 'rhombus', dx: 0, dy: 4, scale: 1.0, rot: 0, color: '#9A693E' },
      { shape: 'hexagon', dx: -104, dy: -46, scale: 1.02, rot: 0, color: '#9B89C0' },
      { shape: 'hexagon', dx: 104, dy: -46, scale: 1.02, rot: 0, color: '#9B89C0' },
      { shape: 'circle', dx: -92, dy: 66, scale: 1.1, rot: 0, color: '#F2C14E' },
      { shape: 'circle', dx: 92, dy: 66, scale: 1.1, rot: 0, color: '#F2C14E' },
    ],
  },
  {
    id: 'dino',
    label: 'Khủng Long Con',
    voiceId: 'tangram_dino',
    slots: [
      { shape: 'hexagon', dx: -8, dy: 32, scale: 1.22, rot: 0, color: '#7CAE95' },
      { shape: 'square', dx: 54, dy: -58, scale: 0.7, rot: 0, color: '#5FA8A3' },
      { shape: 'semicircle', dx: 80, dy: -108, scale: 0.76, rot: 0, color: '#7CAE95' },
      { shape: 'equil_tri', dx: -124, dy: 34, scale: 0.82, rot: -Math.PI / 2, color: '#F2C14E' },
      { shape: 'square', dx: 26, dy: 120, scale: 0.56, rot: 0, color: '#517E68' },
      { shape: 'square', dx: -42, dy: 120, scale: 0.56, rot: 0, color: '#517E68' },
    ],
  },
  {
    id: 'cat',
    label: 'Mèo Con & Len',
    voiceId: 'tangram_cat',
    slots: [
      { shape: 'hexagon', dx: 0, dy: -34, scale: 1.02, rot: 0, color: '#F29E52' },
      { shape: 'equil_tri', dx: -36, dy: -110, scale: 0.5, rot: 0, color: '#DC7558' },
      { shape: 'equil_tri', dx: 36, dy: -110, scale: 0.5, rot: 0, color: '#DC7558' },
      { shape: 'trapezoid', dx: 0, dy: 62, scale: 1.02, rot: 0, color: '#6798C1' },
      { shape: 'rhombus', dx: 126, dy: 48, scale: 0.82, rot: Math.PI / 5, color: '#F29E52' },
      { shape: 'circle', dx: -134, dy: 72, scale: 0.82, rot: 0, color: '#D97278' },
    ],
  },
  {
    id: 'duck',
    label: 'Vịt Vàng Bơi Hồ',
    voiceId: 'tangram_duck',
    slots: [
      { shape: 'trapezoid', dx: 12, dy: 68, scale: 1.15, rot: Math.PI, color: '#F2C14E' },
      { shape: 'semicircle', dx: 40, dy: -1, scale: 0.88, rot: 0, color: '#F29E52' },
      { shape: 'square', dx: -54, dy: -8, scale: 0.64, rot: 0, color: '#F2C14E' },
      { shape: 'circle', dx: -56, dy: -72, scale: 0.88, rot: 0, color: '#F2C14E' },
      { shape: 'equil_tri', dx: -114, dy: -72, scale: 0.46, rot: -Math.PI / 2, color: '#DC7558' },
    ],
  },
];

export interface TangramSlotState {
  index: number;
  shape: TangramShapeKind;
  x: number;
  y: number;
  scale: number;
  rot: number;
  color: string;
  filledByUid: number | null;
}

export interface TangramPieceState {
  uid: number;
  shape: TangramShapeKind;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  scale: number;
  trayScale: number;
  rot: number;
  color: string;
  placedSlotIndex: number | null;
}

export interface TangramPuzzleState {
  puzzleIndex: number;
  blueprint: TangramPuzzleBlueprint;
  boardCenterX: number;
  boardCenterY: number;
  slots: TangramSlotState[];
  pieces: TangramPieceState[];
  colorHint: boolean;
  completed: boolean;
  completedTime: number;
  joyBounce: number;
}

const TRAY_COLS = [204, 336] as const;
const TRAY_ROWS = [234, 378, 520] as const;
const SNAP_DIST = 68;

export function createTangramPuzzleState(
  puzzleIndex: number,
  boardCenterX = 800,
  boardCenterY = 392
): TangramPuzzleState {
  const norm =
    ((puzzleIndex % TANGRAM_PUZZLES.length) + TANGRAM_PUZZLES.length) %
    TANGRAM_PUZZLES.length;
  const blueprint = TANGRAM_PUZZLES[norm];

  const slots: TangramSlotState[] = blueprint.slots.map((s, index) => ({
    index,
    shape: s.shape,
    x: boardCenterX + s.dx,
    y: boardCenterY + s.dy,
    scale: s.scale,
    rot: s.rot,
    color: s.color,
    filledByUid: null,
  }));

  // Shuffle tray order deterministically so it feels like picking from a real wooden tray
  const order = blueprint.slots.map((_, i) => i);
  if (order.length >= 3) {
    const tmp = order[0];
    order[0] = order[order.length - 1];
    order[order.length - 1] = tmp;
  }

  const pieces: TangramPieceState[] = order.map((slotIdx, posIdx) => {
    const s = blueprint.slots[slotIdx];
    const col = posIdx % 2;
    const row = Math.floor(posIdx / 2) % 3;
    const homeX = TRAY_COLS[col];
    const homeY = TRAY_ROWS[row];
    const verts = getShapeLocalVertices(s.shape, s.scale);
    let maxR = 1;
    for (const v of verts) {
      const d = Math.hypot(v.x, v.y);
      if (d > maxR) maxR = d;
    }
    const trayScale = maxR > 48 ? (s.scale * 48) / maxR : s.scale;
    const initRot = s.rot + (posIdx % 3 === 1 ? Math.PI / 4 : posIdx % 3 === 2 ? -Math.PI / 4 : 0);

    return {
      uid: slotIdx + 1,
      shape: s.shape,
      x: homeX,
      y: homeY,
      homeX,
      homeY,
      scale: s.scale,
      trayScale,
      rot: initRot,
      color: s.color,
      placedSlotIndex: null,
    };
  });

  return {
    puzzleIndex: norm,
    blueprint,
    boardCenterX,
    boardCenterY,
    slots,
    pieces,
    colorHint: true,
    completed: false,
    completedTime: 0,
    joyBounce: 0,
  };
}

export function rotateTangramPiece(
  state: TangramPuzzleState,
  pieceUid: number,
  stepRad = Math.PI / 4
): void {
  const piece = state.pieces.find((p) => p.uid === pieceUid);
  if (!piece || piece.placedSlotIndex !== null) return;
  piece.rot += stepRad;
}

export function trySnapTangramPiece(
  state: TangramPuzzleState,
  pieceUid: number,
  dropX: number,
  dropY: number
): { snapped: boolean; slotIndex: number; completedNow: boolean } {
  const piece = state.pieces.find((p) => p.uid === pieceUid);
  if (!piece || piece.placedSlotIndex !== null) {
    return { snapped: false, slotIndex: -1, completedNow: false };
  }

  let bestSlot: TangramSlotState | null = null;
  let bestDist = SNAP_DIST;

  for (const slot of state.slots) {
    if (slot.filledByUid !== null) continue;
    if (slot.shape !== piece.shape) continue;
    if (Math.abs(slot.scale - piece.scale) > 0.08) continue;
    const d = Math.hypot(dropX - slot.x, dropY - slot.y);
    if (d <= bestDist) {
      bestDist = d;
      bestSlot = slot;
    }
  }

  if (bestSlot) {
    bestSlot.filledByUid = piece.uid;
    piece.placedSlotIndex = bestSlot.index;
    piece.x = bestSlot.x;
    piece.y = bestSlot.y;
    piece.rot = bestSlot.rot;

    const allDone = state.slots.every((s) => s.filledByUid !== null);
    const completedNow = allDone && !state.completed;
    if (completedNow) {
      state.completed = true;
      state.completedTime = 0;
      state.joyBounce = 1;
    }
    return { snapped: true, slotIndex: bestSlot.index, completedNow };
  }

  // Montessori self-correction: gently return unmatched tile to its tray slot
  piece.x = piece.homeX;
  piece.y = piece.homeY;
  return { snapped: false, slotIndex: -1, completedNow: false };
}

export function stepTangramPuzzle(state: TangramPuzzleState, dt: number): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  if (state.completed) {
    state.completedTime += safeDt;
  }
  state.joyBounce = Math.max(0, state.joyBounce - safeDt * 2.8);
}

// ===== Mode 2: Montessori Mirror & Mandala Symmetry Pegboard =====

export type SymmetryMode = 'free' | 'mirror2' | 'mandala4';

export const SYMMETRY_COLS = 11;
export const SYMMETRY_ROWS = 9;
export const SYMMETRY_SHAPES: TangramShapeKind[] = [
  'circle',
  'square',
  'equil_tri',
  'rhombus',
  'hexagon',
  'star',
];

export const SYMMETRY_COLORS = [
  '#DC7558',
  '#F2C14E',
  '#7CAE95',
  '#6798C1',
  '#9B89C0',
  '#D97278',
] as const;

export interface SymmetryTile {
  shape: TangramShapeKind;
  color: string;
  rot: number;
}

export interface SymmetryBoardState {
  mode: SymmetryMode;
  selectedShape: TangramShapeKind;
  selectedColor: string;
  eraserActive: boolean;
  spinning: boolean;
  spinAngle: number;
  activePresetIndex: number;
  cells: Array<Array<SymmetryTile | null>>;
}

export function createSymmetryBoardState(): SymmetryBoardState {
  const st: SymmetryBoardState = {
    mode: 'mandala4',
    selectedShape: 'hexagon',
    selectedColor: SYMMETRY_COLORS[0],
    eraserActive: false,
    spinning: false,
    spinAngle: 0,
    activePresetIndex: 0,
    cells: Array.from({ length: SYMMETRY_ROWS }, () => Array(SYMMETRY_COLS).fill(null)),
  };
  applySymmetryPreset(st, 0);
  return st;
}

export function getMirroredCoords(
  mode: SymmetryMode,
  col: number,
  row: number,
  rot = 0
): Array<{ col: number; row: number; rot: number }> {
  if (col < 0 || col >= SYMMETRY_COLS || row < 0 || row >= SYMMETRY_ROWS) return [];
  const raw: Array<{ col: number; row: number; rot: number }> = [{ col, row, rot }];
  if (mode === 'mirror2' || mode === 'mandala4') {
    raw.push({ col: SYMMETRY_COLS - 1 - col, row, rot: -rot });
  }
  if (mode === 'mandala4') {
    raw.push({ col, row: SYMMETRY_ROWS - 1 - row, rot: Math.PI - rot });
    raw.push({ col: SYMMETRY_COLS - 1 - col, row: SYMMETRY_ROWS - 1 - row, rot: Math.PI + rot });
  }

  const seen = new Set<string>();
  const out: Array<{ col: number; row: number; rot: number }> = [];
  for (const item of raw) {
    const key = `${item.col},${item.row}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

export function placeSymmetryTile(state: SymmetryBoardState, col: number, row: number): number {
  const targets = getMirroredCoords(state.mode, col, row, 0);
  let changed = 0;
  for (const t of targets) {
    const cur = state.cells[t.row][t.col];
    if (!cur || cur.shape !== state.selectedShape || cur.color !== state.selectedColor) {
      state.cells[t.row][t.col] = {
        shape: state.selectedShape,
        color: state.selectedColor,
        rot: t.rot,
      };
      changed++;
    }
  }
  return changed;
}

export function eraseSymmetryTile(state: SymmetryBoardState, col: number, row: number): number {
  const targets = getMirroredCoords(state.mode, col, row, 0);
  let changed = 0;
  for (const t of targets) {
    if (state.cells[t.row][t.col] !== null) {
      state.cells[t.row][t.col] = null;
      changed++;
    }
  }
  return changed;
}

export function clearSymmetryBoard(state: SymmetryBoardState): void {
  for (let r = 0; r < SYMMETRY_ROWS; r++) {
    for (let c = 0; c < SYMMETRY_COLS; c++) {
      state.cells[r][c] = null;
    }
  }
}

export function applySymmetryPreset(state: SymmetryBoardState, presetIndex: number): void {
  clearSymmetryBoard(state);
  const norm = ((presetIndex % 3) + 3) % 3;
  state.activePresetIndex = norm;

  const set = (c: number, r: number, shape: TangramShapeKind, color: string) => {
    const targets = getMirroredCoords('mandala4', c, r, 0);
    for (const t of targets) {
      state.cells[t.row][t.col] = { shape, color, rot: t.rot };
    }
  };

  if (norm === 0) {
    // Blooming Sun-Flower Mandala
    set(5, 4, 'star', '#F2C14E');
    set(4, 4, 'hexagon', '#DC7558');
    set(5, 3, 'hexagon', '#DC7558');
    set(3, 4, 'circle', '#F2C14E');
    set(5, 2, 'circle', '#F2C14E');
    set(4, 3, 'rhombus', '#7CAE95');
    set(3, 3, 'star', '#6798C1');
    set(2, 4, 'equil_tri', '#9B89C0');
    set(5, 1, 'equil_tri', '#9B89C0');
  } else if (norm === 1) {
    // Crystal Snowflake Mandala
    set(5, 4, 'hexagon', '#6798C1');
    set(4, 4, 'rhombus', '#7CAE95');
    set(3, 4, 'rhombus', '#6798C1');
    set(2, 4, 'star', '#F2C14E');
    set(5, 3, 'rhombus', '#7CAE95');
    set(5, 2, 'rhombus', '#6798C1');
    set(5, 1, 'star', '#F2C14E');
    set(4, 3, 'circle', '#D97278');
    set(3, 2, 'hexagon', '#9B89C0');
  } else {
    // Joyful Diamond Garden
    set(5, 4, 'circle', '#DC7558');
    set(4, 3, 'square', '#F2C14E');
    set(3, 2, 'star', '#D97278');
    set(5, 2, 'hexagon', '#7CAE95');
    set(3, 4, 'hexagon', '#7CAE95');
    set(2, 3, 'circle', '#6798C1');
    set(4, 1, 'circle', '#6798C1');
    set(1, 4, 'star', '#9B89C0');
  }
}

export function stepSymmetryBoard(state: SymmetryBoardState, dt: number): void {
  if (state.spinning) {
    state.spinAngle += Math.min(0.05, Math.max(0.001, dt)) * 0.45;
  }
}
