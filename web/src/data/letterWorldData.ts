import { AgeGroup, DifficultyLevel } from '../state/store';
import {
  VIETNAMESE_LETTERS,
  WORD_PUZZLES,
  WordPuzzle,
} from './vietnameseLetters';

export interface LetterGroup {
  id: string;
  label: string;
  indices: number[];
}

export const LETTER_GROUPS: LetterGroup[] = [
  { id: 'g0', label: 'A-Ă-Â', indices: [0, 1, 2] },
  { id: 'g1', label: 'B-C-D-Đ', indices: [3, 4, 5, 6] },
  { id: 'g2', label: 'E-Ê-G-H', indices: [7, 8, 9, 10] },
  { id: 'g3', label: 'I-K-L-M', indices: [11, 12, 13, 14] },
  { id: 'g4', label: 'N-O-Ô-Ơ', indices: [15, 16, 17, 18] },
  { id: 'g5', label: 'P-Q-R-S', indices: [19, 20, 21, 22] },
  { id: 'g6', label: 'T-U-Ư-V', indices: [23, 24, 25, 26] },
  { id: 'g7', label: 'X-Y', indices: [27, 28] },
];

export const DIACRITIC_TWINS: Record<string, string[]> = {
  A: ['Ă', 'Â'],
  Ă: ['A', 'Â'],
  Â: ['A', 'Ă'],
  D: ['Đ'],
  Đ: ['D'],
  E: ['Ê'],
  Ê: ['E'],
  O: ['Ô', 'Ơ'],
  Ô: ['O', 'Ơ'],
  Ơ: ['O', 'Ô'],
  U: ['Ư'],
  Ư: ['U'],
};

const DIACRITIC_SET = new Set(['Ă', 'Â', 'Đ', 'Ê', 'Ô', 'Ơ', 'Ư']);

export function hasVietnameseDiacritic(letter: string): boolean {
  return DIACRITIC_SET.has(letter.toUpperCase());
}

export function findGroupForLetterIdx(letterIdx: number): number {
  const gIdx = LETTER_GROUPS.findIndex((g) => g.indices.includes(letterIdx));
  return gIdx >= 0 ? gIdx : 0;
}

export function generateMonsterRound(
  targetIdx: number,
  level: DifficultyLevel
): { targetIdx: number; cookieIndices: number[]; bonusKind: 'duck' | 'chili' } {
  const safeTarget = Math.max(0, Math.min(VIETNAMESE_LETTERS.length - 1, targetIdx));
  const totalCookies = level === 1 ? 3 : level === 2 ? 4 : 5;
  const picked: number[] = [safeTarget];

  // At Lv.2 and Lv.3, prioritize a diacritic twin so kids notice subtle Vietnamese accents!
  if (level >= 2) {
    const letterChar = VIETNAMESE_LETTERS[safeTarget].letter;
    const twins = DIACRITIC_TWINS[letterChar] ?? [];
    for (const twin of twins) {
      if (picked.length >= totalCookies) break;
      const tIdx = VIETNAMESE_LETTERS.findIndex((e) => e.letter === twin);
      if (tIdx >= 0 && !picked.includes(tIdx)) {
        picked.push(tIdx);
      }
    }
  }

  // Fill remaining slots with distinct nearby/varied letters
  let offset = (safeTarget * 7 + 5) % VIETNAMESE_LETTERS.length;
  let guard = 0;
  while (picked.length < totalCookies && guard < 100) {
    guard++;
    const cand = offset % VIETNAMESE_LETTERS.length;
    offset += 4;
    if (!picked.includes(cand)) {
      picked.push(cand);
    }
  }

  // Deterministic-friendly shuffle using targetIdx & level
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }

  return {
    targetIdx: safeTarget,
    cookieIndices: picked,
    bonusKind: safeTarget % 2 === 0 ? 'duck' : 'chili',
  };
}

export interface TraceBuddySpec {
  id: 'racer' | 'dino' | 'rocket' | 'wand';
  label: string;
  color: string;
  trailColors: string[];
}

export const TRACE_BUDDIES: TraceBuddySpec[] = [
  {
    id: 'racer',
    label: 'Xe Đua',
    color: '#F25444',
    trailColors: ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4'],
  },
  {
    id: 'dino',
    label: 'Khủng Long',
    color: '#52B788',
    trailColors: ['#52B788', '#74C69D', '#FFD166', '#95D5B2'],
  },
  {
    id: 'rocket',
    label: 'Tên Lửa',
    color: '#5AA9E6',
    trailColors: ['#5AA9E6', '#9B7EDE', '#FFD166', '#FF9EBB'],
  },
  {
    id: 'wand',
    label: 'Cọ Sao',
    color: '#9B7EDE',
    trailColors: ['#FF6B8A', '#FFD166', '#4ECDC4', '#9B7EDE'],
  },
];

