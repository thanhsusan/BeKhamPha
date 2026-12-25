import { DifficultyLevel, WorldId } from '../state/store';
import type { SpriteId } from '../assets/sprites.generated';

export type ChassisId = 'car' | 'boat' | 'plane' | 'robot';
export type PartId =
  | 'wheel_normal'
  | 'wheel_monster'
  | 'float'
  | 'propeller'
  | 'jet'
  | 'wing'
  | 'cannon';

export type SocketSlot = 'bottomFront' | 'bottomRear' | 'top' | 'back';

export interface ContraptionBuild {
  chassis: ChassisId;
  bottomFront: PartId | null;
  bottomRear: PartId | null;
  top: PartId | null;
  back: PartId | null;
}

export interface ChassisSpec {
  id: ChassisId;
  label: string;
  sprite: SpriteId;
  drawW: number;
  baseMass: number;
  baseBuoyancy: number;
  baseLift: number;
  baseDrive: number;
  pilotOffset: { x: number; y: number; size: number };
  sockets: Record<SocketSlot, { x: number; y: number }>;
  defaultBuild: ContraptionBuild;
}

export const CHASSIS_SPECS: Record<ChassisId, ChassisSpec> = {
  car: {
    id: 'car',
    label: 'Xe Khám Phá',
    sprite: 'chassis_car',
    drawW: 224,
    baseMass: 2.2,
    baseBuoyancy: 0.15,
    baseLift: 0,
    baseDrive: 0.35,
    pilotOffset: { x: 24, y: -22, size: 58 },
    sockets: {
      bottomRear: { x: -64, y: 42 },
      bottomFront: { x: 64, y: 42 },
      top: { x: 6, y: -58 },
      back: { x: -102, y: 8 },
    },
    defaultBuild: {
      chassis: 'car',
      bottomFront: 'wheel_normal',
      bottomRear: 'wheel_normal',
      top: null,
      back: null,
    },
  },
  boat: {
    id: 'boat',
    label: 'Tàu Vượt Sóng',
    sprite: 'chassis_boat',
    drawW: 234,
    baseMass: 2.0,
    baseBuoyancy: 1.05,
    baseLift: 0,
    baseDrive: 0.55,
    pilotOffset: { x: -24, y: -12, size: 50 },
    sockets: {
      bottomRear: { x: -64, y: 54 },
      bottomFront: { x: 64, y: 54 },
      top: { x: -22, y: -62 },
      back: { x: -106, y: 12 },
    },
    defaultBuild: {
      chassis: 'boat',
      bottomFront: 'float',
      bottomRear: 'float',
      top: 'cannon',
      back: 'jet',
    },
  },
  plane: {
    id: 'plane',
    label: 'Máy Bay Mây',
    sprite: 'chassis_plane',
    drawW: 236,
    baseMass: 1.65,
    baseBuoyancy: 0.3,
    baseLift: 0.68,
    baseDrive: 0.6,
    pilotOffset: { x: -6, y: -24, size: 54 },
    sockets: {
      bottomRear: { x: -56, y: 44 },
      bottomFront: { x: 58, y: 44 },
      top: { x: 4, y: -54 },
      back: { x: -102, y: 6 },
    },
    defaultBuild: {
      chassis: 'plane',
      bottomFront: 'wheel_normal',
      bottomRear: 'wheel_normal',
      top: 'propeller',
      back: 'wing',
    },
  },
  robot: {
    id: 'robot',
    label: 'Robot Siêu Nhân',
    sprite: 'chassis_robot',
    drawW: 196,
    baseMass: 2.4,
    baseBuoyancy: 0.25,
    baseLift: 0.12,
    baseDrive: 0.5,
    pilotOffset: { x: 10, y: -58, size: 46 },
    sockets: {
      bottomRear: { x: -46, y: 64 },
      bottomFront: { x: 46, y: 64 },
      top: { x: 0, y: -74 },
      back: { x: -78, y: 16 },
    },
    defaultBuild: {
      chassis: 'robot',
      bottomFront: 'wheel_monster',
      bottomRear: 'wheel_monster',
      top: 'cannon',
      back: 'jet',
    },
  },
};

