export type SurpriseKind = 'duck' | 'bear' | 'star' | 'flower' | 'bee' | 'rocket';

const SURPRISES: SurpriseKind[] = ['duck', 'bear', 'star', 'flower', 'bee', 'rocket'];
const DOOR_FRIENDS: Array<'bibo' | 'cat' | 'bear'> = ['bibo', 'cat', 'bear'];

export const ABACUS_GAP = 0.125;
export const ABACUS_MIN_X = 0.06;
export const ABACUS_MAX_X = 0.94;

export interface BusyBoardState {
  switches: [boolean, boolean, boolean]; // Red, Yellow, Blue
  crankAngle: number;
  crankVel: number;
  gearAngles: [number, number, number];
  birdPop: number;
  birdTimer: number;
  abacusBeadX: [number[], number[]]; // 5 physical beads per row in normalized 0..1 rail coordinates
  abacusRow1Right: number; // derived 0..5 count
  abacusRow2Right: number; // derived 0..5 count
  zipperProgress: number; // 0 (closed) .. 1 (open)
  surpriseIndex: number;
  latchOpen: boolean;
  latchShake: number;
  doorOpen: number; // 0..1
  doorTargetOpen: boolean;
  doorFriendIndex: number;
  dialStep: number; // 0..11
  bellRing: number;
  sliderProgress: number; // 0..1
  lastXylophoneBar: number;
  malletTimer: number;
}

function makeBeadRow(rightCount: number): number[] {
  const rCount = Math.max(0, Math.min(5, Math.round(rightCount)));
  const lCount = 5 - rCount;
  const arr: number[] = [];
  for (let i = 0; i < lCount; i++) {
    arr.push(ABACUS_MIN_X + i * ABACUS_GAP);
  }
  for (let j = 0; j < rCount; j++) {
    arr.push(ABACUS_MAX_X - (rCount - 1 - j) * ABACUS_GAP);
  }
  return arr;
}

function syncAbacusCounts(state: BusyBoardState): void {
  state.abacusRow1Right = state.abacusBeadX[0].filter((x) => x >= 0.5).length;
  state.abacusRow2Right = state.abacusBeadX[1].filter((x) => x >= 0.5).length;
}

export function createBusyBoardState(): BusyBoardState {
  return {
    switches: [true, false, false],
    crankAngle: 0,
    crankVel: 0,
    gearAngles: [0, 0.25, 0.12],
    birdPop: 0,
    birdTimer: 0,
    abacusBeadX: [makeBeadRow(2), makeBeadRow(1)],
    abacusRow1Right: 2,
    abacusRow2Right: 1,
    zipperProgress: 0,
    surpriseIndex: 0,
    latchOpen: false,
    latchShake: 0,
    doorOpen: 0,
    doorTargetOpen: false,
    doorFriendIndex: 0,
    dialStep: 0,
    bellRing: 0,
    sliderProgress: 0.15,
    lastXylophoneBar: -1,
    malletTimer: 0,
  };
}

export function getBlendedBulbColor(switches: [boolean, boolean, boolean]): {
  hex: string;
  lit: boolean;
  label: string;
} {
  const [r, y, b] = switches;
  if (!r && !y && !b) return { hex: '#DDD5C7', lit: false, label: 'Tắt đèn' };
  if (r && y && b) return { hex: '#FFF7DF', lit: true, label: 'Trắng ấm' };
  if (r && y) return { hex: '#F2954E', lit: true, label: 'Màu cam' };
  if (y && b) return { hex: '#7FBC8C', lit: true, label: 'Xanh lá' };
  if (r && b) return { hex: '#A588C5', lit: true, label: 'Màu tím' };
  if (r) return { hex: '#E07A5F', lit: true, label: 'Màu đỏ' };
  if (y) return { hex: '#F2C14E', lit: true, label: 'Màu vàng' };
  return { hex: '#6D9DC5', lit: true, label: 'Xanh lam' };
}

export function toggleBusySwitch(state: BusyBoardState, index: 0 | 1 | 2): boolean {
  state.switches[index] = !state.switches[index];
  return state.switches[index];
}

/**
 * Turns the physically meshing 3-gear train:
 * Gear 0 (12 teeth, driver) drives Gear 1 (9 teeth) AND Gear 2 (8 teeth).
 * Both driven gears rotate OPPOSITE to Gear 0 per real external spur-gear mechanics!
 */
export function rotateBusyGears(state: BusyBoardState, deltaAngle: number): boolean {
  const prevRev = Math.floor(Math.abs(state.crankAngle) / (Math.PI * 2));
  state.crankAngle += deltaAngle;
  state.gearAngles[0] = state.crankAngle;
  state.gearAngles[1] = -state.crankAngle * (12 / 9) + 0.25;
  state.gearAngles[2] = -state.crankAngle * (12 / 8) + 0.12;
  const nextRev = Math.floor(Math.abs(state.crankAngle) / (Math.PI * 2));
  if (nextRev > prevRev) {
    state.birdTimer = 2.2;
    return true;
  }
  return false;
}

