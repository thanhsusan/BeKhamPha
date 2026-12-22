import { AgeGroup, DifficultyLevel } from '../state/store';

export const VIETNAMESE_NUMBERS = [
  'Không',
  'Một',
  'Hai',
  'Ba',
  'Bốn',
  'Năm',
  'Sáu',
  'Bảy',
  'Tám',
  'Chín',
  'Mười',
  'Mười một',
  'Mười hai',
];

export function numberToVi(n: number): string {
  return VIETNAMESE_NUMBERS[n] ?? String(n);
}

export interface CountTask {
  count: number;
  itemKind: 'car' | 'dino' | 'star' | 'ball';
  itemLabel: string;
  options: number[];
}

export function generateCountTask(age: AgeGroup, level: DifficultyLevel = 1): CountTask {
  const baseMax = age === '3-4' ? 4 : 6;
  const max = Math.min(12, baseMax + (level - 1) * 3);
  const min = level === 1 ? (age === '3-4' ? 1 : 2) : level === 2 ? 3 : age === '3-4' ? 5 : 6;
  const count = min + Math.floor(Math.random() * Math.max(1, max - min + 1));
  const kinds: Array<{ k: CountTask['itemKind']; label: string }> = [
    { k: 'car', label: 'chiếc ô tô' },
    { k: 'dino', label: 'bạn khủng long' },
    { k: 'star', label: 'ngôi sao' },
    { k: 'ball', label: 'quả bóng' },
  ];
  const pick = kinds[Math.floor(Math.random() * kinds.length)];

  const optionCount = level === 1 ? 3 : 4;
  const spread = level === 3 ? 5 : 6;
  const opts = new Set<number>([count]);
  let guard = 0;
  while (opts.size < optionCount && guard < 40) {
    guard++;
    const delta = Math.floor(Math.random() * spread) - Math.floor(spread / 2);
    const candidate = Math.max(1, Math.min(Math.max(max + 1, optionCount + 1), count + (delta === 0 ? 1 : delta)));
    opts.add(candidate);
  }
  for (let fallback = 1; opts.size < optionCount; fallback++) {
    opts.add(fallback);
  }
  return {
    count,
    itemKind: pick.k,
    itemLabel: pick.label,
    options: Array.from(opts).sort((a, b) => a - b),
  };
}

export interface BalanceTask {
  target: number;
  weights: number[];
}

export function generateBalanceTask(age: AgeGroup, level: DifficultyLevel = 1): BalanceTask {
  const minT = level === 1 ? (age === '3-4' ? 2 : 3) : level === 2 ? 4 : age === '3-4' ? 6 : 8;
  const maxT = level === 1 ? (age === '3-4' ? 4 : 6) : level === 2 ? 8 : age === '3-4' ? 9 : 12;
  const target = minT + Math.floor(Math.random() * Math.max(1, maxT - minT + 1));
  const maxChunk = level === 1 ? 3 : level === 2 ? 4 : 5;
  const desiredCount = level === 3 ? 6 : 5;

  // Guarantee weights always contain an exact subset summing to target
  const weights: number[] = [];
  let rem = target;
  while (rem > 0) {
    const cap = Math.min(maxChunk, rem);
    const chunk = Math.min(rem, Math.max(1, Math.ceil(Math.random() * cap)));
    weights.push(chunk);
    rem -= chunk;
  }
  while (weights.length < desiredCount) {
    weights.push(1 + Math.floor(Math.random() * maxChunk));
  }
  for (let i = weights.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [weights[i], weights[j]] = [weights[j], weights[i]];
  }
  return { target, weights };
}

export interface AddSubTask {
  op: '+' | '-';
  a: number;
  b: number;
  answer: number;
  options: number[];
  story: string;
}

