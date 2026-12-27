export type BlobTimbre = 'vocal' | 'marimba' | 'kalimba' | 'bell';

export interface BlobSpec {
  id: number;
  name: string;
  noteIndex: number;
  color: string;
  radius: number;
}

// Full 8-blob pentatonic choir (C5..E6 matching PENTATONIC in soundEngine.ts)
export const BLOB_SPECS: BlobSpec[] = [
  { id: 0, name: 'Đô', noteIndex: 0, color: '#DC7558', radius: 44 },
  { id: 1, name: 'Rê', noteIndex: 1, color: '#F29E52', radius: 42 },
  { id: 2, name: 'Mi', noteIndex: 2, color: '#F2C14E', radius: 40 },
  { id: 3, name: 'Sol', noteIndex: 3, color: '#7CAE95', radius: 38 },
  { id: 4, name: 'La', noteIndex: 4, color: '#5FA8A3', radius: 36 },
  { id: 5, name: 'Đô+', noteIndex: 5, color: '#6798C1', radius: 35 },
  { id: 6, name: 'Rê+', noteIndex: 6, color: '#9B89C0', radius: 33 },
  { id: 7, name: 'Mi+', noteIndex: 7, color: '#D97278', radius: 32 },
];

export const SEQ_STEPS = 8;
export const SEQ_MELODY_ROWS = 6; // rows 0..5 -> blobs 5..0 (Đô+, La, Sol, Mi, Rê, Đô)
export const SEQ_ROW_DRUM = 6;
export const SEQ_ROW_SHAKER = 7;
export const SEQ_ROWS = 8;

export const SEQ_ROW_LABELS = ['Đô+', 'La', 'Sol', 'Mi', 'Rê', 'Đô', 'Trống', 'Lắc cát'] as const;

export const TEMPO_OPTIONS = [88, 112, 132] as const;

export function rowToBlobIndex(row: number): number {
  return 5 - row;
}

export interface MelodyPreset {
  id: string;
  label: string;
  grid: boolean[][]; // [row][col], 8×8
}

export const MELODY_PRESETS: MelodyPreset[] = [
  {
    id: 'sunny',
    label: 'Nắng Sớm',
    grid: [
      [false, false, false, false, true, false, false, false], // Đô+
      [false, false, false, false, false, false, false, true], // La
      [false, false, false, true, false, false, true, false],  // Sol
      [false, true, false, false, false, true, false, false],  // Mi
      [false, false, true, false, false, false, false, false], // Rê
      [true, false, false, false, true, false, false, false],  // Đô
      [true, false, false, false, true, false, false, false],  // Trống
      [false, true, true, false, false, true, true, true],     // Lắc cát
    ],
  },
  {
    id: 'butterfly',
    label: 'Kìa Bướm Vàng',
    grid: [
      [false, false, false, false, false, false, true, false], // Đô+
      [false, false, false, false, false, false, true, false], // La
      [false, false, false, false, false, true, false, true],  // Sol
      [false, false, true, false, true, false, false, false],  // Mi
      [false, true, false, false, false, false, false, false], // Rê
      [true, false, false, true, false, false, false, false],  // Đô
      [true, false, false, true, true, false, false, false],   // Trống
      [false, true, true, false, false, true, true, true],     // Lắc cát
    ],
  },
  {
    id: 'lullaby',
    label: 'Ru Bé Ngủ',
    grid: [
      [false, false, false, false, true, false, false, false], // Đô+
      [false, false, false, true, false, false, false, false], // La
      [false, true, false, false, false, true, false, false],  // Sol
      [false, false, false, false, true, false, false, false], // Mi
      [false, false, true, false, false, false, true, false],  // Rê
      [true, false, false, false, false, false, false, true],  // Đô
      [true, false, false, false, true, false, false, false],  // Trống
      [false, false, true, false, false, false, true, false],  // Lắc cát
    ],
  },
  {
    id: 'hop',
    label: 'Vũ Điệu Vui',
    grid: [
      [false, false, false, false, false, false, true, true],  // Đô+
      [false, false, false, false, true, false, false, false], // La
      [false, false, false, true, false, false, true, false],  // Sol
      [false, false, true, false, false, true, false, false],  // Mi
      [false, true, false, false, true, false, false, false],  // Rê
      [true, false, false, true, false, false, false, false],  // Đô
      [true, false, true, false, true, false, true, false],    // Trống
      [false, true, true, true, false, true, true, true],      // Lắc cát
    ],
  },
  {
    id: 'rain',
    label: 'Mưa Rơi',
    grid: [
      [true, false, false, false, true, false, false, false],  // Đô+
      [false, true, false, false, false, true, false, false],  // La
      [false, false, true, false, false, false, true, false],  // Sol
      [false, false, false, true, false, false, false, true],  // Mi
      [false, false, true, false, false, false, true, false],  // Rê
      [true, false, false, false, false, false, false, false], // Đô
      [true, false, false, false, false, true, false, false],  // Trống
      [false, true, false, true, true, false, true, true],     // Lắc cát
    ],
  },
];

