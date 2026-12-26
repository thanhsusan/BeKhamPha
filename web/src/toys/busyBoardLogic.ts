export type SurpriseKind = 'duck' | 'bear' | 'star' | 'flower' | 'bee' | 'rocket';

const SURPRISES: SurpriseKind[] = ['duck', 'bear', 'star', 'flower', 'bee', 'rocket'];
const DOOR_FRIENDS: Array<'bibo' | 'cat' | 'bear'> = ['bibo', 'cat', 'bear'];

export interface BusyBoardState {
  switches: [boolean, boolean, boolean]; // Red, Yellow, Blue
  crankAngle: number;
  gearAngles: [number, number, number];
  birdPop: number;
  birdTimer: number;
  abacusRow1Right: number; // 0..5
  abacusRow2Right: number; // 0..5
  zipperProgress: number; // 0 (closed) .. 1 (open)
  surpriseIndex: number;
  latchOpen: boolean;
  doorOpen: number; // 0..1
  doorTargetOpen: boolean;
  doorFriendIndex: number;
  dialStep: number; // 0..11
  bellRing: number;
  sliderProgress: number; // 0..1
  lastXylophoneBar: number;
}

export function createBusyBoardState(): BusyBoardState {
  return {
    switches: [true, false, false],
    crankAngle: 0,
    gearAngles: [0, 0, 0],
    birdPop: 0,
    birdTimer: 0,
    abacusRow1Right: 2,
    abacusRow2Right: 1,
    zipperProgress: 0,
    surpriseIndex: 0,
    latchOpen: false,
    doorOpen: 0,
    doorTargetOpen: false,
    doorFriendIndex: 0,
    dialStep: 0,
    bellRing: 0,
    sliderProgress: 0.15,
    lastXylophoneBar: -1,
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
 * Turns the linked 3-gear train using physical ratios 1 : -1.4 : +1.8.
 * Returns true if the wooden bird popped out to chirp!
 */
export function rotateBusyGears(state: BusyBoardState, deltaAngle: number): boolean {
  const prevRev = Math.floor(Math.abs(state.crankAngle) / (Math.PI * 2));
  state.crankAngle += deltaAngle;
  state.gearAngles[0] = state.crankAngle;
  state.gearAngles[1] = -state.crankAngle * 1.4;
  state.gearAngles[2] = state.crankAngle * 1.8;
  const nextRev = Math.floor(Math.abs(state.crankAngle) / (Math.PI * 2));
  if (nextRev > prevRev) {
    state.birdTimer = 2.2;
    return true;
  }
  return false;
}

export function getAbacusTotal(state: BusyBoardState): number {
  return state.abacusRow1Right + state.abacusRow2Right;
}

export function setAbacusRow(state: BusyBoardState, row: 1 | 2, countRight: number): number {
  const clamped = Math.max(0, Math.min(5, Math.round(countRight)));
  if (row === 1) state.abacusRow1Right = clamped;
  else state.abacusRow2Right = clamped;
  return getAbacusTotal(state);
}

/**
 * Moves the felt pocket zipper. Closing after opening rotates the hidden surprise.
 */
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

/**
 * Attempts to swing open/close the secret door. Blocked safely while latch is locked.
 */
export function toggleSecretDoor(state: BusyBoardState): boolean {
  if (!state.latchOpen) return false;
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
  state.doorOpen += (targetDoor - state.doorOpen) * Math.min(1, safeDt * 10);
  if (state.birdTimer > 0) {
    state.birdTimer = Math.max(0, state.birdTimer - safeDt);
    state.birdPop = Math.min(1, state.birdPop + safeDt * 6);
  } else {
    state.birdPop = Math.max(0, state.birdPop - safeDt * 4);
  }
  if (state.bellRing > 0) {
    state.bellRing = Math.max(0, state.bellRing - safeDt * 3.5);
  }
}
