import { DifficultyLevel } from '../state/store';
import type { FunnyHatId } from '../graphics/painter';

export type DinoSpeciesId = 'trex' | 'longneck' | 'triceratops' | 'stego' | 'ankylo';
export type DinoDiet = 'herbivore' | 'carnivore';
export type DinoFoodId =
  | 'fern'
  | 'apple'
  | 'meat'
  | 'fish'
  | 'chili'
  | 'rainbow_candy'
  | 'berry_milk';

export interface DinoPartnerState {
  species: DinoSpeciesId;
  hat: FunnyHatId;
  shades: boolean;
  growth: 1 | 2 | 3;
  fedTotal: number;
  clean: boolean;
}

export const DEFAULT_DINO_PARTNER: DinoPartnerState = {
  species: 'trex',
  hat: 'crown',
  shades: false,
  growth: 1,
  fedTotal: 0,
  clean: true,
};

export interface DinoSpeciesSpec {
  id: DinoSpeciesId;
  name: string;
  shortName: string;
  diet: DinoDiet;
  color: string;
  accent: string;
  favFood: DinoFoodId;
  clipId?: string;
  sizeBadge: string;
  factSpeech: string;
}

export const DINO_SPECIES: DinoSpeciesSpec[] = [
  {
    id: 'trex',
    name: 'Khủng Long Bạo Chúa',
    shortName: 'T-Rex',
    diet: 'carnivore',
    color: '#52B788',
    accent: '#D8F3DC',
    favFood: 'meat',
    clipId: 'dino_trex',
    sizeBadge: 'Cao bằng xe buýt',
    factSpeech: 'Khủng long bạo chúa ăn thịt, răng rất khỏe và thích chạy siêu nhanh!',
  },
  {
    id: 'longneck',
    name: 'Khủng Long Cổ Dài',
    shortName: 'Cổ Dài',
    diet: 'herbivore',
    color: '#5AA9E6',
    accent: '#D2E9FF',
    favFood: 'fern',
    clipId: 'dino_longneck',
    sizeBadge: 'Cao bằng nhà 4 tầng',
    factSpeech: 'Khủng long cổ dài hiền lành, ăn lá trên ngọn cây cao tít!',
  },
  {
    id: 'triceratops',
    name: 'Khủng Long Ba Sừng',
    shortName: 'Ba Sừng',
    diet: 'herbivore',
    color: '#F4A261',
    accent: '#FFE5C4',
    favFood: 'apple',
    clipId: 'dino_triceratops',
    sizeBadge: 'To như voi khổng lồ',
    factSpeech: 'Khủng long ba sừng có chiếc khiên cứng và ba chiếc sừng bảo vệ bạn bè!',
  },
  {
    id: 'stego',
    name: 'Khủng Long Gai Lưng',
    shortName: 'Gai Lưng',
    diet: 'herbivore',
    color: '#2EC4B6',
    accent: '#FFD166',
    favFood: 'fern',
    clipId: undefined,
    sizeBadge: 'Dài như xe tải nhỏ',
    factSpeech: 'Khủng long gai lưng có hàng vảy hình thoi sưởi nắng và thích ăn dương xỉ!',
  },
  {
    id: 'ankylo',
    name: 'Khủng Long Giáp Sắt',
    shortName: 'Giáp Sắt',
    diet: 'herbivore',
    color: '#E07A5F',
    accent: '#F4D35E',
    favFood: 'apple',
    clipId: undefined,
    sizeBadge: 'Cứng như xe tăng mini',
    factSpeech: 'Khủng long giáp sắt có mai cứng và chiếc đuôi chùy tròn cực ngầu!',
  },
];

export function getDinoSpecies(id: DinoSpeciesId): DinoSpeciesSpec {
  return DINO_SPECIES.find((s) => s.id === id) ?? DINO_SPECIES[0];
}

export interface DinoFoodSpec {
  id: DinoFoodId;
  label: string;
  dietTag: DinoDiet | 'funny';
  color: string;
}