export const CHASSIS_LIST: ChassisSpec[] = [
  CHASSIS_SPECS.car,
  CHASSIS_SPECS.boat,
  CHASSIS_SPECS.plane,
  CHASSIS_SPECS.robot,
];

export interface PartSpec {
  id: PartId;
  label: string;
  sprite: SpriteId;
  allowedSlots: SocketSlot[];
  preferredSlot: SocketSlot;
  voiceClipId: string;
  voiceText: string;
  drawSize: number;
  mass: number;
  torqueAdd: number;
  speedAdd: number;
  mudGripAdd: number;
  buoyancyAdd: number;
  liftAdd: number;
  jetAdd: number;
  spin?: boolean;
  isCannon?: boolean;
}

export const PART_SPECS: Record<PartId, PartSpec> = {
  wheel_normal: {
    id: 'wheel_normal',
    label: 'Bánh Thường',
    sprite: 'part_wheel_normal',
    allowedSlots: ['bottomFront', 'bottomRear'],
    preferredSlot: 'bottomFront',
    voiceClipId: 'maker_part_wheel',
    voiceText: 'Bánh xe mới gắn vô rồi nè!',
    drawSize: 70,
    mass: 0.35,
    torqueAdd: 0.65,
    speedAdd: 85,
    mudGripAdd: 0.18,
    buoyancyAdd: 0,
    liftAdd: 0,
    jetAdd: 0,
    spin: true,
  },
  wheel_monster: {
    id: 'wheel_monster',
    label: 'Bánh Quái Vật',
    sprite: 'part_wheel_monster',
    allowedSlots: ['bottomFront', 'bottomRear'],
    preferredSlot: 'bottomFront',
    voiceClipId: 'maker_part_monster',
    voiceText: 'Oa! Bánh quái vật siêu to, chạy qua bùn ngon ơ luôn!',
    drawSize: 92,
    mass: 0.55,
    torqueAdd: 0.85,
    speedAdd: 105,
    mudGripAdd: 0.42,
    buoyancyAdd: 0.12,
    liftAdd: 0,
    jetAdd: 0,
    spin: true,
  },
  float: {
    id: 'float',
    label: 'Phao Nổi',
    sprite: 'part_float',
    allowedSlots: ['bottomFront', 'bottomRear'],
    preferredSlot: 'bottomFront',
    voiceClipId: 'maker_part_float',
    voiceText: 'Gắn phao nổi vô rồi, chạy xuống nước không sợ chìm nha!',
    drawSize: 96,
    mass: 0.25,
    torqueAdd: 0.35,
    speedAdd: 35,
    mudGripAdd: 0.22,
    buoyancyAdd: 0.72,
    liftAdd: 0,
    jetAdd: 0,
  },
  propeller: {
    id: 'propeller',
    label: 'Chong Chóng',
    sprite: 'part_propeller',
    allowedSlots: ['top'],
    preferredSlot: 'top',
    voiceClipId: 'maker_part_propeller',
    voiceText: 'Chong chóng xoay vù vù! Lát nữa con bấm nút bay lên trời nha!',
    drawSize: 126,
    mass: 0.22,
    torqueAdd: 0.15,
    speedAdd: 40,
    mudGripAdd: 0,
    buoyancyAdd: 0,
    liftAdd: 0.95,
    jetAdd: 0,
    spin: true,
  },
  jet: {
    id: 'jet',
    label: 'Tên Lửa',
    sprite: 'part_jet',
    allowedSlots: ['back'],
    preferredSlot: 'back',
    voiceClipId: 'maker_part_jet',
    voiceText: 'Động cơ tên lửa nè! Phóng vèo vèo luôn!',
    drawSize: 92,
    mass: 0.3,
    torqueAdd: 0.3,
    speedAdd: 130,
    mudGripAdd: 0.12,
    buoyancyAdd: 0,
    liftAdd: 0.28,
    jetAdd: 1.0,
  },
  wing: {
    id: 'wing',
    label: 'Cánh Lượn',
    sprite: 'part_wing',
    allowedSlots: ['back', 'top'],
    preferredSlot: 'back',
    voiceClipId: 'maker_part_wing',
    voiceText: 'Gắn cánh lượn vô, bay qua thung lũng như chim luôn!',
    drawSize: 118,
    mass: 0.2,
    torqueAdd: 0,
    speedAdd: 45,
    mudGripAdd: 0,
    buoyancyAdd: 0,
    liftAdd: 0.72,
    jetAdd: 0,
  },
  cannon: {
    id: 'cannon',
    label: 'Vòi Nước',
    sprite: 'part_cannon',
    allowedSlots: ['top', 'back'],
    preferredSlot: 'top',
    voiceClipId: 'maker_part_cannon',
    voiceText: 'Vòi phun nước sẵn sàng! Thấy lửa hay hoa khô là xịt liền nha!',
    drawSize: 82,
    mass: 0.26,
    torqueAdd: 0,
    speedAdd: 0,
    mudGripAdd: 0,
    buoyancyAdd: 0,
    liftAdd: 0,
    jetAdd: 0,
    isCannon: true,
  },
};