export function generateAddSubTask(age: AgeGroup, level: DifficultyLevel = 1): AddSubTask {
  const addChance = level === 1 ? 0.72 : level === 2 ? 0.55 : 0.48;
  const isAdd = Math.random() < addChance;
  let a = 1;
  let b = 1;
  let answer = 2;
  let story = '';

  if (isAdd) {
    const maxSum =
      level === 1 ? (age === '3-4' ? 5 : 8) : level === 2 ? (age === '3-4' ? 8 : 11) : age === '3-4' ? 10 : 14;
    a = 1 + Math.floor(Math.random() * Math.max(2, maxSum - 2));
    b = 1 + Math.floor(Math.random() * Math.max(1, maxSum - a));
    answer = a + b;
    story = `Có ${a} chiếc xe, thêm ${b} chiếc nữa. Tất cả mấy chiếc?`;
  } else {
    const maxA =
      level === 1 ? (age === '3-4' ? 5 : 7) : level === 2 ? (age === '3-4' ? 7 : 10) : age === '3-4' ? 9 : 12;
    a = 2 + Math.floor(Math.random() * Math.max(2, maxA - 1));
    b = 1 + Math.floor(Math.random() * Math.max(1, a - 1));
    answer = a - b;
    story = `Có ${a} bóng bay, bể ${b} quả. Còn lại mấy quả?`;
  }

  const optionCount = level === 1 ? 3 : 4;
  const spread = level === 3 ? 5 : 6;
  const opts = new Set<number>([answer]);
  let guard = 0;
  while (opts.size < optionCount && guard < 40) {
    guard++;
    const cand = Math.max(0, answer + Math.floor(Math.random() * spread) - Math.floor(spread / 2));
    opts.add(cand);
  }
  for (let fallback = 0; opts.size < optionCount; fallback++) {
    opts.add(fallback);
  }
  return {
    op: isAdd ? '+' : '-',
    a,
    b,
    answer,
    options: Array.from(opts).sort((x, y) => x - y),
    story,
  };
}

export interface CompareTask {
  left: number;
  right: number;
  answer: '>' | '<' | '=';
}

export function generateCompareTask(age: AgeGroup, level: DifficultyLevel = 1): CompareTask {
  const max = level === 1 ? (age === '3-4' ? 5 : 7) : level === 2 ? 9 : 12;
  const min = level === 1 ? 1 : level === 2 ? 2 : 4;
  const left = min + Math.floor(Math.random() * Math.max(1, max - min + 1));
  let right: number;
  const r = Math.random();
  if (r < 0.22) {
    right = left;
  } else if (level === 3 && r < 0.7) {
    const delta = Math.random() < 0.5 ? 1 : -1;
    right = Math.max(min, Math.min(max, left + delta));
  } else {
    right = min + Math.floor(Math.random() * Math.max(1, max - min + 1));
  }
  const answer = left > right ? '>' : left < right ? '<' : '=';
  return { left, right, answer };
}

export interface PatternItem {
  shape: 'circle' | 'square' | 'triangle' | 'star';
  color: string;
  label: string;
}

const PATTERN_POOL: PatternItem[] = [
  { shape: 'circle', color: '#F26B5B', label: 'Hình tròn đỏ' },
  { shape: 'square', color: '#5AA9E6', label: 'Hình vuông xanh' },
  { shape: 'triangle', color: '#FFB703', label: 'Tam giác vàng' },
  { shape: 'star', color: '#6BCB77', label: 'Ngôi sao xanh lá' },
];

export interface PatternTask {
  sequence: PatternItem[];
  answer: PatternItem;
  options: PatternItem[];
}

export function generatePatternTask(age: AgeGroup, level: DifficultyLevel = 1): PatternTask {
  const shuffled = [...PATTERN_POOL].sort(() => Math.random() - 0.5);
  const A = shuffled[0];
  const B = shuffled[1];
  const C = shuffled[2];
  const D = shuffled[3];

  let seq: PatternItem[];
  let answer: PatternItem;
  let options: PatternItem[];

  if (level === 1 && age === '3-4') {
    seq = [A, B, A, B];
    answer = A;
    options = [A, B, C];
  } else if (level === 1 || (level === 2 && Math.random() > 0.5)) {
    seq = [A, A, B, A, A];
    answer = B;
    options = [A, B, C];
  } else if (level === 2) {
    seq = [A, B, C, A, B];
    answer = C;
    options = [A, B, C];
  } else {
    if (Math.random() > 0.5) {
      seq = [A, B, C, D, A];
      answer = B;
    } else {
      seq = [A, B, B, A, B];
      answer = B;
    }
    options = [A, B, C, D];
  }
  return {
    sequence: seq,
    answer,
    options,
  };
}

export type SortCategory = 'sky' | 'road' | 'water';

export interface SortItem {
  name: string;
  category: SortCategory;
  artKey: 'rocket' | 'cloud' | 'car' | 'firetruck' | 'train' | 'fish' | 'boat' | 'turtle' | 'bee' | 'star';
}

export const SORT_ITEMS: SortItem[] = [
  { name: 'Tên lửa', category: 'sky', artKey: 'rocket' },
  { name: 'Đám mây', category: 'sky', artKey: 'cloud' },
  { name: 'Ong vàng', category: 'sky', artKey: 'bee' },
  { name: 'Ngôi sao', category: 'sky', artKey: 'star' },
  { name: 'Ô tô tải', category: 'road', artKey: 'car' },
  { name: 'Xe cứu hỏa', category: 'road', artKey: 'firetruck' },
  { name: 'Tàu hỏa', category: 'road', artKey: 'train' },
  { name: 'Con cá', category: 'water', artKey: 'fish' },
  { name: 'Thuyền buồm', category: 'water', artKey: 'boat' },
  { name: 'Rùa con', category: 'water', artKey: 'turtle' },
];