export const DINO_FOODS: DinoFoodSpec[] = [
  { id: 'fern', label: 'Dương Xỉ', dietTag: 'herbivore', color: '#52B788' },
  { id: 'apple', label: 'Táo Rừng', dietTag: 'herbivore', color: '#F25444' },
  { id: 'meat', label: 'Đùi Thịt', dietTag: 'carnivore', color: '#D97757' },
  { id: 'fish', label: 'Cá Cổ Đại', dietTag: 'carnivore', color: '#5AA9E6' },
  { id: 'chili', label: 'Ớt Cay', dietTag: 'funny', color: '#EF476F' },
  { id: 'rainbow_candy', label: 'Kẹo Màu', dietTag: 'funny', color: '#9B7EDE' },
  { id: 'berry_milk', label: 'Sữa Dâu', dietTag: 'funny', color: '#FF9EBB' },
];

export function getDinoFood(id: DinoFoodId): DinoFoodSpec {
  return DINO_FOODS.find((f) => f.id === id) ?? DINO_FOODS[0];
}

export function isFoodFavoriteForSpecies(
  foodId: DinoFoodId,
  speciesId: DinoSpeciesId
): 'love' | 'funny' | 'mismatch' {
  const food = getDinoFood(foodId);
  if (food.dietTag === 'funny') return 'funny';
  const spec = getDinoSpecies(speciesId);
  return food.dietTag === spec.diet ? 'love' : 'mismatch';
}

export interface AdventureBiome {
  id: 'jungle' | 'volcano' | 'lagoon';
  name: string;
  skyTop: string;
  skyBottom: string;
  hillFar: string;
  hillNear: string;
  groundTop: string;
  groundDeep: string;
  accent: string;
}

export const ADVENTURE_BIOMES: AdventureBiome[] = [
  {
    id: 'jungle',
    name: 'Rừng Dương Xỉ',
    skyTop: '#87D8F7',
    skyBottom: '#E9F9D5',
    hillFar: '#95D5B2',
    hillNear: '#74C69D',
    groundTop: '#52B788',
    groundDeep: '#40916C',
    accent: '#FFD166',
  },
  {
    id: 'volcano',
    name: 'Hẻm Núi Lửa',
    skyTop: '#FF9F68',
    skyBottom: '#FFE3A9',
    hillFar: '#E9A07D',
    hillNear: '#D97757',
    groundTop: '#B5654D',
    groundDeep: '#8D493A',
    accent: '#FFB703',
  },
  {
    id: 'lagoon',
    name: 'Hồ Sao Băng',
    skyTop: '#3A5BA0',
    skyBottom: '#9CC5F8',
    hillFar: '#6C91BF',
    hillNear: '#4D7EA8',
    groundTop: '#40916C',
    groundDeep: '#2D6A4F',
    accent: '#90E0EF',
  },
];

export function sampleDinoTerrainY(worldX: number, biomeIdx: number): number {
  const b = ((biomeIdx % ADVENTURE_BIOMES.length) + ADVENTURE_BIOMES.length) % ADVENTURE_BIOMES.length;
  let y = 516;
  if (b === 0) {
    y = 520 + Math.sin(worldX * 0.0042) * 28 + Math.sin(worldX * 0.0095 + 0.8) * 14;
  } else if (b === 1) {
    y = 518 + Math.sin(worldX * 0.0051 + 0.4) * 34 + Math.cos(worldX * 0.011) * 12;
  } else {
    y = 522 + Math.sin(worldX * 0.0038 + 1.2) * 24 + Math.sin(worldX * 0.0085) * 15;
  }
  return Math.max(445, Math.min(565, y));
}

export function sampleDinoTerrainSlope(worldX: number, biomeIdx: number): number {
  const eps = 10;
  const y1 = sampleDinoTerrainY(worldX - eps, biomeIdx);
  const y2 = sampleDinoTerrainY(worldX + eps, biomeIdx);
  return Math.atan2(y2 - y1, eps * 2);
}