export const PART_LIST: PartSpec[] = [
  PART_SPECS.wheel_normal,
  PART_SPECS.wheel_monster,
  PART_SPECS.float,
  PART_SPECS.propeller,
  PART_SPECS.wing,
  PART_SPECS.jet,
  PART_SPECS.cannon,
];

export interface ContraptionStats {
  mass: number;
  driveTorque: number;
  maxSpeed: number;
  mudGrip: number;
  buoyancy: number;
  liftForce: number;
  jetThrust: number;
  hasCannon: boolean;
  hasWheels: boolean;
  hasFloats: boolean;
  canFly: boolean;
  wheelRadius: number;
}

export function computeContraptionStats(build: ContraptionBuild): ContraptionStats {
  const ch = CHASSIS_SPECS[build.chassis];
  const equipped = [build.bottomFront, build.bottomRear, build.top, build.back].filter(
    (p): p is PartId => p !== null
  );

  let mass = ch.baseMass;
  let driveTorque = ch.baseDrive;
  let maxSpeed = 240;
  let mudGrip = 0.52;
  let buoyancy = ch.baseBuoyancy;
  let liftForce = ch.baseLift;
  let jetThrust = 0;
  let hasCannon = false;
  let hasWheels = false;
  let hasFloats = false;
  let wheelRadius = 30;

  for (const pid of equipped) {
    const spec = PART_SPECS[pid];
    mass += spec.mass;
    driveTorque += spec.torqueAdd;
    maxSpeed += spec.speedAdd;
    mudGrip += spec.mudGripAdd;
    buoyancy += spec.buoyancyAdd;
    liftForce += spec.liftAdd;
    jetThrust += spec.jetAdd;
    if (spec.isCannon) hasCannon = true;
    if (pid === 'wheel_normal') {
      hasWheels = true;
      wheelRadius = Math.max(wheelRadius, 32);
    }
    if (pid === 'wheel_monster') {
      hasWheels = true;
      wheelRadius = Math.max(wheelRadius, 42);
    }
    if (pid === 'float') hasFloats = true;
  }

  // Boats naturally propel smoothly even without wheels
  if (ch.id === 'boat') driveTorque = Math.max(driveTorque, 1.1);
  if (ch.id === 'plane') maxSpeed = Math.max(maxSpeed, 340);

  return {
    mass,
    driveTorque,
    maxSpeed: Math.min(540, maxSpeed),
    mudGrip: Math.min(1.05, mudGrip),
    buoyancy,
    liftForce,
    jetThrust,
    hasCannon,
    hasWheels,
    hasFloats,
    canFly: liftForce >= 0.55,
    wheelRadius,
  };
}