export interface MusicalBlobsState {
  timbre: BlobTimbre;
  playing: boolean;
  bpm: number;
  harmonyEnabled: boolean;
  activePresetIndex: number;
  currentStep: number;
  stepTimer: number;
  firstBeatPending: boolean;
  grid: boolean[][];
  blobJump: number[];
  blobMouth: number[];
  blobPulse: number[];
  blobStretch: number[];
  blobStretchVel: number[];
}

export function createMusicalBlobsState(): MusicalBlobsState {
  return {
    timbre: 'vocal',
    playing: true,
    bpm: 112,
    harmonyEnabled: true,
    activePresetIndex: 0,
    currentStep: 0,
    stepTimer: 0,
    firstBeatPending: true,
    grid: MELODY_PRESETS[0].grid.map((r) => [...r]),
    blobJump: BLOB_SPECS.map(() => 0),
    blobMouth: BLOB_SPECS.map(() => 0),
    blobPulse: BLOB_SPECS.map(() => 0),
    blobStretch: BLOB_SPECS.map(() => 0),
    blobStretchVel: BLOB_SPECS.map(() => 0),
  };
}

export function toggleSeqPeg(state: MusicalBlobsState, row: number, col: number): boolean {
  if (row < 0 || row >= SEQ_ROWS || col < 0 || col >= SEQ_STEPS) return false;
  state.grid[row][col] = !state.grid[row][col];
  state.activePresetIndex = -1;
  return state.grid[row][col];
}

export function setSeqPeg(state: MusicalBlobsState, row: number, col: number, value: boolean): void {
  if (row < 0 || row >= SEQ_ROWS || col < 0 || col >= SEQ_STEPS) return;
  state.grid[row][col] = value;
  state.activePresetIndex = -1;
}

export function applyMelodyPreset(state: MusicalBlobsState, index: number): void {
  const norm = ((index % MELODY_PRESETS.length) + MELODY_PRESETS.length) % MELODY_PRESETS.length;
  state.activePresetIndex = norm;
  state.grid = MELODY_PRESETS[norm].grid.map((r) => [...r]);
  state.currentStep = 0;
  state.stepTimer = 0;
  state.firstBeatPending = true;
}

export function clearSeqGrid(state: MusicalBlobsState): void {
  state.activePresetIndex = -1;
  state.grid = Array.from({ length: SEQ_ROWS }, () => Array(SEQ_STEPS).fill(false));
}

export function cycleTempo(state: MusicalBlobsState): number {
  const idx = TEMPO_OPTIONS.indexOf(state.bpm as (typeof TEMPO_OPTIONS)[number]);
  const next = TEMPO_OPTIONS[(idx + 1) % TEMPO_OPTIONS.length];
  state.bpm = next;
  return next;
}

