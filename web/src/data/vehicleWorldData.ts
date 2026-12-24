import { DifficultyLevel } from '../state/store';

export type VehicleBodyType = 'racer' | 'dump' | 'fire' | 'ice_cream' | 'police';
export type VehicleWheelType = 'normal' | 'monster' | 'candy' | 'gold';
export type VehicleRoofType = 'none' | 'crown' | 'propeller' | 'siren' | 'ice_cream' | 'rocket';
export type VehicleDecalType = 'none' | 'star' | 'bolt' | 'heart' | 'shades';

export interface CustomVehicleConfig {
  body: VehicleBodyType;
  paint: string; // hex or 'rainbow'
  wheel: VehicleWheelType;
  roof: VehicleRoofType;
  decal: VehicleDecalType;
}

export const DEFAULT_CUSTOM_VEHICLE: CustomVehicleConfig = {
  body: 'racer',
  paint: '#FF595E',
  wheel: 'normal',
  roof: 'crown',
  decal: 'star',
};

export const VEHICLE_BODIES: Array<{ id: VehicleBodyType; label: string }> = [
  { id: 'racer', label: 'Xe Đua' },
  { id: 'dump', label: 'Xe Ben' },
  { id: 'fire', label: 'Cứu Hỏa' },
  { id: 'ice_cream', label: 'Xe Kem' },
  { id: 'police', label: 'Cảnh Sát' },
];

export const VEHICLE_PAINTS: Array<{ id: string; label: string; swatch: string }> = [
  { id: '#FF595E', label: 'Đỏ', swatch: '#FF595E' },
  { id: '#FFB703', label: 'Vàng', swatch: '#FFB703' },
  { id: '#4ECDC4', label: 'Ngọc', swatch: '#4ECDC4' },
  { id: '#5AA9E6', label: 'Xanh', swatch: '#5AA9E6' },
  { id: '#9B7EDE', label: 'Tím', swatch: '#9B7EDE' },
  { id: 'rainbow', label: 'Cầu Vồng', swatch: '#FF9EBB' },
];

export const VEHICLE_WHEELS: Array<{ id: VehicleWheelType; label: string }> = [
  { id: 'normal', label: 'Thường' },
  { id: 'monster', label: 'Khổng Lồ' },
  { id: 'candy', label: 'Bánh Kẹo' },
  { id: 'gold', label: 'Bánh Vàng' },
];

export const VEHICLE_ROOFS: Array<{ id: VehicleRoofType; label: string }> = [
  { id: 'none', label: 'Trống' },
  { id: 'crown', label: 'Vương Miện' },
  { id: 'propeller', label: 'Chong Chóng' },
  { id: 'siren', label: 'Đèn Còi' },
  { id: 'ice_cream', label: 'Cây Kem' },
  { id: 'rocket', label: 'Tên Lửa' },
];

export const VEHICLE_DECALS: Array<{ id: VehicleDecalType; label: string }> = [
  { id: 'none', label: 'Trơn' },
  { id: 'star', label: 'Sao' },
  { id: 'bolt', label: 'Sấm Sét' },
  { id: 'heart', label: 'Tim' },
  { id: 'shades', label: 'Kính Ngầu' },
];

export function randomFunnyVehicle(): CustomVehicleConfig {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    body: pick(VEHICLE_BODIES).id,
    paint: pick(VEHICLE_PAINTS).id,
    wheel: pick(VEHICLE_WHEELS).id,
    roof: pick(VEHICLE_ROOFS.filter((r) => r.id !== 'none')).id,
    decal: pick(VEHICLE_DECALS.filter((d) => d.id !== 'none')).id,
  };
}

export interface DriveBiome {
  id: string;
  label: string;
  skyTop: string;
  skyBot: string;
  hillColor: string;
  groundColor: string;
  roadColor: string;
  isNight: boolean;
}