export function randomContraptionBuild(): ContraptionBuild {
  const ch = CHASSIS_LIST[Math.floor(Math.random() * CHASSIS_LIST.length)].id;
  const bottoms: Array<PartId | null> = ['wheel_normal', 'wheel_monster', 'float'];
  const tops: Array<PartId | null> = ['propeller', 'cannon', 'wing', null];
  const backs: Array<PartId | null> = ['jet', 'wing', 'cannon', null];
  const bottomPick = bottoms[Math.floor(Math.random() * bottoms.length)];
  return {
    chassis: ch,
    bottomFront: bottomPick,
    bottomRear: bottomPick,
    top: tops[Math.floor(Math.random() * tops.length)],
    back: backs[Math.floor(Math.random() * backs.length)],
  };
}

export type CourseId = 'hills' | 'lagoon' | 'sky' | 'village';
export type MissionKind = 'letter_gate' | 'shape_bridge' | 'math_delivery';

export interface WaterZone {
  startX: number;
  endX: number;
  waterY: number;
}

export interface MudZone {
  startX: number;
  endX: number;
}

export interface RampZone {
  x: number;
  w: number;
  h: number;
}

export interface CourseSpec {
  id: CourseId;
  label: string;
  bgSprite: SpriteId;
  residentSprite: SpriteId;
  residentName: string;
  groundTopColor: string;
  groundDeepColor: string;
  roadColor: string;
  waterTint: string;
  missionKind: MissionKind;
  hasFireObstacle: boolean;
  introClipId: string;
  introText: string;
  waterZones: WaterZone[];
  mudZones: MudZone[];
  ramps: RampZone[];
  crateClusters: number[];
  starXs: Array<{ x: number; yOffset: number }>;
  gateX: number;
  fireX: number;
  length: number;
}