export function getSkyTargetGoal(level: DifficultyLevel): number {
  if (level === 1) return 3;
  if (level === 2) return 4;
  return 5;
}

export function generateSkyDistractors(
  targetIdx: number,
  level: DifficultyLevel,
  count: number
): number[] {
  const safeTarget = Math.max(0, Math.min(VIETNAMESE_LETTERS.length - 1, targetIdx));
  const out: number[] = [];

  if (level >= 2) {
    const twins = DIACRITIC_TWINS[VIETNAMESE_LETTERS[safeTarget].letter] ?? [];
    for (const twin of twins) {
      if (out.length >= count) break;
      const idx = VIETNAMESE_LETTERS.findIndex((e) => e.letter === twin);
      if (idx >= 0 && idx !== safeTarget && !out.includes(idx)) {
        out.push(idx);
      }
    }
  }

  let cursor = (safeTarget * 5 + 3) % VIETNAMESE_LETTERS.length;
  let guard = 0;
  while (out.length < count && guard < 120) {
    guard++;
    const idx = cursor % VIETNAMESE_LETTERS.length;
    cursor += 3;
    if (idx !== safeTarget && !out.includes(idx)) {
      out.push(idx);
    }
  }
  return out;
}

export interface WordTrainSpec extends WordPuzzle {
  clipId?: string;
}

export const EXTRA_WORD_PUZZLES: WordPuzzle[] = [
  { word: 'BƠ', letters: ['B', 'Ơ'], spokenWord: 'Quả bơ', artKey: 'avocado', minAge: '3-4' },
  { word: 'DÊ', letters: ['D', 'Ê'], spokenWord: 'Con dê', artKey: 'goat', minAge: '3-4' },
  { word: 'VOI', letters: ['V', 'O', 'I'], spokenWord: 'Con voi', artKey: 'elephant', minAge: '3-4' },
  { word: 'ONG', letters: ['O', 'N', 'G'], spokenWord: 'Con ong', artKey: 'bee', minAge: '3-4' },
  { word: 'ẾCH', letters: ['Ế', 'C', 'H'], spokenWord: 'Con ếch', artKey: 'frog', minAge: '5-6' },
  { word: 'RÙA', letters: ['R', 'Ù', 'A'], spokenWord: 'Con rùa', artKey: 'turtle', minAge: '5-6' },
  { word: 'CƠM', letters: ['C', 'Ơ', 'M'], spokenWord: 'Bát cơm', artKey: 'rice', minAge: '5-6' },
  { word: 'GẤU', letters: ['G', 'Ấ', 'U'], spokenWord: 'Gấu bông', artKey: 'teddy', minAge: '5-6' },
];

export const ALL_WORD_TRAINS: WordTrainSpec[] = [
  ...WORD_PUZZLES.map((p, idx) => ({ ...p, clipId: `word_${idx}` })),
  ...EXTRA_WORD_PUZZLES.map((p) => ({ ...p, clipId: undefined })),
];

export function generateWordTrainPool(
  level: DifficultyLevel,
  ageGroup: AgeGroup
): WordTrainSpec[] {
  if (level === 1) {
    const twoLetter = ALL_WORD_TRAINS.filter((p) => p.letters.length === 2);
    return twoLetter.length > 0 ? twoLetter : [...ALL_WORD_TRAINS];
  }
  if (level === 2) {
    return ageGroup === '3-4'
      ? ALL_WORD_TRAINS.filter((p) => p.minAge === '3-4')
      : [...ALL_WORD_TRAINS];
  }
  const threeLetter = ALL_WORD_TRAINS.filter((p) => p.letters.length >= 3);
  return threeLetter.length > 0 ? threeLetter : [...ALL_WORD_TRAINS];
}

const DISTRACTOR_LETTERS = [
  'A', 'Ă', 'Â', 'B', 'C', 'D', 'Đ', 'E', 'Ê', 'G', 'H', 'I', 'K', 'L', 'M', 'N', 'O', 'Ô', 'Ơ', 'P', 'R', 'S', 'T', 'U', 'Ư', 'V', 'X',
];

export function generateWordCrateOptions(
  puzzle: WordPuzzle,
  level: DifficultyLevel
): string[] {
  const options = [...puzzle.letters];
  const extraCount = level === 1 ? 0 : level === 2 ? 1 : 2;
  const wordSet = new Set(puzzle.letters);

  let start = puzzle.word.charCodeAt(0) % DISTRACTOR_LETTERS.length;
  let added = 0;
  let guard = 0;
  while (added < extraCount && guard < 60) {
    guard++;
    const cand = DISTRACTOR_LETTERS[(start + guard * 5) % DISTRACTOR_LETTERS.length];
    if (!wordSet.has(cand) && !options.includes(cand)) {
      options.push(cand);
      added++;
    }
  }

  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}