export function generateSortTask(level: DifficultyLevel = 1): SortItem[] {
  const desired = level === 1 ? 3 : level === 2 ? 4 : 6;
  return [...SORT_ITEMS].sort(() => Math.random() - 0.5).slice(0, desired);
}

export interface PuzzleSlot {
  id: string;
  shape: 'rect' | 'triangle' | 'circle' | 'semicircle';
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  color: string;
}

export interface PuzzleBlueprint {
  id: string;
  title: string;
  spokenIntro: string;
  slots: PuzzleSlot[];
}

export const PUZZLE_BLUEPRINTS: PuzzleBlueprint[] = [
  {
    id: 'rocket',
    title: 'Tên Lửa Vũ Trụ',
    spokenIntro: 'Hãy ghép các khối gỗ thành chiếc tên lửa thật oai nhé!',
    slots: [
      { id: 'nose', shape: 'triangle', x: 640, y: 205, w: 96, h: 74, angle: 0, color: '#F26B5B' },
      { id: 'body', shape: 'rect', x: 640, y: 310, w: 92, h: 136, angle: 0, color: '#FFD166' },
      { id: 'window', shape: 'circle', x: 640, y: 292, w: 46, h: 46, angle: 0, color: '#5AA9E6' },
      { id: 'finL', shape: 'triangle', x: 565, y: 355, w: 54, h: 64, angle: -0.2, color: '#4ECDC4' },
      { id: 'finR', shape: 'triangle', x: 715, y: 355, w: 54, h: 64, angle: 0.2, color: '#4ECDC4' },
    ],
  },
  {
    id: 'house',
    title: 'Ngôi Nhà Ấm Áp',
    spokenIntro: 'Chúng mình cùng xây ngôi nhà cho gia đình nào!',
    slots: [
      { id: 'roof', shape: 'triangle', x: 640, y: 225, w: 200, h: 90, angle: 0, color: '#F26B5B' },
      { id: 'wall', shape: 'rect', x: 640, y: 345, w: 164, h: 145, angle: 0, color: '#FFF0C2' },
      { id: 'door', shape: 'rect', x: 640, y: 375, w: 48, h: 82, angle: 0, color: '#D9A76A' },
      { id: 'sun', shape: 'circle', x: 790, y: 200, w: 56, h: 56, angle: 0, color: '#FFB703' },
    ],
  },
  {
    id: 'truck',
    title: 'Xe Tải Công Trường',
    spokenIntro: 'Bé hãy lắp ghép chiếc xe tải chở hàng nhé!',
    slots: [
      { id: 'bed', shape: 'rect', x: 585, y: 300, w: 130, h: 82, angle: 0, color: '#FFB703' },
      { id: 'cab', shape: 'rect', x: 702, y: 312, w: 86, h: 74, angle: 0, color: '#5AA9E6' },
      { id: 'w1', shape: 'circle', x: 565, y: 372, w: 56, h: 56, angle: 0, color: '#524842' },
      { id: 'w2', shape: 'circle', x: 705, y: 372, w: 56, h: 56, angle: 0, color: '#524842' },
    ],
  },
  {
    id: 'robot',
    title: 'Bạn Robot Vui Tính',
    spokenIntro: 'Cùng lắp bạn Robot thông minh cho {name} nào!',
    slots: [
      { id: 'head', shape: 'rect', x: 640, y: 215, w: 86, h: 72, angle: 0, color: '#4ECDC4' },
      { id: 'body', shape: 'rect', x: 640, y: 315, w: 112, h: 112, angle: 0, color: '#5AA9E6' },
      { id: 'heart', shape: 'circle', x: 640, y: 315, w: 46, h: 46, angle: 0, color: '#F26B5B' },
      { id: 'legL', shape: 'rect', x: 610, y: 405, w: 36, h: 58, angle: 0, color: '#FFB703' },
      { id: 'legR', shape: 'rect', x: 670, y: 405, w: 36, h: 58, angle: 0, color: '#FFB703' },
    ],
  },
  {
    id: 'boat',
    title: 'Thuyền Buồm Ra Khơi',
    spokenIntro: 'Ghép chiếc thuyền buồm lướt sóng ra biển lớn nào!',
    slots: [
      { id: 'sail1', shape: 'triangle', x: 615, y: 255, w: 96, h: 118, angle: 0, color: '#FFFDF7' },
      { id: 'sail2', shape: 'triangle', x: 700, y: 270, w: 68, h: 92, angle: 0, color: '#FFD166' },
      { id: 'hull', shape: 'rect', x: 645, y: 356, w: 196, h: 60, angle: 0, color: '#F26B5B' },
    ],
  },
  {
    id: 'dino',
    title: 'Khủng Long Cổ Dài',
    spokenIntro: 'Ghép các khối gỗ thành bạn khủng long đáng yêu nhé!',
    slots: [
      { id: 'head', shape: 'circle', x: 715, y: 210, w: 58, h: 58, angle: 0, color: '#6BCB77' },
      { id: 'neck', shape: 'rect', x: 690, y: 278, w: 42, h: 86, angle: -0.15, color: '#6BCB77' },
      { id: 'body', shape: 'rect', x: 615, y: 342, w: 132, h: 78, angle: 0, color: '#4ECDC4' },
      { id: 'tail', shape: 'triangle', x: 525, y: 348, w: 72, h: 48, angle: -1.5, color: '#FFD166' },
    ],
  },
  {
    id: 'castle',
    title: 'Lâu Đài Cổ Tích',
    spokenIntro: 'Cùng xây lâu đài cổ tích thật lộng lẫy nào!',
    slots: [
      { id: 'keep', shape: 'rect', x: 640, y: 344, w: 150, h: 120, angle: 0, color: '#FFF0C2' },
      { id: 'towerL', shape: 'rect', x: 536, y: 324, w: 52, h: 160, angle: 0, color: '#D0BFFF' },
      { id: 'towerR', shape: 'rect', x: 744, y: 324, w: 52, h: 160, angle: 0, color: '#D0BFFF' },
      { id: 'roofL', shape: 'triangle', x: 536, y: 214, w: 66, h: 62, angle: 0, color: '#F26B5B' },
      { id: 'roofR', shape: 'triangle', x: 744, y: 214, w: 66, h: 62, angle: 0, color: '#F26B5B' },
    ],
  },
  {
    id: 'butterfly',
    title: 'Bướm Cầu Vồng',
    spokenIntro: 'Ghép bạn bướm cầu vồng xinh đẹp tung bay nào!',
    slots: [
      { id: 'body', shape: 'rect', x: 640, y: 316, w: 36, h: 136, angle: 0, color: '#8D5B32' },
      { id: 'topL', shape: 'circle', x: 574, y: 266, w: 94, h: 94, angle: 0, color: '#FF9EBB' },
      { id: 'topR', shape: 'circle', x: 706, y: 266, w: 94, h: 94, angle: 0, color: '#FF9EBB' },
      { id: 'botL', shape: 'circle', x: 586, y: 354, w: 68, h: 68, angle: 0, color: '#FFD166' },
      { id: 'botR', shape: 'circle', x: 694, y: 354, w: 68, h: 68, angle: 0, color: '#FFD166' },
    ],
  },
];

