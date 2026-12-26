export type TrainCarKind = 'passenger' | 'timber' | 'water' | 'pets';
export type PassengerKind = 'cat' | 'bear' | 'bibo';

export interface TrackPoint {
  x: number;
  y: number;
  angle: number;
}

export interface TrainState {
  progress: number; // 0..1 continuous spline position
  speedSetting: 0 | 1 | 2; // 0=stop, 1=slow, 2=medium
  manualDragging: boolean;
  waitingAtCrossing: boolean;
  wheelAngle: number;
  cars: TrainCarKind[]; // max 4 cars behind locomotive
  passengersOnBoard: PassengerKind[];
  passengersWaiting: PassengerKind[];
  crossingDown: boolean;
  crossingAngle: number; // 0 open (vertical) .. 1 closed (horizontal across track)
  windmillAngle: number;
  windmillVel: number;
  washActive: number;
  waterSprayTimer: number;
  flowerBloom: number; // 0..1
  campfireLit: boolean;
  whistleTimer: number;
  cleanSparkle: number;
}

export const TRAIN_CAR_POOL: Array<{ kind: TrainCarKind; label: string; color: string }> = [
  { kind: 'passenger', label: 'Toa khách', color: '#DC7558' },
  { kind: 'timber', label: 'Toa gỗ', color: '#C39058' },
  { kind: 'water', label: 'Toa nước', color: '#6798C1' },
  { kind: 'pets', label: 'Toa thú', color: '#7CAE95' },
];

export const TRACK_CENTER_X = 640;
export const TRACK_CENTER_Y = 392;
export const STATION_PROGRESS = 0.24;
export const WASH_PROGRESS = 0.62;
export const CROSSING_PROGRESS = 0.88;
export const GARDEN_PROGRESS = 0.44;

const CAR_SPACING_PROGRESS = 0.048;

export function sampleTrackSpline(s: number): TrackPoint {
  const u = (((s % 1) + 1) % 1) * Math.PI * 2;
  const rx = 435;
  const ry = 186;
  const x = TRACK_CENTER_X + Math.cos(u) * rx;
  const y = TRACK_CENTER_Y + Math.sin(u) * ry + Math.sin(u * 2) * 24;
  const dx = -Math.sin(u) * rx;
  const dy = Math.cos(u) * ry + Math.cos(u * 2) * 48;
  return { x, y, angle: Math.atan2(dy, dx) };
}

export function findNearestTrackProgress(px: number, py: number, samples = 112): number {
  let bestS = 0;
  let bestDist = Infinity;
  for (let i = 0; i < samples; i++) {
    const s = i / samples;
    const pt = sampleTrackSpline(s);
    const d = Math.hypot(pt.x - px, pt.y - py);
    if (d < bestDist) {
      bestDist = d;
      bestS = s;
    }
  }
  return bestS;
}

export function createTrainState(): TrainState {
  return {
    progress: 0.16,
    speedSetting: 1,
    manualDragging: false,
    waitingAtCrossing: false,
    wheelAngle: 0,
    cars: ['passenger', 'timber'],
    passengersOnBoard: ['cat'],
    passengersWaiting: ['bear', 'bibo'],
    crossingDown: false,
    crossingAngle: 0,
    windmillAngle: 0,
    windmillVel: 0.8,
    washActive: 0,
    waterSprayTimer: 0,
    flowerBloom: 0.35,
    campfireLit: true,
    whistleTimer: 0,
    cleanSparkle: 0,
  };
}

export function addTrainCar(state: TrainState, kind: TrainCarKind): boolean {
  if (state.cars.length >= 4) return false;
  state.cars.push(kind);
  return true;
}

export function removeTrainCar(state: TrainState, index?: number): TrainCarKind | null {
  if (state.cars.length === 0) return null;
  if (index === undefined) return state.cars.pop() ?? null;
  if (index < 0 || index >= state.cars.length) return null;
  const [removed] = state.cars.splice(index, 1);
  return removed ?? null;
}

