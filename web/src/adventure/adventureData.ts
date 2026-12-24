import { DifficultyLevel, WorldId } from '../state/store';
import {
  CustomVehicleConfig,
  DEFAULT_CUSTOM_VEHICLE,
} from '../data/vehicleWorldData';
import { DinoSpeciesId } from '../data/dinoWorldData';
import type { FunnyHatId } from '../graphics/painter';

export type AdventureChapterId =
  | 'dino_valley'
  | 'treasure_beach'
  | 'candy_hills'
  | 'home_twilight';

export type QuestKind =
  | 'dino_feed'
  | 'letter_gate'
  | 'math_bridge'
  | 'fossil_dig'
  | 'fire_rescue'
  | 'word_train'
  | 'dino_clinic'
  | 'math_balance'
  | 'family_camp';

export interface AdventureChapterSpec {
  id: AdventureChapterId;
  index: number;
  title: string;
  shortTitle: string;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  farHill: string;
  nearHill: string;
  groundColor: string;
  roadColor: string;
  accent: string;
  isNight: boolean;
  stops: [QuestKind, QuestKind];
  hasFamilyCampFinale: boolean;
  introText: string;
  introClipId: string;
  rewardLabel: string;
  rewardUnlock: {
    dino?: DinoSpeciesId;
    hat?: FunnyHatId;
    paint?: string;
    wheel?: CustomVehicleConfig['wheel'];
  };
}

export const ADVENTURE_CHAPTERS: AdventureChapterSpec[] = [
  {
    id: 'dino_valley',
    index: 0,
    title: 'Chặng 1: Thung Lũng Khủng Long',
    shortTitle: 'Khủng Long',
    skyTop: '#8ED8F8',
    skyMid: '#C9F0FF',
    skyBot: '#FFF5D6',
    farHill: '#95D5B2',
    nearHill: '#63B88E',
    groundColor: '#52B788',
    roadColor: '#75665B',
    accent: '#FFD166',
    isNight: false,
    stops: ['dino_feed', 'letter_gate'],
    hasFamilyCampFinale: false,
    introText: 'Chặng một! Thung lũng Khủng long nè! Giữ nút chạy lên đường nào!',
    introClipId: 'adv_ch1_intro',
    rewardLabel: 'Mở bạn Khủng Long Cổ Dài & Nón Vương Miện!',
    rewardUnlock: { dino: 'longneck', hat: 'crown' },
  },
  {
    id: 'treasure_beach',
    index: 1,
    title: 'Chặng 2: Bãi Biển Kho Báu',
    shortTitle: 'Kho Báu',
    skyTop: '#6EC5EB',
    skyMid: '#B9E8F7',
    skyBot: '#FFE8B6',
    farHill: '#64DFDF',
    nearHill: '#54C5C8',
    groundColor: '#F4D35E',
    roadColor: '#817165',
    accent: '#FF9F1C',
    isNight: false,
    stops: ['math_bridge', 'fossil_dig'],
    hasFamilyCampFinale: false,
    introText: 'Chặng hai! Bãi biển Kho báu nè! Lái xe đi tìm rương vàng nha!',
    introClipId: 'adv_ch2_intro',
    rewardLabel: 'Mở Bánh Vàng & Bạn Khủng Long Ba Sừng!',
    rewardUnlock: { dino: 'triceratops', wheel: 'gold' },
  },
  {
    id: 'candy_hills',
    index: 2,
    title: 'Chặng 3: Đồi Kẹo Cầu Vồng',
    shortTitle: 'Đồi Kẹo',
    skyTop: '#FFC2DD',
    skyMid: '#FFE0EE',
    skyBot: '#FFF6E5',
    farHill: '#FFB8D2',
    nearHill: '#C9A7EB',
    groundColor: '#9CE5C4',
    roadColor: '#7D6A7B',
    accent: '#FF6B8A',
    isNight: false,
    stops: ['fire_rescue', 'word_train'],
    hasFamilyCampFinale: false,
    introText: 'Chặng ba! Đồi Kẹo Cầu Vồng nè! Chạy xe thôi nào!',
    introClipId: 'adv_ch3_intro',
    rewardLabel: 'Mở Màu Sơn Cầu Vồng & Khủng Long Gai Lưng!',
    rewardUnlock: { dino: 'stego', paint: 'rainbow', hat: 'party' },
  },
  {
    id: 'home_twilight',
    index: 3,
    title: 'Chặng 4: Đường Về Nhà Ba Má',
    shortTitle: 'Về Nhà',
    skyTop: '#1D2F59',
    skyMid: '#37507A',
    skyBot: '#7B6D8D',
    farHill: '#2E4F4F',
    nearHill: '#26463B',
    groundColor: '#2D6A4F',
    roadColor: '#4E4642',
    accent: '#FFD166',
    isNight: true,
    stops: ['dino_clinic', 'math_balance'],
    hasFamilyCampFinale: true,
    introText: 'Chặng bốn! Đường về nhà cùng Ba Má nè! Cố lên nha con!',
    introClipId: 'adv_ch4_intro',
    rewardLabel: 'Cả nhà sum họp! Mở Khủng Long Giáp Sắt & Bánh Khổng Lồ!',
    rewardUnlock: { dino: 'ankylo', wheel: 'monster', hat: 'cowboy' },
  },
];

