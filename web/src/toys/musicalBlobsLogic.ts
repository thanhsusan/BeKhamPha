export type BlobTimbre = 'vocal' | 'marimba' | 'kalimba';

export interface BlobSpec {
  id: number;
  name: string;
  noteIndex: number;
  color: string;
  radius: number;
}

export const BLOB_SPECS: BlobSpec[] = [
  { id: 0, name: 'Đô', noteIndex: 0, color: '#E07A5F', radius: 52 },
  { id: 1, name: 'Rê', noteIndex: 1, color: '#F2A359', radius: 48 },
  { id: 2, name: 'Mi', noteIndex: 2, color: '#F2C14E', radius: 45 },
  { id: 3, name: 'Sol', noteIndex: 3, color: '#81B29A', radius: 42 },
  { id: 4, name: 'La', noteIndex: 4, color: '#6D9DC5', radius: 39 },
  { id: 5, name: 'Đô+', noteIndex: 5, color: '#9F8DC3', radius: 36 },
  { id: 6, name: 'Rê+', noteIndex: 6, color: '#D97278', radius: 34 },
];

export const SEQ_STEPS = 8;
export const SEQ_ROWS = 6; // 0..4 melody blobs, 5 wooden percussion click

export interface MelodyPreset {
  id: string;
  label: string;
  grid: boolean[][]; // [row][col]
}

export const MELODY_PRESETS: MelodyPreset[] = [
  {
    id: 'sunny',
    label: 'Nắng Sớm',
    grid: [
      [true, false, false, false, true, false, false, false],
      [false, false, true, false, false, false, false, false],
      [false, true, false, true, false, true, false, false],
      [false, false, false, false, false, false, true, false],
      [false, false, false, false, true, false, false, true],
      [true, false, true, false, true, false, true, false],
    ],
  },
  {
    id: 'lullaby',
    label: 'Ru Bé Ngủ',
    grid: [
      [true, false, false, false, false, false, false, true],
      [false, false, true, false, false, false, true, false],
      [false, false, false, false, true, false, false, false],
      [false, true, false, false, false, true, false, false],
      [false, false, false, true, false, false, false, false],
      [true, false, false, false, true, false, false, false],
    ],
  },
  {
    id: 'hop',
    label: 'Vũ Điệu Vui',
    grid: [
      [true, false, false, true, false, false, false, false],
      [false, true, false, false, true, false, false, false],
      [false, false, true, false, false, true, false, false],
      [false, false, false, true, false, false, true, false],
      [false, false, false, false, false, false, false, true],
      [true, false, true, true, true, false, true, true],
    ],
  },
  {
    id: 'rain',
    label: 'Mưa Rơi',
    grid: [
      [false, false, false, true, false, false, false, true],
      [false, false, true, false, false, false, true, false],
      [false, true, false, false, false, true, false, false],
      [true, false, false, false, true, false, false, false],
      [false, false, false, false, true, false, false, false],
      [false, true, false, true, false, true, false, true],
    ],
  },
];

export interface MusicalBlobsState {
  timbre: BlobTimbre;
  playing: boolean;
  bpm: number;
  currentStep: number;
  stepTimer: number;
  grid: boolean[][]; // [row 0..5][col 0..7]
  blobJump: number[];
  blobMouth: number[];
  blobPulse: number[];
}

export function createMusicalBlobsState(): MusicalBlobsState {
  return {
    timbre: 'vocal',
    playing: true,
    bpm: 112,
    currentStep: 0,
    stepTimer: 0,
    grid: MELODY_PRESETS[0].grid.map((r) => [...r]),
    blobJump: BLOB_SPECS.map(() => 0),
    blobMouth: BLOB_SPECS.map(() => 0),
    blobPulse: BLOB_SPECS.map(() => 0),
  };
}

export function toggleSeqPeg(state: MusicalBlobsState, row: number, col: number): boolean {
  if (row < 0 || row >= SEQ_ROWS || col < 0 || col >= SEQ_STEPS) return false;
  state.grid[row][col] = !state.grid[row][col];
  return state.grid[row][col];
}

export function setSeqPeg(state: MusicalBlobsState, row: number, col: number, value: boolean): void {
  if (row < 0 || row >= SEQ_ROWS || col < 0 || col >= SEQ_STEPS) return;
  state.grid[row][col] = value;
}

export function applyMelodyPreset(state: MusicalBlobsState, index: number): void {
  const preset = MELODY_PRESETS[((index % MELODY_PRESETS.length) + MELODY_PRESETS.length) % MELODY_PRESETS.length];
  state.grid = preset.grid.map((r) => [...r]);
}

export function clearSeqGrid(state: MusicalBlobsState): void {
  state.grid = Array.from({ length: SEQ_ROWS }, () => Array(SEQ_STEPS).fill(false));
}

export function triggerBlob(state: MusicalBlobsState, blobIndex: number): void {
  if (blobIndex < 0 || blobIndex >= BLOB_SPECS.length) return;
  state.blobJump[blobIndex] = 1;
  state.blobMouth[blobIndex] = 1;
  state.blobPulse[blobIndex] = 1;
}

export function stepMusicalBlobs(
  state: MusicalBlobsState,
  dt: number
): { triggeredBlobs: number[]; woodPercussion: boolean; stepped: boolean } {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  for (let i = 0; i < BLOB_SPECS.length; i++) {
    state.blobJump[i] = Math.max(0, state.blobJump[i] - safeDt * 3.1);
    state.blobMouth[i] = Math.max(0, state.blobMouth[i] - safeDt * 2.4);
    state.blobPulse[i] = Math.max(0, state.blobPulse[i] - safeDt * 3.6);
  }

  const triggeredBlobs: number[] = [];
  let woodPercussion = false;
  let stepped = false;

  if (state.playing) {
    const stepDuration = 60 / state.bpm / 2;
    state.stepTimer += safeDt;
    if (state.stepTimer >= stepDuration) {
      state.stepTimer -= stepDuration;
      state.currentStep = (state.currentStep + 1) % SEQ_STEPS;
      stepped = true;
      for (let r = 0; r < 5; r++) {
        if (state.grid[r][state.currentStep]) {
          // Row 0 is highest note (index 4), row 4 is lowest (index 0)
          const blobIdx = 4 - r;
          triggerBlob(state, blobIdx);
          triggeredBlobs.push(blobIdx);
        }
      }
      if (state.grid[5][state.currentStep]) {
        woodPercussion = true;
      }
    }
  }

  return { triggeredBlobs, woodPercussion, stepped };
}