export const DRIVE_BIOMES: DriveBiome[] = [
  {
    id: 'sunny',
    label: 'Đồi Nắng',
    skyTop: '#9CE3FF',
    skyBot: '#FFF4D2',
    hillColor: '#95D5B2',
    groundColor: '#74C69D',
    roadColor: '#6F655E',
    isNight: false,
  },
  {
    id: 'beach',
    label: 'Biển Xanh',
    skyTop: '#8ECAE6',
    skyBot: '#FFE8B6',
    hillColor: '#64DFDF',
    groundColor: '#F4D35E',
    roadColor: '#7D7067',
    isNight: false,
  },
  {
    id: 'candy',
    label: 'Đồi Kẹo',
    skyTop: '#FFD6E8',
    skyBot: '#FFF3E2',
    hillColor: '#FFCCE1',
    groundColor: '#A8E6CF',
    roadColor: '#7A6A78',
    isNight: false,
  },
  {
    id: 'night',
    label: 'Phố Đêm',
    skyTop: '#162440',
    skyBot: '#274469',
    hillColor: '#2D4F3E',
    groundColor: '#1E3A2F',
    roadColor: '#4A4542',
    isNight: true,
  },
];

export function sampleTerrainY(worldX: number, biomeIdx: number): number {
  const safeX = Math.max(0, worldX);
  const fadeIn = Math.min(1, safeX / 260);
  let wave = 0;
  if (biomeIdx === 0) {
    wave = Math.sin(safeX * 0.0042) * 34 + Math.sin(safeX * 0.0095) * 14;
  } else if (biomeIdx === 1) {
    wave = Math.sin(safeX * 0.0036) * 24 + Math.cos(safeX * 0.008) * 12;
  } else if (biomeIdx === 2) {
    wave = Math.sin(safeX * 0.0052) * 40 + Math.sin(safeX * 0.011) * 12;
  } else {
    wave = Math.sin(safeX * 0.0045) * 28 + Math.sin(safeX * 0.01) * 16;
  }
  const raw = 516 + wave * fadeIn;
  return Math.max(445, Math.min(565, raw));
}

export function sampleTerrainSlope(worldX: number, biomeIdx: number): number {
  const y1 = sampleTerrainY(worldX - 14, biomeIdx);
  const y2 = sampleTerrainY(worldX + 14, biomeIdx);
  return Math.atan2(y2 - y1, 28);
}

export type TrackObjectKind = 'ramp' | 'star' | 'icecream' | 'turbo' | 'mud' | 'carwash' | 'duck';

export interface TrackObject {
  id: number;
  kind: TrackObjectKind;
  x: number;
  yOffset: number;
  collected?: boolean;
  triggered?: boolean;
}

export function getTrackLength(level: DifficultyLevel): number {
  return level === 1 ? 2600 : level === 2 ? 3600 : 4600;
}

export function generateTrackObjects(trackLength: number, level: DifficultyLevel): TrackObject[] {
  const list: TrackObject[] = [];
  let id = 1;
  const start = 440;
  const end = trackLength - 320;
  const step = level === 1 ? 290 : level === 2 ? 265 : 245;

  const mudX = Math.round(start + (end - start) * 0.42);
  const washX = Math.min(end - 120, mudX + 360);

  let placedMud = false;
  let placedWash = false;

  for (let x = start; x <= end; x += step) {
    if (!placedMud && x >= mudX - 80) {
      list.push({ id: id++, kind: 'mud', x: mudX, yOffset: 0 });
      placedMud = true;
      continue;
    }
    if (!placedWash && x >= washX - 80) {
      list.push({ id: id++, kind: 'carwash', x: washX, yOffset: 0 });
      placedWash = true;
      continue;
    }
    const slot = id % 5;
    if (slot === 1) {
      list.push({ id: id++, kind: 'ramp', x, yOffset: 0 });
      list.push({ id: id++, kind: 'star', x: x + 95, yOffset: -92 });
    } else if (slot === 2) {
      list.push({ id: id++, kind: 'star', x, yOffset: -36 });
      list.push({ id: id++, kind: 'duck', x: x + 78, yOffset: 0 });
    } else if (slot === 3) {
      list.push({ id: id++, kind: 'turbo', x, yOffset: -32 });
    } else if (slot === 4) {
      list.push({ id: id++, kind: 'icecream', x, yOffset: -36 });
    } else {
      list.push({ id: id++, kind: 'star', x, yOffset: -38 });
    }
  }

  if (!placedMud) list.push({ id: id++, kind: 'mud', x: mudX, yOffset: 0 });
  if (!placedWash) list.push({ id: id++, kind: 'carwash', x: washX, yOffset: 0 });
  return list;
}