export const QUEST_VOICE_MAP: Record<
  QuestKind,
  { text: string; clipId: string; title: string; starWorld: WorldId }
> = {
  dino_feed: {
    text: 'Bạn khủng long đói bụng rồi! Chạm đồ ăn hợp với bạn để mở cổng nha!',
    clipId: 'adv_q_dino_feed',
    title: 'Cho Khủng Long Ăn',
    starWorld: 'dino',
  },
  letter_gate: {
    text: 'Quái vật Măm Măm giữ cầu kìa! Đưa đúng bánh chữ cái để hạ cầu nha!',
    clipId: 'adv_q_letter_gate',
    title: 'Cầu Chữ Cái Măm Măm',
    starWorld: 'letters',
  },
  math_bridge: {
    text: 'Cầu báu vật đang đóng! Chạm đếm rồi chọn đúng con số để mở cầu nha!',
    clipId: 'adv_q_math_bridge',
    title: 'Cầu Đếm Báu Vật',
    starWorld: 'math',
  },
  fossil_dig: {
    text: 'Quét sạch cát rồi lật tìm hai thẻ giống nhau để lấy chìa khóa vàng nha!',
    clipId: 'adv_q_fossil_dig',
    title: 'Đào Kho Báu Cát Vàng',
    starWorld: 'logic',
  },
  fire_rescue: {
    text: 'Có lửa chặn đường rồi! Chạm giữ ngọn lửa xịt nước dập tắt nha!',
    clipId: 'adv_q_fire_rescue',
    title: 'Xịt Nước Dập Lửa',
    starWorld: 'town',
  },
  word_train: {
    text: 'Tàu ghép từ đang chờ! Chạm hoặc kéo thùng chữ lên toa tàu nha!',
    clipId: 'adv_q_word_train',
    title: 'Đoàn Tàu Ghép Từ',
    starWorld: 'letters',
  },
  dino_clinic: {
    text: 'Bạn khủng long bị đau chút xíu! Chọn dụng cụ bên phải khám cho bạn nha!',
    clipId: 'adv_q_dino_clinic',
    title: 'Khám Bạn Khủng Long',
    starWorld: 'dino',
  },
  math_balance: {
    text: 'Chạm quả cân bỏ lên đĩa cho cân thăng bằng để mang quà về nhà nha!',
    clipId: 'adv_q_math_balance',
    title: 'Cân Quà Về Nhà',
    starWorld: 'math',
  },
  family_camp: {
    text: 'Về tới nhà với Ba Má rồi! Đọc thẻ yêu thương rồi bấm trái tim nha con!',
    clipId: 'adv_q_family_camp',
    title: 'Tiệc Về Nhà Ba Má',
    starWorld: 'family',
  },
};