export function getAdventureLength(level: DifficultyLevel): number {
  if (level === 1) return 2800;
  if (level === 2) return 3600;
  return 4400;
}

export type DinoTrackItemKind =
  | 'egg'
  | 'star'
  | 'mushroom'
  | 'chili'
  | 'mud'
  | 'waterfall'
  | 'rock';

export interface DinoTrackItem {
  id: number;
  kind: DinoTrackItemKind;
  x: number;
  yOffset: number;
  collected: boolean;
  triggered: boolean;
  color?: string;
}

export function generateAdventureItems(length: number, level: DifficultyLevel): DinoTrackItem[] {
  const items: DinoTrackItem[] = [];
  let id = 1;
  const minX = 300;
  const maxX = length - 300;
  const span = Math.max(600, maxX - minX);

  const eggCount = level === 1 ? 4 : level === 2 ? 6 : 8;
  const eggColors = ['#FFD166', '#95D5B2', '#A8DAFF', '#FF9EBB', '#F4A261', '#CDB4DB'];
  for (let i = 0; i < eggCount; i++) {
    const t = (i + 0.5) / eggCount;
    const x = Math.round(minX + t * span);
    items.push({
      id: id++,
      kind: 'egg',
      x,
      yOffset: i % 2 === 0 ? -36 : -96,
      collected: false,
      triggered: false,
      color: eggColors[i % eggColors.length],
    });
  }

  // Bouncy mushrooms paired with high-altitude star arcs
  const mushCount = level === 1 ? 3 : level === 2 ? 4 : 5;
  for (let i = 0; i < mushCount; i++) {
    const x = Math.round(minX + ((i + 0.25) / mushCount) * span * 0.92 + 60);
    const clampedX = Math.min(maxX - 180, Math.max(minX + 60, x));
    items.push({
      id: id++,
      kind: 'mushroom',
      x: clampedX,
      yOffset: 0,
      collected: false,
      triggered: false,
    });
    // Star arc overhead
    for (let s = 0; s < 3; s++) {
      items.push({
        id: id++,
        kind: 'star',
        x: clampedX + 85 + s * 64,
        yOffset: s === 1 ? -175 : -138,
        collected: false,
        triggered: false,
      });
    }
  }

  // Chili turbos
  const chiliCount = level === 1 ? 2 : 3;
  for (let i = 0; i < chiliCount; i++) {
    const x = Math.round(minX + ((i + 0.6) / (chiliCount + 0.4)) * (span - 240));
    items.push({
      id: id++,
      kind: 'chili',
      x: Math.min(maxX - 120, Math.max(minX + 80, x)),
      yOffset: -40,
      collected: false,
      triggered: false,
    });
  }

  // Mud puddles ALWAYS followed by rainbow waterfalls so kids can wash off!
  const pairCount = 2;
  for (let i = 0; i < pairCount; i++) {
    const base = Math.round(minX + (i === 0 ? 0.24 : 0.64) * span);
    const mudX = Math.min(maxX - 360, Math.max(minX + 120, base));
    const fallX = Math.min(maxX - 80, mudX + 240);
    items.push({
      id: id++,
      kind: 'mud',
      x: mudX,
      yOffset: 0,
      collected: false,
      triggered: false,
    });
    items.push({
      id: id++,
      kind: 'waterfall',
      x: fallX,
      yOffset: 0,
      collected: false,
      triggered: false,
    });
  }

  // Smashable mossy rocks
  const rockCount = level === 1 ? 2 : level === 2 ? 3 : 4;
  for (let i = 0; i < rockCount; i++) {
    const rx = Math.round(minX + ((i + 0.72) / rockCount) * (span - 180));
    const safeX = Math.min(maxX - 90, Math.max(minX + 140, rx));
    items.push({
      id: id++,
      kind: 'rock',
      x: safeX,
      yOffset: 0,
      collected: false,
      triggered: false,
    });
  }

  items.sort((a, b) => a.x - b.x);
  return items;
}