export function getTrainPositions(state: TrainState): Array<{
  kind: 'loco' | TrainCarKind;
  x: number;
  y: number;
  angle: number;
  progress: number;
}> {
  const result: Array<{
    kind: 'loco' | TrainCarKind;
    x: number;
    y: number;
    angle: number;
    progress: number;
  }> = [];
  const head = sampleTrackSpline(state.progress);
  result.push({ kind: 'loco', x: head.x, y: head.y, angle: head.angle, progress: state.progress });
  state.cars.forEach((carKind, idx) => {
    const s = state.progress - CAR_SPACING_PROGRESS * (idx + 1);
    const pt = sampleTrackSpline(s);
    result.push({ kind: carKind, x: pt.x, y: pt.y, angle: pt.angle, progress: ((s % 1) + 1) % 1 });
  });
  return result;
}

export function boardPassenger(state: TrainState, who: PassengerKind): boolean {
  const idx = state.passengersWaiting.indexOf(who);
  if (idx === -1) return false;
  state.passengersWaiting.splice(idx, 1);
  state.passengersOnBoard.push(who);
  if (!state.cars.includes('passenger') && state.cars.length < 4) {
    state.cars.unshift('passenger');
  }
  return true;
}

export function triggerWaterSpray(state: TrainState): void {
  state.waterSprayTimer = 1.8;
  state.flowerBloom = Math.min(1, state.flowerBloom + 0.35);
  state.campfireLit = false;
}

export function relightCampfire(state: TrainState): void {
  state.campfireLit = true;
}

function forwardDist(from: number, to: number): number {
  return ((to - from) % 1 + 1) % 1;
}

export function stepTrainState(
  state: TrainState,
  dt: number
): { passedWash: boolean; nearCrossing: boolean } {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const prevP = state.progress;

  const distBeforeCrossing = forwardDist(state.progress, CROSSING_PROGRESS);
  const blockedByGate =
    state.crossingDown && distBeforeCrossing > 0.015 && distBeforeCrossing < 0.068;

  if (!state.manualDragging && state.speedSetting > 0 && !blockedByGate) {
    state.waitingAtCrossing = false;
    const speed = state.speedSetting === 1 ? 0.045 : 0.088;
    const nextP = (state.progress + speed * safeDt) % 1;
    // Clamp gently right before gate if closing mid-step
    if (state.crossingDown && forwardDist(nextP, CROSSING_PROGRESS) < 0.04 && distBeforeCrossing >= 0.04) {
      state.progress = (CROSSING_PROGRESS - 0.042 + 1) % 1;
      state.waitingAtCrossing = true;
    } else {
      state.progress = nextP;
    }
    state.wheelAngle += speed * safeDt * 180;
  } else {
    state.waitingAtCrossing = blockedByGate && state.speedSetting > 0;
  }

  const wrappedDist = (a: number, b: number) => {
    const d = Math.abs(a - b) % 1;
    return Math.min(d, 1 - d);
  };

  const inWash = wrappedDist(state.progress, WASH_PROGRESS) < 0.032;
  const passedWash = inWash && wrappedDist(prevP, WASH_PROGRESS) >= 0.032;
  if (inWash) {
    state.washActive = 1;
    state.cleanSparkle = 1.4;
  } else {
    state.washActive = Math.max(0, state.washActive - safeDt * 2.4);
  }
  if (state.cleanSparkle > 0) {
    state.cleanSparkle = Math.max(0, state.cleanSparkle - safeDt);
  }

  const targetGate = state.crossingDown ? 1 : 0;
  state.crossingAngle += (targetGate - state.crossingAngle) * Math.min(1, safeDt * 8);

  state.windmillAngle += state.windmillVel * safeDt;
  state.windmillVel = 0.8 + (state.windmillVel - 0.8) * Math.exp(-1.5 * safeDt);

  if (state.waterSprayTimer > 0) {
    state.waterSprayTimer = Math.max(0, state.waterSprayTimer - safeDt);
  }
  if (state.whistleTimer > 0) {
    state.whistleTimer = Math.max(0, state.whistleTimer - safeDt);
  }

  return {
    passedWash,
    nearCrossing: wrappedDist(state.progress, CROSSING_PROGRESS) < 0.068,
  };
}
