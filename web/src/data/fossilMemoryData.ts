export type FossilArtId =
  | 'trex'
  | 'longneck'
  | 'triceratops'
  | 'pterodactyl'
  | 'skeleton_trex'
  | 'skeleton_longneck'
  | 'skeleton_tri'
  | 'dino_egg'
  | 'dump_truck'
  | 'fire_truck'
  | 'ice_cream_truck'
  | 'train'
  | 'rocket'
  | 'helicopter'
  | 'puppy'
  | 'elephant';

export type FossilCardKind =
  | 'pair'
  | 'surprise_duck'
  | 'surprise_mole'
  | 'surprise_xray'
  | 'surprise_wind'
  | 'surprise_chili';

export interface FossilCardSpec {
  kind: FossilCardKind;
  pairId: string;
  artId?: FossilArtId;
  label: string;
  bg: string;
  accent: string;
  sfxKind?: 'dino' | 'truck' | 'train' | 'cute';
}

export type FossilBiome =
  | 'beach'
  | 'canyon'
  | 'amber_cave'
  | 'fern_jungle'
  | 'volcano'
  | 'rainbow_treasure';

export interface FossilStageConfig {
  id: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  biome: FossilBiome;
  cols: number;
  rows: number;
  pairCount: number;
  surprises: Array<Exclude<FossilCardKind, 'pair'>>;
  sandThickness: 1 | 2;
  rewardDino: 'trex' | 'longneck' | 'triceratops';
  skyTop: string;
  skyBot: string;
  frameColor: string;
  pitBg: string;
  sandA: string;
  sandB: string;
}

export const FOSSIL_STAGES: FossilStageConfig[] = [
  {
    id: 1,
    title: 'Bãi Cát Nhỏ',
    biome: 'beach',
    cols: 3,
    rows: 2,
    pairCount: 2,
    surprises: ['surprise_duck', 'surprise_mole'],
    sandThickness: 1,
    rewardDino: 'trex',
    skyTop: '#9CE3FF',
    skyBot: '#FFF1C9',
    frameColor: '#C48B50',
    pitBg: '#8B6845',
    sandA: '#F5D693',
    sandB: '#ECC77B',
  },
  {
    id: 2,
    title: 'Đồi Hóa Thạch',
    biome: 'canyon',
    cols: 4,
    rows: 2,
    pairCount: 3,
    surprises: ['surprise_duck', 'surprise_mole'],
    sandThickness: 1,
    rewardDino: 'longneck',
    skyTop: '#FFD8A8',
    skyBot: '#FFF1DE',
    frameColor: '#B56B45',
    pitBg: '#7A4F3A',
    sandA: '#E8B882',
    sandB: '#DCA66C',
  },
  {
    id: 3,
    title: 'Hang Hổ Phách',
    biome: 'amber_cave',
    cols: 4,
    rows: 3,
    pairCount: 5,
    surprises: ['surprise_xray', 'surprise_mole'],
    sandThickness: 1,
    rewardDino: 'triceratops',
    skyTop: '#4A3F72',
    skyBot: '#9B7EDE',
    frameColor: '#7D6045',
    pitBg: '#4E3B4B',
    sandA: '#DFBE7E',
    sandB: '#CEA863',
  },
  {
    id: 4,
    title: 'Rừng Dương Xỉ',
    biome: 'fern_jungle',
    cols: 4,
    rows: 3,
    pairCount: 5,
    surprises: ['surprise_wind', 'surprise_duck'],
    sandThickness: 2,
    rewardDino: 'trex',
    skyTop: '#9BE0B8',
    skyBot: '#E8F7DC',
    frameColor: '#6D8B4C',
    pitBg: '#4B5E3A',
    sandA: '#A8D07E',
    sandB: '#93BE68',
  },
  {
    id: 5,
    title: 'Núi Lửa Cổ Đại',
    biome: 'volcano',
    cols: 4,
    rows: 4,
    pairCount: 7,
    surprises: ['surprise_xray', 'surprise_chili'],
    sandThickness: 2,
    rewardDino: 'longneck',
    skyTop: '#FFAF87',
    skyBot: '#FFE0B5',
    frameColor: '#6E524B',
    pitBg: '#4F3733',
    sandA: '#C79B84',
    sandB: '#B3856E',
  },
  {
    id: 6,
    title: 'Kho Báu Huyền Thoại',
    biome: 'rainbow_treasure',
    cols: 5,
    rows: 4,
    pairCount: 8,
    surprises: ['surprise_duck', 'surprise_mole', 'surprise_xray', 'surprise_wind'],
    sandThickness: 2,
    rewardDino: 'triceratops',
    skyTop: '#AEE4FF',
    skyBot: '#FFD9E2',
    frameColor: '#C9963B',
    pitBg: '#5C435F',
    sandA: '#F7D47A',
    sandB: '#E9BE5B',
  },
];