export function randomizeMusicalGrid(
  state: MusicalBlobsState,
  rng: () => number = Math.random
): void {
  const nextGrid = Array.from({ length: SEQ_ROWS }, () => Array(SEQ_STEPS).fill(false));
  // Musical pentatonic melody motif (guarantee at least 5 notes)
  let melodyCount = 0;
  let lastRow = Math.floor(rng() * SEQ_MELODY_ROWS);
  for (let c = 0; c < SEQ_STEPS; c++) {
    const prob = c === 0 || c === 4 ? 0.92 : 0.7;
    if (rng() < prob) {
      const stepDelta = Math.floor(rng() * 3) - 1; // smooth melodic contour
      lastRow = Math.max(0, Math.min(SEQ_MELODY_ROWS - 1, lastRow + stepDelta));
      nextGrid[lastRow][c] = true;
      melodyCount++;
    }
  }
  while (melodyCount < 5) {
    const c = Math.floor(rng() * SEQ_STEPS);
    const r = Math.floor(rng() * SEQ_MELODY_ROWS);
    if (!nextGrid[r][c]) {
      nextGrid[r][c] = true;
      melodyCount++;
    }
  }

  // Groovy drum + shaker accompaniment (guarantee at least 3 hits)
  nextGrid[SEQ_ROW_DRUM][0] = true;
  if (rng() < 0.85) nextGrid[SEQ_ROW_DRUM][4] = true;
  if (rng() < 0.45) nextGrid[SEQ_ROW_DRUM][6] = true;

  for (let c = 0; c < SEQ_STEPS; c++) {
    const shakerProb = c % 2 === 1 ? 0.72 : 0.28;
    if (rng() < shakerProb) nextGrid[SEQ_ROW_SHAKER][c] = true;
  }

  let percCount = 0;
  for (let c = 0; c < SEQ_STEPS; c++) {
    if (nextGrid[SEQ_ROW_DRUM][c]) percCount++;
    if (nextGrid[SEQ_ROW_SHAKER][c]) percCount++;
  }
  const fallbackCols = [2, 3, 5, 7];
  let fi = 0;
  while (percCount < 3 && fi < fallbackCols.length) {
    const c = fallbackCols[fi++];
    if (!nextGrid[SEQ_ROW_SHAKER][c]) {
      nextGrid[SEQ_ROW_SHAKER][c] = true;
      percCount++;
    }
  }

  state.grid = nextGrid;
  state.activePresetIndex = -1;
  state.currentStep = 0;
  state.stepTimer = 0;
  state.firstBeatPending = true;
}

export function setBlobStretch(state: MusicalBlobsState, blobIndex: number, stretch: number): void {
  if (blobIndex < 0 || blobIndex >= BLOB_SPECS.length) return;
  const clamped = Math.max(-0.85, Math.min(1.0, stretch));
  state.blobStretch[blobIndex] = clamped;
  state.blobStretchVel[blobIndex] = 0;
  state.blobMouth[blobIndex] = Math.max(state.blobMouth[blobIndex], 0.55 + Math.abs(clamped) * 0.45);
}

export function releaseBlobStretch(state: MusicalBlobsState, blobIndex: number): number {
  if (blobIndex < 0 || blobIndex >= BLOB_SPECS.length) return 0;
  const prev = state.blobStretch[blobIndex];
  if (Math.abs(prev) > 0.35) {
    state.blobPulse[blobIndex] = 1;
    state.blobJump[blobIndex] = Math.max(state.blobJump[blobIndex], 0.65);
  }
  return Math.abs(prev);
}