export interface MemoryCardSpec {
  pairId: string;
  artKey: string;
  label: string;
  color: string;
}

const MEMORY_POOL: MemoryCardSpec[] = [
  { pairId: 'dino', artKey: 'dino', label: 'Khủng long', color: '#D8F3DC' },
  { pairId: 'rocket', artKey: 'rocket', label: 'Tên lửa', color: '#FFE3D8' },
  { pairId: 'firetruck', artKey: 'firetruck', label: 'Xe cứu hỏa', color: '#FFD9E2' },
  { pairId: 'puppy', artKey: 'puppy', label: 'Cún con', color: '#FFF0C2' },
  { pairId: 'cat', artKey: 'cat', label: 'Mèo con', color: '#FFE7BD' },
  { pairId: 'fish', artKey: 'fish', label: 'Cá vàng', color: '#D2E9FF' },
  { pairId: 'flower', artKey: 'flower', label: 'Bông hoa', color: '#FFE4EE' },
  { pairId: 'train', artKey: 'train', label: 'Tàu hỏa', color: '#CFEFFF' },
  { pairId: 'elephant', artKey: 'elephant', label: 'Voi con', color: '#E2E9FF' },
  { pairId: 'boat', artKey: 'boat', label: 'Thuyền buồm', color: '#D6F6F2' },
  { pairId: 'bee', artKey: 'bee', label: 'Ong vàng', color: '#FFF5C2' },
  { pairId: 'star_lantern', artKey: 'star_lantern', label: 'Đèn sao', color: '#FFEDD5' },
];

export function generateMemoryDeck(level: DifficultyLevel = 1): MemoryCardSpec[] {
  const pairCount = level === 1 ? 3 : level === 2 ? 4 : 6;
  const chosen = [...MEMORY_POOL].sort(() => Math.random() - 0.5).slice(0, pairCount);
  const deck = [...chosen, ...chosen];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