export function getChapterRoadLength(level: DifficultyLevel): number {
  return level === 1 ? 2800 : level === 2 ? 3300 : 3800;
}

export function getChapterStopPositions(roadLength: number): [number, number] {
  return [Math.round(roadLength * 0.34), Math.round(roadLength * 0.7)];
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Computes road elevation in [470, 560], smoothly flattened to 530 at the start,
 * around each roadside quest stop (|x - stopX| < 210), and near the finish camp.
 */
export function sampleAdventureTerrainY(
  worldX: number,
  chapterIdx: number,
  stopXs: number[],
  roadLength: number
): number {
  const safeX = Math.max(0, Math.min(roadLength + 200, worldX));
  const baseFlatY = 530;

  let wave = 0;
  const ch = ((chapterIdx % 4) + 4) % 4;
  if (ch === 0) {
    wave = Math.sin(safeX * 0.0044) * 28 + Math.sin(safeX * 0.009) * 11;
  } else if (ch === 1) {
    wave = Math.sin(safeX * 0.0038) * 22 + Math.cos(safeX * 0.0078) * 10;
  } else if (ch === 2) {
    wave = Math.sin(safeX * 0.0052) * 32 + Math.sin(safeX * 0.0105) * 10;
  } else {
    wave = Math.sin(safeX * 0.0042) * 24 + Math.sin(safeX * 0.0086) * 12;
  }

  // Smooth flatten envelope at start, finish, and every stop zone
  let factor = 1;
  if (safeX < 300) {
    factor = Math.min(factor, smoothstep01((safeX - 160) / 140));
  }
  const distEnd = roadLength - safeX;
  if (distEnd < 300) {
    factor = Math.min(factor, smoothstep01((distEnd - 160) / 140));
  }
  for (const sx of stopXs) {
    const d = Math.abs(safeX - sx);
    if (d < 210) {
      factor = Math.min(factor, smoothstep01((d - 110) / 100));
    }
  }

  const raw = baseFlatY + wave * factor;
  return Math.max(470, Math.min(560, raw));
}

export interface AdventureWheelPose {
  groundY: number;
  pitch: number;
  rearY: number;
  frontY: number;
}

export function sampleAdventureWheelPose(
  worldX: number,
  chapterIdx: number,
  stopXs: number[],
  roadLength: number,
  wheelbase = 66
): AdventureWheelPose {
  const half = wheelbase * 0.5;
  const rearY = sampleAdventureTerrainY(worldX - half, chapterIdx, stopXs, roadLength);
  const frontY = sampleAdventureTerrainY(worldX + half, chapterIdx, stopXs, roadLength);
  return {
    groundY: (rearY + frontY) * 0.5,
    pitch: Math.atan2(frontY - rearY, wheelbase),
    rearY,
    frontY,
  };
}

export type RoadPropKind = 'ramp' | 'star' | 'duck' | 'mud' | 'waterfall' | 'turbo';

export interface RoadProp {
  id: number;
  kind: RoadPropKind;
  x: number;
  yOffset: number;
  collected: boolean;
  triggered: boolean;
}

function isAwayFromStops(x: number, stopXs: number[], minClearance: number): boolean {
  for (const sx of stopXs) {
    if (Math.abs(x - sx) < minClearance) return false;
  }
  return true;
}

/**
 * Generates playful props (ramp + star arc, duck, turbo, mud + waterfall wash)
 * strictly inside driving segments, keeping at least 220px clearance from every stopX.
 */
export function generateRoadProps(
  roadLength: number,
  chapterIdx: number,
  level: DifficultyLevel,
  stopXs: number[]
): RoadProp[] {
  const props: RoadProp[] = [];
  let id = 1;
  const minClear = 220;
  const [s1, s2] = stopXs;

  // Segment 1: start -> stop1 (ramp + star arc + duck)
  const seg1Start = 300;
  const seg1End = s1 - minClear;
  if (seg1End > seg1Start + 80) {
    const mid1 = Math.round((seg1Start + seg1End) * 0.5);
    const rampX = Math.max(seg1Start, mid1 - 70);
    props.push({ id: id++, kind: 'ramp', x: rampX, yOffset: 0, collected: false, triggered: false });
    props.push({ id: id++, kind: 'star', x: rampX + 82, yOffset: -94, collected: false, triggered: false });
    props.push({ id: id++, kind: 'star', x: rampX + 146, yOffset: -64, collected: false, triggered: false });
    const duckX = Math.min(seg1End, seg1Start + 30);
    if (Math.abs(duckX - rampX) > 60) {
      props.push({ id: id++, kind: 'duck', x: duckX, yOffset: 0, collected: false, triggered: false });
    }
  } else {
    // Fallback safe ramp placement if track is tight
    const safeRamp = Math.max(270, s1 - minClear - 10);
    props.push({ id: id++, kind: 'ramp', x: safeRamp, yOffset: 0, collected: false, triggered: false });
    props.push({ id: id++, kind: 'star', x: safeRamp + 18, yOffset: -86, collected: false, triggered: false });
  }

  // Segment 2: stop1 -> stop2 (turbo + mud + waterfall wash + stars)
  const seg2Start = s1 + minClear;
  const seg2End = s2 - minClear;
  if (seg2End > seg2Start + 240) {
    const mudX = Math.round(seg2Start + (seg2End - seg2Start) * 0.25);
    const washX = Math.min(seg2End, mudX + 220);
    props.push({ id: id++, kind: 'mud', x: mudX, yOffset: 0, collected: false, triggered: false });
    props.push({ id: id++, kind: 'waterfall', x: washX, yOffset: 0, collected: false, triggered: false });

    const turboX = Math.min(seg2End, washX + 140);
    if (turboX <= seg2End && Math.abs(turboX - washX) > 65) {
      props.push({ id: id++, kind: 'turbo', x: turboX, yOffset: -36, collected: false, triggered: false });
    } else if (seg2Start + 10 < mudX - 60) {
      props.push({ id: id++, kind: 'turbo', x: seg2Start + 10, yOffset: -36, collected: false, triggered: false });
    }

    // Extra stars in level 2/3
    const extraStars = level === 1 ? 1 : level === 2 ? 2 : 3;
    for (let i = 0; i < extraStars; i++) {
      const sx = Math.round(seg2Start + ((i + 0.5) / extraStars) * (seg2End - seg2Start));
      if (isAwayFromStops(sx, stopXs, minClear)) {
        props.push({ id: id++, kind: 'star', x: sx, yOffset: -42 - (i % 2) * 32, collected: false, triggered: false });
      }
    }
  } else if (seg2End >= seg2Start) {
    const mid2 = Math.round((seg2Start + seg2End) * 0.5);
    props.push({ id: id++, kind: 'mud', x: Math.max(seg2Start, mid2 - 40), yOffset: 0, collected: false, triggered: false });
    props.push({ id: id++, kind: 'waterfall', x: Math.min(seg2End, mid2 + 40), yOffset: 0, collected: false, triggered: false });
  }

  // Segment 3: stop2 -> finish (ramp + duck + celebration stars)
  const seg3Start = s2 + minClear;
  const seg3End = roadLength - 220;
  if (seg3End > seg3Start + 60) {
    const mid3 = Math.round((seg3Start + seg3End) * 0.5);
    props.push({ id: id++, kind: 'turbo', x: Math.max(seg3Start, mid3 - 90), yOffset: -38, collected: false, triggered: false });
    if (mid3 + 10 <= seg3End) {
      props.push({ id: id++, kind: 'duck', x: mid3 + 10, yOffset: 0, collected: false, triggered: false });
    }
    const finalStar = Math.min(seg3End, mid3 + 80);
    if (isAwayFromStops(finalStar, stopXs, minClear)) {
      props.push({ id: id++, kind: 'star', x: finalStar, yOffset: -44, collected: false, triggered: false });
    }
  }

  // Guarantee core toy set even on ultra-short bounds
  if (!props.some((p) => p.kind === 'duck')) {
    const dx = Math.round((seg1Start + Math.max(seg1Start, seg1End)) * 0.5);
    if (isAwayFromStops(dx, stopXs, 180)) {
      props.push({ id: id++, kind: 'duck', x: dx, yOffset: 0, collected: false, triggered: false });
    }
  }
  if (!props.some((p) => p.kind === 'turbo')) {
    const tx = Math.round((seg2Start + Math.max(seg2Start, seg2End)) * 0.5);
    if (isAwayFromStops(tx, stopXs, 180)) {
      props.push({ id: id++, kind: 'turbo', x: tx, yOffset: -36, collected: false, triggered: false });
    }
  }

  // Slight chapter offset flair for star heights
  if (chapterIdx % 2 === 1) {
    for (const p of props) {
      if (p.kind === 'star' && p.yOffset > -60) p.yOffset -= 10;
    }
  }

  props.sort((a, b) => a.x - b.x);
  return props.filter((p) => p.x > 260 && p.x < roadLength - 210 && isAwayFromStops(p.x, stopXs, 190));
}

export interface AdventureSave {
  chapterIdx: number;
  completedChapters: number[];
  vehicle: CustomVehicleConfig;
  dino: DinoSpeciesId;
  dinoHat: FunnyHatId;
  dinoShades: boolean;
  rescuedDinos: DinoSpeciesId[];
  tripsCompleted: number;
}

const ADVENTURE_STORAGE_KEY = 'be_kham_pha_adventure_v3';

export function createDefaultAdventureSave(): AdventureSave {
  return {
    chapterIdx: 0,
    completedChapters: [],
    vehicle: { ...DEFAULT_CUSTOM_VEHICLE },
    dino: 'trex',
    dinoHat: 'none',
    dinoShades: false,
    rescuedDinos: ['trex'],
    tripsCompleted: 0,
  };
}

export function loadAdventureSave(): AdventureSave {
  const def = createDefaultAdventureSave();
  try {
    if (typeof localStorage === 'undefined') return def;
    const raw = localStorage.getItem(ADVENTURE_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<AdventureSave>;
    const validChapter =
      typeof parsed.chapterIdx === 'number' && parsed.chapterIdx >= 0 && parsed.chapterIdx < 4
        ? Math.floor(parsed.chapterIdx)
        : 0;
    return {
      chapterIdx: validChapter,
      completedChapters: Array.isArray(parsed.completedChapters)
        ? parsed.completedChapters.filter((n) => typeof n === 'number' && n >= 0 && n < 4)
        : [],
      vehicle: {
        ...DEFAULT_CUSTOM_VEHICLE,
        ...(parsed.vehicle ?? {}),
      },
      dino: parsed.dino ?? def.dino,
      dinoHat: parsed.dinoHat ?? def.dinoHat,
      dinoShades: Boolean(parsed.dinoShades),
      rescuedDinos:
        Array.isArray(parsed.rescuedDinos) && parsed.rescuedDinos.length > 0
          ? Array.from(new Set(parsed.rescuedDinos))
          : ['trex'],
      tripsCompleted: typeof parsed.tripsCompleted === 'number' ? Math.max(0, parsed.tripsCompleted) : 0,
    };
  } catch {
    return def;
  }
}

export function saveAdventureSave(save: AdventureSave): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ADVENTURE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