export function triggerBlob(state: MusicalBlobsState, blobIndex: number, sympathetic = true): void {
  if (blobIndex < 0 || blobIndex >= BLOB_SPECS.length) return;
  state.blobJump[blobIndex] = 1;
  state.blobMouth[blobIndex] = 1;
  state.blobPulse[blobIndex] = 1;
  if (sympathetic) {
    if (blobIndex > 0) {
      state.blobJump[blobIndex - 1] = Math.max(state.blobJump[blobIndex - 1], 0.28);
      state.blobPulse[blobIndex - 1] = Math.max(state.blobPulse[blobIndex - 1], 0.28);
    }
    if (blobIndex + 1 < BLOB_SPECS.length) {
      state.blobJump[blobIndex + 1] = Math.max(state.blobJump[blobIndex + 1], 0.28);
      state.blobPulse[blobIndex + 1] = Math.max(state.blobPulse[blobIndex + 1], 0.28);
    }
  }
}

export interface MusicalBlobsStepResult {
  triggeredBlobs: number[];
  harmonyBlobs: number[];
  drumHit: boolean;
  drumAccent: boolean;
  shakerHit: boolean;
  shakerAccent: boolean;
  stepped: boolean;
}

export function stepMusicalBlobs(
  state: MusicalBlobsState,
  dt: number
): MusicalBlobsStepResult {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const stiffness = 180;
  const damping = 11;

  for (let i = 0; i < BLOB_SPECS.length; i++) {
    state.blobJump[i] = Math.max(0, state.blobJump[i] - safeDt * 3.1);
    state.blobMouth[i] = Math.max(0, state.blobMouth[i] - safeDt * 2.4);
    state.blobPulse[i] = Math.max(0, state.blobPulse[i] - safeDt * 3.6);

    // Elastic spring return for stretched blobs
    const s = state.blobStretch[i];
    const v = state.blobStretchVel[i];
    if (Math.abs(s) > 0.001 || Math.abs(v) > 0.005) {
      const accel = -stiffness * s - damping * v;
      const nextV = v + accel * safeDt;
      const nextS = s + nextV * safeDt;
      state.blobStretch[i] = nextS;
      state.blobStretchVel[i] = nextV;
      if (Math.abs(nextS) < 0.002 && Math.abs(nextV) < 0.01) {
        state.blobStretch[i] = 0;
        state.blobStretchVel[i] = 0;
      }
    }
  }

  const triggeredBlobs: number[] = [];
  const harmonyBlobs: number[] = [];
  let drumHit = false;
  let drumAccent = false;
  let shakerHit = false;
  let shakerAccent = false;
  let stepped = false;

  if (state.playing) {
    const stepDuration = 60 / state.bpm / 2;
    if (state.firstBeatPending) {
      state.firstBeatPending = false;
      state.stepTimer = 0;
      stepped = true;
    } else {
      state.stepTimer += safeDt;
      if (state.stepTimer >= stepDuration) {
        state.stepTimer -= stepDuration;
        state.currentStep = (state.currentStep + 1) % SEQ_STEPS;
        stepped = true;
      }
    }

    if (stepped) {
      for (let r = 0; r < SEQ_MELODY_ROWS; r++) {
        if (state.grid[r][state.currentStep]) {
          const blobIdx = rowToBlobIndex(r);
          triggerBlob(state, blobIdx, true);
          triggeredBlobs.push(blobIdx);
          if (state.harmonyEnabled) {
            if (blobIdx === 0 && state.currentStep % 2 === 0 && !harmonyBlobs.includes(6)) {
              triggerBlob(state, 6, false);
              harmonyBlobs.push(6);
            } else if (blobIdx === 2 && state.currentStep % 2 === 1 && !harmonyBlobs.includes(7)) {
              triggerBlob(state, 7, false);
              harmonyBlobs.push(7);
            }
          }
        }
      }
      if (state.grid[SEQ_ROW_DRUM][state.currentStep]) {
        drumHit = true;
        drumAccent = state.currentStep === 0 || state.currentStep === 4;
      }
      if (state.grid[SEQ_ROW_SHAKER][state.currentStep]) {
        shakerHit = true;
        shakerAccent = state.currentStep % 4 === 2;
      }
    }
  }

  return { triggeredBlobs, harmonyBlobs, drumHit, drumAccent, shakerHit, shakerAccent, stepped };
}