export function getAbacusTotal(state: BusyBoardState): number {
  syncAbacusCounts(state);
  return state.abacusRow1Right + state.abacusRow2Right;
}

/**
 * Moves a single wooden abacus bead directly to targetX (0..1) following the child's finger,
 * pushing neighboring beads realistically along the brass rod without overlapping!
 */
export function dragAbacusBead(
  state: BusyBoardState,
  row: 1 | 2,
  beadIndex: number,
  targetX01: number
): number {
  const arr = state.abacusBeadX[row === 1 ? 0 : 1];
  const idx = Math.max(0, Math.min(4, beadIndex));
  const minBound = ABACUS_MIN_X + idx * ABACUS_GAP;
  const maxBound = ABACUS_MAX_X - (4 - idx) * ABACUS_GAP;
  arr[idx] = Math.max(minBound, Math.min(maxBound, targetX01));

  // Push neighbors to the right
  for (let k = idx + 1; k < 5; k++) {
    if (arr[k] < arr[k - 1] + ABACUS_GAP) {
      arr[k] = arr[k - 1] + ABACUS_GAP;
    }
  }
  // Push neighbors to the left
  for (let k = idx - 1; k >= 0; k--) {
    if (arr[k] > arr[k + 1] - ABACUS_GAP) {
      arr[k] = arr[k + 1] - ABACUS_GAP;
    }
  }
  syncAbacusCounts(state);
  return state.abacusRow1Right + state.abacusRow2Right;
}

export function setAbacusRow(state: BusyBoardState, row: 1 | 2, countRight: number): number {
  state.abacusBeadX[row === 1 ? 0 : 1] = makeBeadRow(countRight);
  syncAbacusCounts(state);
  return state.abacusRow1Right + state.abacusRow2Right;
}

export function setZipperProgress(
  state: BusyBoardState,
  progress01: number
): { toothIndex: number; changedTooth: boolean } {
  const prevOpen = state.zipperProgress >= 0.8;
  const prevTooth = Math.floor(state.zipperProgress * 12);
  const clamped = Math.max(0, Math.min(1, progress01));
  state.zipperProgress = clamped;
  const nextTooth = Math.floor(clamped * 12);
  if (prevOpen && clamped <= 0.08) {
    state.surpriseIndex = (state.surpriseIndex + 1) % SURPRISES.length;
  }
  return { toothIndex: nextTooth, changedTooth: nextTooth !== prevTooth };
}

export function getCurrentSurprise(state: BusyBoardState): SurpriseKind {
  return SURPRISES[state.surpriseIndex % SURPRISES.length];
}

export function toggleDoorLatch(state: BusyBoardState): boolean {
  state.latchOpen = !state.latchOpen;
  if (!state.latchOpen) {
    state.doorTargetOpen = false;
  }
  return state.latchOpen;
}

export function toggleSecretDoor(state: BusyBoardState): boolean {
  if (!state.latchOpen) {
    state.latchShake = 1;
    return false;
  }
  state.doorTargetOpen = !state.doorTargetOpen;
  if (state.doorTargetOpen) {
    state.doorFriendIndex = (state.doorFriendIndex + 1) % DOOR_FRIENDS.length;
  }
  return true;
}

export function getDoorFriend(state: BusyBoardState): 'bibo' | 'cat' | 'bear' {
  return DOOR_FRIENDS[state.doorFriendIndex % DOOR_FRIENDS.length];
}

export function setDialStep(state: BusyBoardState, step: number): boolean {
  const norm = ((Math.round(step) % 12) + 12) % 12;
  if (norm === state.dialStep) return false;
  state.dialStep = norm;
  return true;
}

export function stepBusyBoard(state: BusyBoardState, dt: number): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const targetDoor = state.doorTargetOpen ? 1 : 0;
  state.doorOpen += (targetDoor - state.doorOpen) * Math.min(1, safeDt * 9);
  if (Math.abs(state.crankVel) > 0.01) {
    rotateBusyGears(state, state.crankVel * safeDt);
    state.crankVel *= Math.exp(-3.2 * safeDt);
  }
  if (state.latchShake > 0) {
    state.latchShake = Math.max(0, state.latchShake - safeDt * 3.8);
  }
  if (state.birdTimer > 0) {
    state.birdTimer = Math.max(0, state.birdTimer - safeDt);
    state.birdPop = Math.min(1, state.birdPop + safeDt * 6);
  } else {
    state.birdPop = Math.max(0, state.birdPop - safeDt * 4);
  }
  if (state.bellRing > 0) {
    state.bellRing = Math.max(0, state.bellRing - safeDt * 3.5);
  }
  if (state.malletTimer > 0) {
    state.malletTimer = Math.max(0, state.malletTimer - safeDt * 5);
  }
}