export interface RailStation {
  id: 'dino' | 'space' | 'ice' | 'beach';
  label: string;
  cargo: string;
  x: number;
  y: number;
  color: string;
}

export const RAIL_STATIONS: RailStation[] = [
  { id: 'dino', label: 'Ga Khủng Long', cargo: 'Trứng Khủng Long', x: 245, y: 248, color: '#6BCB77' },
  { id: 'space', label: 'Ga Vũ Trụ', cargo: 'Sao Tên Lửa', x: 1035, y: 248, color: '#5AA9E6' },
  { id: 'ice', label: 'Ga Kem Ngọt', cargo: 'Kem Cầu Vồng', x: 245, y: 520, color: '#FF9EBB' },
  { id: 'beach', label: 'Ga Bãi Biển', cargo: 'Vịt Cao Su', x: 1035, y: 520, color: '#FFD166' },
];

export interface VehiclePhysicsStats {
  maxSpeed: number;
  accel: number;
  jumpVel: number;
  mudGrip: number;
  springStiffness: number;
  springDamping: number;
}

export function getVehiclePhysicsStats(cfg: CustomVehicleConfig): VehiclePhysicsStats {
  let maxSpeed = 355;
  let accel = 420;
  let jumpVel = 435;
  let mudGrip = 0.72;
  let springStiffness = 185;
  let springDamping = 14.5;

  if (cfg.body === 'racer') {
    maxSpeed += 45;
    accel += 75;
    springStiffness = 225;
    springDamping = 16.5;
  } else if (cfg.body === 'dump') {
    maxSpeed -= 10;
    mudGrip += 0.08;
    springStiffness = 165;
  } else if (cfg.body === 'police') {
    maxSpeed += 25;
    accel += 40;
  } else if (cfg.body === 'fire') {
    accel += 20;
    springStiffness = 175;
  }

  if (cfg.wheel === 'monster') {
    mudGrip = 0.92;
    jumpVel += 45;
    springStiffness = 155;
    springDamping = 12;
  } else if (cfg.wheel === 'gold') {
    accel += 40;
    maxSpeed += 15;
    springStiffness = 210;
  } else if (cfg.wheel === 'candy') {
    jumpVel += 22;
    springDamping = 11.5;
  }

  if (cfg.roof === 'rocket') {
    maxSpeed += 25;
    jumpVel += 35;
  } else if (cfg.roof === 'propeller') {
    jumpVel += 18;
  }

  return { maxSpeed, accel, jumpVel, mudGrip, springStiffness, springDamping };
}

export interface TwoWheelPose {
  groundY: number;
  pitch: number;
  rearY: number;
  frontY: number;
}

export function sampleTwoWheelPose(
  worldX: number,
  biomeIdx: number,
  wheelbase = 66
): TwoWheelPose {
  const half = wheelbase * 0.5;
  const rearY = sampleTerrainY(worldX - half, biomeIdx);
  const frontY = sampleTerrainY(worldX + half, biomeIdx);
  return {
    groundY: (rearY + frontY) * 0.5,
    pitch: Math.atan2(frontY - rearY, wheelbase),
    rearY,
    frontY,
  };
}

export function sampleRailCurve(
  t: number,
  p0: [number, number],
  p1: [number, number],
  p2: [number, number]
): { x: number; y: number; angle: number } {
  const c = Math.max(0, Math.min(1, t));
  const u = 1 - c;
  const x = u * u * p0[0] + 2 * u * c * p1[0] + c * c * p2[0];
  const y = u * u * p0[1] + 2 * u * c * p1[1] + c * c * p2[1];
  const dx = 2 * u * (p1[0] - p0[0]) + 2 * c * (p2[0] - p1[0]);
  const dy = 2 * u * (p1[1] - p0[1]) + 2 * c * (p2[1] - p1[1]);
  return { x, y, angle: Math.atan2(dy, dx) };
}
