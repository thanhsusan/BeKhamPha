import { WORD_PUZZLES, type WordPuzzle } from '../data/vietnameseLetters';

export interface ScaleBlock {
  uid: number;
  value: number; // 1..10
  side: 'left' | 'right';
}

export interface BalanceScaleState {
  left: ScaleBlock[];
  right: ScaleBlock[];
  angle: number; // radians
  angularVel: number;
  celebratedBalance: boolean;
  nextUid: number;
}

export function createBalanceScaleState(): BalanceScaleState {
  return {
    left: [{ uid: 1, value: 3, side: 'left' }],
    right: [],
    angle: -0.18,
    angularVel: 0,
    celebratedBalance: false,
    nextUid: 2,
  };
}

export function getScaleSums(state: BalanceScaleState): {
  leftSum: number;
  rightSum: number;
  balanced: boolean;
} {
  const leftSum = state.left.reduce((acc, b) => acc + b.value, 0);
  const rightSum = state.right.reduce((acc, b) => acc + b.value, 0);
  return {
    leftSum,
    rightSum,
    balanced: leftSum > 0 && rightSum > 0 && leftSum === rightSum,
  };
}

export function addScaleBlock(
  state: BalanceScaleState,
  side: 'left' | 'right',
  value: number
): boolean {
  const v = Math.max(1, Math.min(10, Math.round(value)));
  const pan = side === 'left' ? state.left : state.right;
  if (pan.length >= 6) return false;
  pan.push({ uid: state.nextUid++, value: v, side });
  state.celebratedBalance = false;
  return true;
}

export function removeScaleBlock(state: BalanceScaleState, uid: number): ScaleBlock | null {
  for (const side of ['left', 'right'] as const) {
    const pan = state[side];
    const idx = pan.findIndex((b) => b.uid === uid);
    if (idx !== -1) {
      const [removed] = pan.splice(idx, 1);
      state.celebratedBalance = false;
      return removed;
    }
  }
  return null;
}

export function clearScale(state: BalanceScaleState): void {
  state.left = [];
  state.right = [];
  state.celebratedBalance = false;
}

/**
 * Steps the damped spring balance beam.
 * Fires `justBalanced = true` EXACTLY ONCE per balanced configuration (no spam loops!).
 */
export function stepBalanceScale(state: BalanceScaleState, dt: number): {
  balanced: boolean;
  justBalanced: boolean;
} {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const { leftSum, rightSum, balanced } = getScaleSums(state);
  if (!balanced) {
    state.celebratedBalance = false;
  }

  const diff = rightSum - leftSum; // positive tilts right pan down
  const targetAngle = Math.max(-0.34, Math.min(0.34, diff * 0.065));

  const stiffness = 36;
  const damping = 5.8;
  const accel = (targetAngle - state.angle) * stiffness - state.angularVel * damping;
  state.angularVel += accel * safeDt;
  state.angle += state.angularVel * safeDt;

  let justBalanced = false;
  if (
    balanced &&
    !state.celebratedBalance &&
    Math.abs(state.angle) < 0.035 &&
    Math.abs(state.angularVel) < 0.25
  ) {
    state.celebratedBalance = true;
    justBalanced = true;
  }

  return { balanced, justBalanced };
}

/**
 * Projects a pointer position onto a stroke polyline continuously so even 2-point straight
 * segments (like A, I, L, T, V, X) fill smoothly pixel-by-pixel!
 */