export type ClinicAilmentId = 'tooth' | 'fever' | 'scrape' | 'thorn' | 'xray_duck';
export type ClinicToolId = 'toothbrush' | 'icepack' | 'bandage' | 'tweezers' | 'xray';

export interface ClinicToolSpec {
  id: ClinicToolId;
  label: string;
  color: string;
  hint: string;
}

export const CLINIC_TOOLS: ClinicToolSpec[] = [
  { id: 'toothbrush', label: 'Bàn Chải', color: '#4ECDC4', hint: 'Chải sạch răng' },
  { id: 'icepack', label: 'Túi Đá', color: '#5AA9E6', hint: 'Chườm trán hạ sốt' },
  { id: 'bandage', label: 'Băng Sao', color: '#FF9EBB', hint: 'Dán vết xước' },
  { id: 'tweezers', label: 'Nhíp Sao', color: '#FFD166', hint: 'Gắp gai nhọn' },
  { id: 'xray', label: 'X-Quang', color: '#F4A261', hint: 'Soi bụng tìm vịt' },
];

export interface ClinicAilmentSpec {
  id: ClinicAilmentId;
  requiredTool: ClinicToolId;
  symptomText: string;
  curedText: string;
  dx: number;
  dy: number;
}

export const CLINIC_AILMENTS: Record<ClinicAilmentId, ClinicAilmentSpec> = {
  tooth: {
    id: 'tooth',
    requiredTool: 'toothbrush',
    symptomText: 'Răng bạn bị dính vụn kẹo rồi! Dùng Bàn Chải nha!',
    curedText: 'Răng sáng bóng luôn!',
    dx: 72,
    dy: -86,
  },
  fever: {
    id: 'fever',
    requiredTool: 'icepack',
    symptomText: 'Trán bạn hơi nóng! Dùng Túi Đá chườm mát nha!',
    curedText: 'Mát quá, hết sốt rồi!',
    dx: 38,
    dy: -146,
  },
  scrape: {
    id: 'scrape',
    requiredTool: 'bandage',
    symptomText: 'Bạn bị xước nhẹ! Dán Băng Sao xinh nha!',
    curedText: 'Băng sao đẹp quá!',
    dx: -30,
    dy: -60,
  },
  thorn: {
    id: 'thorn',
    requiredTool: 'tweezers',
    symptomText: 'Có gai nhọn dính chân! Dùng Nhíp Sao gắp ra nha!',
    curedText: 'Gắp xong gai rồi!',
    dx: -18,
    dy: -18,
  },
  xray_duck: {
    id: 'xray_duck',
    requiredTool: 'xray',
    symptomText: 'Bụng bạn kêu chít chít! Chiếu X-Quang xem có gì nha!',
    curedText: 'Ôi! Có chú vịt vàng trong bụng nè!',
    dx: 10,
    dy: -72,
  },
};

export interface ClinicCase {
  speciesId: DinoSpeciesId;
  ailments: ClinicAilmentId[];
}

export function generateClinicCase(
  level: DifficultyLevel,
  speciesId: DinoSpeciesId,
  seedOffset = 0
): ClinicCase {
  const count: number = level;
  const all: ClinicAilmentId[] = ['xray_duck', 'tooth', 'fever', 'scrape', 'thorn'];
  const speciesIdx = DINO_SPECIES.findIndex((s) => s.id === speciesId);
  const start = (Math.max(0, speciesIdx) + seedOffset) % all.length;

  const picked: ClinicAilmentId[] = [];
  if (count >= 2) {
    // Prioritize fun signature ailments at level 2 & 3
    picked.push(seedOffset % 2 === 0 ? 'xray_duck' : 'tooth');
  }
  for (let i = 0; i < all.length && picked.length < count; i++) {
    const candidate = all[(start + i) % all.length];
    if (!picked.includes(candidate)) {
      picked.push(candidate);
    }
  }
  return { speciesId, ailments: picked };
}