const FOSSIL_PAIR_POOL: FossilCardSpec[] = [
  { kind: 'pair', pairId: 'trex', artId: 'trex', label: 'T-Rex', bg: '#D8F3DC', accent: '#40916C', sfxKind: 'dino' },
  { kind: 'pair', pairId: 'longneck', artId: 'longneck', label: 'Cổ Dài', bg: '#D2E9FF', accent: '#2A6F97', sfxKind: 'dino' },
  { kind: 'pair', pairId: 'triceratops', artId: 'triceratops', label: 'Ba Sừng', bg: '#FFF0C2', accent: '#E07A22', sfxKind: 'dino' },
  { kind: 'pair', pairId: 'pterodactyl', artId: 'pterodactyl', label: 'Thằn Lằn Bay', bg: '#FFE3D8', accent: '#E76F51', sfxKind: 'dino' },
  { kind: 'pair', pairId: 'skeleton_trex', artId: 'skeleton_trex', label: 'Xương T-Rex', bg: '#F2E8D5', accent: '#7D6045', sfxKind: 'dino' },
  { kind: 'pair', pairId: 'skeleton_longneck', artId: 'skeleton_longneck', label: 'Xương Cổ Dài', bg: '#EDE4D6', accent: '#7D6045', sfxKind: 'dino' },
  { kind: 'pair', pairId: 'skeleton_tri', artId: 'skeleton_tri', label: 'Xương Ba Sừng', bg: '#F5E6CC', accent: '#7D6045', sfxKind: 'dino' },
  { kind: 'pair', pairId: 'dino_egg', artId: 'dino_egg', label: 'Trứng Khủng Long', bg: '#FFF4D2', accent: '#D97B48', sfxKind: 'cute' },
  { kind: 'pair', pairId: 'dump_truck', artId: 'dump_truck', label: 'Xe Ben', bg: '#FFE7BD', accent: '#FB8500', sfxKind: 'truck' },
  { kind: 'pair', pairId: 'fire_truck', artId: 'fire_truck', label: 'Cứu Hỏa', bg: '#FFD9E2', accent: '#F25444', sfxKind: 'truck' },
  { kind: 'pair', pairId: 'ice_cream_truck', artId: 'ice_cream_truck', label: 'Xe Kem', bg: '#DCF7F3', accent: '#2A9D8F', sfxKind: 'cute' },
  { kind: 'pair', pairId: 'train', artId: 'train', label: 'Tàu Hỏa', bg: '#CFEFFF', accent: '#4ECDC4', sfxKind: 'train' },
  { kind: 'pair', pairId: 'rocket', artId: 'rocket', label: 'Tên Lửa', bg: '#FFE4EE', accent: '#F26B5B', sfxKind: 'truck' },
  { kind: 'pair', pairId: 'helicopter', artId: 'helicopter', label: 'Trực Thăng', bg: '#D6F0FF', accent: '#5AA9E6', sfxKind: 'truck' },
  { kind: 'pair', pairId: 'puppy', artId: 'puppy', label: 'Cún Con', bg: '#FFF3D6', accent: '#C97A3D', sfxKind: 'cute' },
  { kind: 'pair', pairId: 'elephant', artId: 'elephant', label: 'Voi Con', bg: '#E2E9FF', accent: '#5AA9E6', sfxKind: 'cute' },
];

const SURPRISE_SPECS: Record<Exclude<FossilCardKind, 'pair'>, FossilCardSpec> = {
  surprise_duck: {
    kind: 'surprise_duck',
    pairId: 'surprise_duck',
    label: 'Vịt Cổ Đại!',
    bg: '#FFF6B3',
    accent: '#FFB703',
  },
  surprise_mole: {
    kind: 'surprise_mole',
    pairId: 'surprise_mole',
    label: 'Chuột Chũi!',
    bg: '#F3E3D3',
    accent: '#8D5B32',
  },
  surprise_xray: {
    kind: 'surprise_xray',
    pairId: 'surprise_xray',
    label: 'Hổ Phách!',
    bg: '#FFE2B3',
    accent: '#FB8500',
  },
  surprise_wind: {
    kind: 'surprise_wind',
    pairId: 'surprise_wind',
    label: 'Chổi Thần!',
    bg: '#DCF5FF',
    accent: '#4ECDC4',
  },
  surprise_chili: {
    kind: 'surprise_chili',
    pairId: 'surprise_chili',
    label: 'Ớt Cay!',
    bg: '#FFD6DC',
    accent: '#E63946',
  },
};

export function getFossilStage(stageId: number): FossilStageConfig {
  const clamped = Math.max(1, Math.min(FOSSIL_STAGES.length, Math.round(stageId)));
  return FOSSIL_STAGES[clamped - 1];
}

export function generateFossilMemoryDeck(stageId: number): FossilCardSpec[] {
  const cfg = getFossilStage(stageId);
  const pool = [...FOSSIL_PAIR_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, cfg.pairCount);
  const deck: FossilCardSpec[] = [];
  for (const item of chosen) {
    deck.push({ ...item }, { ...item });
  }
  for (const sk of cfg.surprises) {
    deck.push({ ...SURPRISE_SPECS[sk] });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