export const COURSE_LIST: CourseSpec[] = [
  {
    id: 'hills',
    label: 'Đồi Nắng',
    bgSprite: 'bg_hills',
    residentSprite: 'char_villager_bear',
    residentName: 'Chú Gấu',
    groundTopColor: '#69B866',
    groundDeepColor: '#4A8C4A',
    roadColor: '#A98359',
    waterTint: 'rgba(67, 178, 224, 0.72)',
    missionKind: 'shape_bridge',
    hasFireObstacle: false,
    introClipId: 'maker_course_hills',
    introText: 'Đồi Nắng Cầu Gỗ nè! Giữ nút chạy vượt dốc nha con!',
    waterZones: [],
    mudZones: [{ startX: 880, endX: 1120 }],
    ramps: [{ x: 640, w: 130, h: 48 }],
    crateClusters: [1300, 2140],
    starXs: [
      { x: 520, yOffset: -45 },
      { x: 740, yOffset: -135 },
      { x: 1000, yOffset: -60 },
      { x: 1960, yOffset: -110 },
      { x: 2350, yOffset: -55 },
    ],
    gateX: 1620,
    fireX: -100,
    length: 2680,
  },
  {
    id: 'lagoon',
    label: 'Vịnh Biển',
    bgSprite: 'bg_lagoon',
    residentSprite: 'char_villager_cat',
    residentName: 'Cô Mèo',
    groundTopColor: '#F3C873',
    groundDeepColor: '#CF9E4C',
    roadColor: '#E8B862',
    waterTint: 'rgba(38, 186, 214, 0.72)',
    missionKind: 'letter_gate',
    hasFireObstacle: false,
    introClipId: 'maker_course_lagoon',
    introText: 'Vịnh Biển Xanh nè! Nhớ gắn phao nổi để bơi qua nước nha!',
    waterZones: [{ startX: 620, endX: 1260, waterY: 548 }],
    mudZones: [],
    ramps: [{ x: 480, w: 110, h: 38 }],
    crateClusters: [1980],
    starXs: [
      { x: 760, yOffset: -55 },
      { x: 960, yOffset: -85 },
      { x: 1140, yOffset: -55 },
      { x: 2140, yOffset: -65 },
      { x: 2400, yOffset: -55 },
    ],
    gateX: 1660,
    fireX: -100,
    length: 2740,
  },
  {
    id: 'sky',
    label: 'Đảo Mây',
    bgSprite: 'bg_sky',
    residentSprite: 'char_villager_cat',
    residentName: 'Cô Mèo',
    groundTopColor: '#9CD9A5',
    groundDeepColor: '#6EB37B',
    roadColor: '#FFF5E1',
    waterTint: 'rgba(130, 210, 248, 0.65)',
    missionKind: 'letter_gate',
    hasFireObstacle: false,
    introClipId: 'maker_course_sky',
    introText: 'Đảo Mây Cầu Vồng nè! Giữ nút bay lên trời cao nào!',
    waterZones: [],
    mudZones: [],
    ramps: [{ x: 560, w: 130, h: 52 }, { x: 1860, w: 120, h: 46 }],
    crateClusters: [2120],
    starXs: [
      { x: 720, yOffset: -195 },
      { x: 940, yOffset: -235 },
      { x: 1180, yOffset: -185 },
      { x: 1960, yOffset: -190 },
      { x: 2240, yOffset: -130 },
    ],
    gateX: 1580,
    fireX: -100,
    length: 2660,
  },
  {
    id: 'village',
    label: 'Thị Trấn',
    bgSprite: 'bg_village',
    residentSprite: 'char_villager_bear',
    residentName: 'Chú Gấu',
    groundTopColor: '#81B96A',
    groundDeepColor: '#5B8A49',
    roadColor: '#C59A6E',
    waterTint: 'rgba(67, 178, 224, 0.7)',
    missionKind: 'math_delivery',
    hasFireObstacle: true,
    introClipId: 'maker_course_village',
    introText: 'Thị Trấn Thân Yêu nè! Lái cỗ máy đi giúp Cô Mèo và Chú Gấu nha!',
    waterZones: [{ startX: 1960, endX: 2280, waterY: 556 }],
    mudZones: [{ startX: 520, endX: 740 }],
    ramps: [{ x: 1340, w: 120, h: 44 }],
    crateClusters: [1200],
    starXs: [
      { x: 640, yOffset: -58 },
      { x: 1120, yOffset: -58 },
      { x: 1460, yOffset: -125 },
      { x: 2120, yOffset: -70 },
      { x: 2440, yOffset: -58 },
    ],
    gateX: 1620,
    fireX: 980,
    length: 2760,
  },
];

export function getCourseSpec(id: CourseId): CourseSpec {
  return COURSE_LIST.find((c) => c.id === id) ?? COURSE_LIST[0];
}

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Returns terrain floor elevation (y increases downward, 540 = flat road).
 * Smoothly dips down inside water zones so boats/floats genuinely float on top of water!
 */