export function computeProjectedStrokeProgress(
  stroke: Array<[number, number]>,
  normX: number,
  normY: number,
  currentProgress: number,
  hitRadiusNorm = 0.17
): { nextProgress: number; advanced: boolean; tipX: number; tipY: number } {
  if (stroke.length < 2) {
    return { nextProgress: 1, advanced: false, tipX: normX, tipY: normY };
  }

  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < stroke.length - 1; i++) {
    const len = Math.hypot(stroke[i + 1][0] - stroke[i][0], stroke[i + 1][1] - stroke[i][1]);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen < 1e-4) {
    return { nextProgress: 1, advanced: false, tipX: stroke[0][0], tipY: stroke[0][1] };
  }

  const curDist = Math.max(0, Math.min(1, currentProgress)) * totalLen;
  let bestProg = currentProgress;
  let bestX = stroke[0][0];
  let bestY = stroke[0][1];
  let accDist = 0;

  for (let i = 0; i < stroke.length - 1; i++) {
    const [ax, ay] = stroke[i];
    const [bx, by] = stroke[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const segLen = segLens[i];
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((normX - ax) * dx + (normY - ay) * dy) / lenSq)) : 0;
    const px = ax + dx * t;
    const py = ay + dy * t;
    const distToSeg = Math.hypot(normX - px, normY - py);
    const candidateDist = accDist + t * segLen;
    const candidateProg = candidateDist / totalLen;

    // Allow smooth forward progression without skipping disconnected portions of the stroke
    if (
      distToSeg <= hitRadiusNorm &&
      candidateDist >= curDist - 0.14 * totalLen &&
      candidateDist <= curDist + Math.max(0.28 * totalLen, segLen + 0.08 * totalLen) &&
      candidateProg > bestProg
    ) {
      bestProg = candidateProg >= 0.9 ? 1 : candidateProg;
      bestX = px;
      bestY = py;
    }
    accDist += segLen;
  }

  return {
    nextProgress: bestProg,
    advanced: bestProg > currentProgress + 0.01,
    tipX: bestX,
    tipY: bestY,
  };
}

export interface WordSlotTile {
  uid: number;
  letter: string;
  trayX: number;
  trayY: number;
  placedSlotIndex: number | null;
}

export interface WordBoardState {
  puzzleIndex: number;
  puzzle: WordPuzzle;
  placed: Array<string | null>;
  tiles: WordSlotTile[];
  completed: boolean;
}

export function createWordBoardState(puzzleIndex = 0): WordBoardState {
  const idx = ((puzzleIndex % WORD_PUZZLES.length) + WORD_PUZZLES.length) % WORD_PUZZLES.length;
  const puzzle = WORD_PUZZLES[idx];
  const letters = [...puzzle.letters];
  const pool = ['A', 'O', 'M', 'C', 'N', 'T', 'B', 'E'];
  const extra = pool.find((ch) => !letters.includes(ch)) ?? 'A';
  letters.push(extra);

  for (let i = letters.length - 1; i > 0; i--) {
    const j = (i + idx + 1) % (i + 1);
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }

  const startX = 640 - ((letters.length - 1) * 116) * 0.5;
  const tiles: WordSlotTile[] = letters.map((ch, i) => ({
    uid: i + 1,
    letter: ch,
    trayX: startX + i * 116,
    trayY: 546,
    placedSlotIndex: null,
  }));

  return {
    puzzleIndex: idx,
    puzzle,
    placed: puzzle.letters.map(() => null),
    tiles,
    completed: false,
  };
}

export function tryPlaceWordTile(
  state: WordBoardState,
  tileUid: number,
  slotIndex: number
): { accepted: boolean; completedNow: boolean } {
  if (slotIndex < 0 || slotIndex >= state.puzzle.letters.length) {
    return { accepted: false, completedNow: false };
  }
  const tile = state.tiles.find((t) => t.uid === tileUid);
  if (!tile || tile.placedSlotIndex !== null || state.placed[slotIndex] !== null) {
    return { accepted: false, completedNow: false };
  }
  if (tile.letter !== state.puzzle.letters[slotIndex]) {
    return { accepted: false, completedNow: false };
  }
  tile.placedSlotIndex = slotIndex;
  state.placed[slotIndex] = tile.letter;
  const wasCompleted = state.completed;
  state.completed = state.placed.every((ch) => ch !== null);
  return { accepted: true, completedNow: state.completed && !wasCompleted };
}