export function sampleCourseTerrainY(
  worldX: number,
  courseId: CourseId,
  level: DifficultyLevel = 1
): number {
  const course = getCourseSpec(courseId);
  const base = 540;
  const safeX = Math.max(0, Math.min(course.length + 220, worldX));

  // Water basin dip (deep enough for sinking / duck rescue contrast!)
  for (const wz of course.waterZones) {
    if (safeX >= wz.startX - 90 && safeX <= wz.endX + 90) {
      const enterT = smooth01((safeX - (wz.startX - 90)) / 90);
      const exitT = smooth01((wz.endX + 90 - safeX) / 90);
      const blend = Math.min(enterT, exitT);
      return base + blend * 112; // basin bottom ~ 652
    }
  }

  // Rolling hills amplitude scales gently with difficulty level
  const amp = courseId === 'sky' ? 22 : courseId === 'hills' ? 26 + level * 6 : 16 + level * 4;
  let wave = Math.sin(safeX * 0.0052) * amp + Math.sin(safeX * 0.011) * (amp * 0.35);

  // Flatten at start, mission gate, fire obstacle, and finish resident camp
  let env = 1;
  if (safeX < 340) env = Math.min(env, smooth01((safeX - 200) / 140));
  if (course.length - safeX < 340) env = Math.min(env, smooth01((course.length - safeX - 180) / 160));
  if (Math.abs(safeX - course.gateX) < 220) {
    env = Math.min(env, smooth01((Math.abs(safeX - course.gateX) - 110) / 110));
  }
  if (course.hasFireObstacle && Math.abs(safeX - course.fireX) < 160) {
    env = Math.min(env, smooth01((Math.abs(safeX - course.fireX) - 90) / 70));
  }

  // Ramp bump boost
  let rampLift = 0;
  for (const rp of course.ramps) {
    if (safeX >= rp.x && safeX <= rp.x + rp.w) {
      rampLift = Math.max(rampLift, ((safeX - rp.x) / rp.w) * rp.h);
    }
  }

  const y = base + wave * env - rampLift;
  return Math.max(430, Math.min(660, y));
}

export function getWaterAtX(worldX: number, courseId: CourseId): WaterZone | null {
  const course = getCourseSpec(courseId);
  for (const wz of course.waterZones) {
    if (worldX >= wz.startX && worldX <= wz.endX) return wz;
  }
  return null;
}

export function getMissionStarWorld(kind: MissionKind): WorldId {
  if (kind === 'letter_gate') return 'letters';
  if (kind === 'shape_bridge') return 'logic';
  return 'math';
}

export interface MakerSave {
  build: ContraptionBuild;
  courseId: CourseId;
  completedCourses: CourseId[];
  deliveriesCount: number;
}

const MAKER_STORAGE_KEY = 'be_kham_pha_maker_v4';

export function createDefaultMakerSave(): MakerSave {
  return {
    build: { ...CHASSIS_SPECS.car.defaultBuild },
    courseId: 'hills',
    completedCourses: [],
    deliveriesCount: 0,
  };
}

export function loadMakerSave(): MakerSave {
  const def = createDefaultMakerSave();
  try {
    if (typeof localStorage === 'undefined') return def;
    const raw = localStorage.getItem(MAKER_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<MakerSave>;
    const validChassis: ChassisId =
      parsed.build?.chassis && parsed.build.chassis in CHASSIS_SPECS
        ? parsed.build.chassis
        : 'car';
    const validCourse: CourseId =
      parsed.courseId && COURSE_LIST.some((c) => c.id === parsed.courseId)
        ? parsed.courseId
        : 'hills';
    return {
      build: {
        chassis: validChassis,
        bottomFront: parsed.build?.bottomFront && parsed.build.bottomFront in PART_SPECS ? parsed.build.bottomFront : null,
        bottomRear: parsed.build?.bottomRear && parsed.build.bottomRear in PART_SPECS ? parsed.build.bottomRear : null,
        top: parsed.build?.top && parsed.build.top in PART_SPECS ? parsed.build.top : null,
        back: parsed.build?.back && parsed.build.back in PART_SPECS ? parsed.build.back : null,
      },
      courseId: validCourse,
      completedCourses: Array.isArray(parsed.completedCourses)
        ? parsed.completedCourses.filter((id) => COURSE_LIST.some((c) => c.id === id))
        : [],
      deliveriesCount: typeof parsed.deliveriesCount === 'number' ? Math.max(0, parsed.deliveriesCount) : 0,
    };
  } catch {
    return def;
  }
}

export function saveMakerSave(save: MakerSave): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MAKER_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage errors
  }
}
