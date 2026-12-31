import type { RoomMood } from '../graphics/pokArt';

export const WORLD_W = 2800;
export const WORLD_H = 1900;
export const MIN_ZOOM = 0.56;
export const MAX_ZOOM = 1.65;
export const MAX_DINOS = 10;

export const VOLCANO_CENTER = { x: 640, y: 560, craterR: 62, slopeR: 250 };
export const TAR_PIT_CENTER = { x: 620, y: 1270, rx: 148, ry: 108 };
export const SWAMP_CENTER = { x: 2140, y: 860, rx: 168, ry: 126 };
export const SEA_BAY_CENTER = { x: 1860, y: 1490, r: 155 };
export const WATERFALL_SOURCE = { x: 2150, y: 690 };

export const CAVE_PAIR: [
  { x: number; y: number; r: number; angle: number; label: string },
  { x: number; y: number; r: number; angle: number; label: string },
] = [
  { x: 1390, y: 620, r: 58, angle: Math.PI * 0.58, label: 'Hang Đỉnh Đá' },
  { x: 1260, y: 1180, r: 58, angle: -Math.PI * 0.35, label: 'Hang Thung Lũng' },
];

export type TerrainKind =
  | 'ocean'
  | 'shallow'
  | 'sand'
  | 'grass'
  | 'volcano'
  | 'tar'
  | 'rock'
  | 'swamp';

export type DinoSpecies = 'trex' | 'brachio' | 'tricera' | 'ankylo' | 'spino' | 'ptero';
export type DinoLocomotion = 'land' | 'amphibious' | 'air';
export type DinoDiet = 'carnivore' | 'herbivore' | 'omnivore';
export type DinoBehaviorState =
  | 'idle'
  | 'walking'
  | 'eating'
  | 'roaring'
  | 'sleeping'
  | 'stuck_tar'
  | 'in_cave'
  | 'swimming'
  | 'happy';

export interface Vec2 {
  x: number;
  y: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  vx: number;
  vy: number;
}

export interface DinoEntity {
  id: number;
  species: DinoSpecies;
  nameVi: string;
  clipId: string;
  locomotion: DinoLocomotion;
  diet: DinoDiet;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  walkPhase: number;
  speed: number;
  scale: number;
  isBaby: boolean;
  path: Vec2[];
  state: DinoBehaviorState;
  stateTimer: number;
  caveExitIndex: number;
  caveCooldown: number;
  tarCooldown: number;
  idleTimer: number;
  bounce: number;
  blinkPhase: number;
  stepAccum: number;
  mealsEaten: number;
  followTargetId: number | null;
}

export interface EggSlot {
  species: DinoSpecies;
  stage: 0 | 1 | 2;
  wobble: number;
  hatched: boolean;
  respawnTimer: number;
  offsetX: number;
  offsetY: number;
}

export interface EggNest {
  id: number;
  x: number;
  y: number;
  eggs: [EggSlot, EggSlot];
}

export interface LavaRock {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  cool: number;
  life: number;
}

export interface VolcanoState {
  x: number;
  y: number;
  craterR: number;
  heat: number;
  eruptTimer: number;
  shake: number;
  lavaRocks: LavaRock[];
}

export interface TarBubble {
  x: number;
  y: number;
  phase: number;
  speed: number;
  maxR: number;
}

export interface TarBone {
  x: number;
  y: number;
  angle: number;
  scale: number;
  bounce: number;
  noteIndex: number;
}

export interface TarPitState {
  x: number;
  y: number;
  rx: number;
  ry: number;
  bubbles: TarBubble[];
  bones: TarBone[];
}

export interface BoulderEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  isVolcanic: boolean;
  dragging: boolean;
}

export interface FossilRock {
  id: number;
  x: number;
  y: number;
  hits: number;
  discovered: boolean;
  kind: 'amber' | 'ammonite' | 'fern';
  shake: number;
  glowPhase: number;
}

export interface TreeProp {
  id: number;
  kind: 'palm' | 'fern' | 'berry';
  x: number;
  y: number;
  scale: number;
  sway: number;
  fruits: number;
  maxFruits: number;
  regrowTimer: number;
}

export interface MushroomProp {
  id: number;
  x: number;
  y: number;
  scale: number;
  color: string;
  bounce: number;
}

export interface DroppedFood {
  id: number;
  kind: 'berry' | 'fish' | 'leaf';
  x: number;
  y: number;
  color: string;
  life: number;
}

export interface PoopProp {
  id: number;
  x: number;
  y: number;
  timer: number;
  sprouted: boolean;
}

export interface ToadCritter {
  id: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  hopTimer: number;
  hopPhase: number;
  angle: number;
}

export interface CentipedeCritter {
  id: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  angle: number;
  phase: number;
  curlTimer: number;
  speed: number;
}

export interface FishCritter {
  id: number;
  centerX: number;
  centerY: number;
  radius: number;
  angle: number;
  speed: number;
  jumpTimer: number;
  jumpHeight: number;
}

export interface SeaCreatureState {
  x: number;
  y: number;
  emerge: number;
  targetEmerge: number;
  timer: number;
  wavePhase: number;
}

export interface CloudEntity {
  id: number;
  x: number;
  y: number;
  scale: number;
  rainTimer: number;
  driftSpeed: number;
  dragging: boolean;
}

export interface FootprintMark {
  x: number;
  y: number;
  angle: number;
  scale: number;
  alpha: number;
  isTar: boolean;
}

export interface WaterRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

export interface SproutedFlower {
  x: number;
  y: number;
  color: string;
  bloom: number;
}

export interface DinoIslandState {
  camera: CameraState;
  timeOfDay: RoomMood;
  time: number;
  nextId: number;
  dinos: DinoEntity[];
  nests: EggNest[];
  volcano: VolcanoState;
  tarPit: TarPitState;
  boulders: BoulderEntity[];
  fossilRocks: FossilRock[];
  trees: TreeProp[];
  mushrooms: MushroomProp[];
  foods: DroppedFood[];
  poops: PoopProp[];
  flowers: SproutedFlower[];
  toads: ToadCritter[];
  centipedes: CentipedeCritter[];
  fishes: FishCritter[];
  seaCreature: SeaCreatureState;
  clouds: CloudEntity[];
  footprints: FootprintMark[];
  footprintCursor: number;
  ripples: WaterRipple[];
  rippleCursor: number;
  activeTraceDinoId: number | null;
  tarHintShownForDino: Set<number>;
}

export interface DinoStepEvents {
  steps: Array<{
    species: DinoSpecies;
    isBaby: boolean;
    surface: 'ground' | 'water' | 'tar';
    x: number;
    y: number;
  }>;
  eaten: Array<{ dinoId: number; species: DinoSpecies; x: number; y: number }>;
  hatched: Array<{ dino: DinoEntity; x: number; y: number }>;
  volcanoErupted: boolean;
  lavaSplashes: Array<{ x: number; y: number; inWater: boolean }>;
  caveExits: Array<{ dinoId: number; x: number; y: number }>;
  tarStucks: Array<{ dinoId: number; x: number; y: number }>;
  tarFreed: Array<{ dinoId: number; x: number; y: number }>;
  fossilRevealed: Array<{ id: number; x: number; y: number; kind: FossilRock['kind'] }>;
  seaEmerged: boolean;
  rainBlooms: Array<{ x: number; y: number; color: string }>;
  steamPuffs: Array<{ x: number; y: number }>;
  boulderHits: Array<{
    kind: 'tree' | 'fossil' | 'water' | 'volcano';
    x: number;
    y: number;
  }>;
  poopSprouts: Array<{ x: number; y: number }>;
  scamperCalls: Array<{ species: DinoSpecies; x: number; y: number }>;
  tarBubbles: Array<{ x: number; y: number }>;
  fishJumps: Array<{ x: number; y: number }>;
}

const SPECIES_META: Record<
  DinoSpecies,
  {
    nameVi: string;
    clipId: string;
    locomotion: DinoLocomotion;
    diet: DinoDiet;
    speed: number;
    scale: number;
  }
> = {
  trex: {
    nameVi: 'Khủng Long Bạo Chúa',
    clipId: 'dino_trex',
    locomotion: 'land',
    diet: 'carnivore',
    speed: 132,
    scale: 1.08,
  },
  brachio: {
    nameVi: 'Khủng Long Cổ Dài',
    clipId: 'dino_brachio',
    locomotion: 'land',
    diet: 'herbivore',
    speed: 98,
    scale: 1.24,
  },
  tricera: {
    nameVi: 'Khủng Long Ba Sừng',
    clipId: 'dino_tricera',
    locomotion: 'land',
    diet: 'herbivore',
    speed: 118,
    scale: 1.02,
  },
  ankylo: {
    nameVi: 'Khủng Long Đuôi Chùy',
    clipId: 'dino_ankylo',
    locomotion: 'land',
    diet: 'herbivore',
    speed: 102,
    scale: 0.96,
  },
  spino: {
    nameVi: 'Khủng Long Vây Lưng',
    clipId: 'dino_spino',
    locomotion: 'amphibious',
    diet: 'carnivore',
    speed: 126,
    scale: 1.12,
  },
  ptero: {
    nameVi: 'Thằn Lằn Bay',
    clipId: 'dino_ptero',
    locomotion: 'air',
    diet: 'omnivore',
    speed: 174,
    scale: 0.94,
  },
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function lerpAngle(cur: number, target: number, t: number): number {
  const diff = normalizeAngle(target - cur);
  return normalizeAngle(cur + diff * Math.min(1, t));
}

/**
 * Smooth organic elevation field for the dual Cretaceous island archipelago.
 * Returns ~0 at coastline, positive on land, negative in ocean.
 */
export function sampleIslandElevation(x: number, y: number): number {
  const wobble =
    Math.sin(x * 0.0085 + y * 0.004) * 0.048 +
    Math.cos(y * 0.011 - x * 0.0055) * 0.042 +
    Math.sin((x + y) * 0.0045) * 0.032;

  // West Main Island (centered around 1020, 960)
  const wdx = (x - 1020) / 690;
  const wdy = (y - 960) / 580;
  const west = 1 - Math.sqrt(wdx * wdx + wdy * wdy) + wobble;

  // East Swamp & Waterfall Island (centered around 2160, 980)
  const edx = (x - 2160) / 470;
  const edy = (y - 980) / 440;
  const east = 1 - Math.sqrt(edx * edx + edy * edy) + wobble * 0.9;

  // Smooth Continuous Sandbar Bridge connecting West & East Islands around x=1500..1880, y=995
  const midY = 995 + Math.sin(x * 0.009) * 18;
  const tx = Math.max(0, Math.min(1, (x - 1460) / 460));
  const segX = 1460 + tx * 460;
  const segY = 995 + Math.sin(segX * 0.009) * 18;
  const dBridge = Math.hypot((x - segX) * 0.9, y - segY);
  const bridge = 0.14 - (dBridge - 58) * 0.0068 + wobble * 0.25;

  void midY;
  return Math.max(west, east, bridge);
}

export function getTerrainAt(x: number, y: number): TerrainKind {
  // Check swamp lagoon inside East Island first
  const sdx = (x - SWAMP_CENTER.x) / SWAMP_CENTER.rx;
  const sdy = (y - SWAMP_CENTER.y) / SWAMP_CENTER.ry;
  const swampDist = Math.sqrt(sdx * sdx + sdy * sdy);
  if (swampDist < 1.0 + Math.sin(x * 0.03) * 0.06) {
    return 'swamp';
  }

  // Check tar pit inside West Island
  const tdx = (x - TAR_PIT_CENTER.x) / TAR_PIT_CENTER.rx;
  const tdy = (y - TAR_PIT_CENTER.y) / TAR_PIT_CENTER.ry;
  const tarDist = Math.sqrt(tdx * tdx + tdy * tdy);
  if (tarDist < 1.0 + Math.cos(y * 0.028 + x * 0.015) * 0.07) {
    return 'tar';
  }

  // Check volcano cone & crater
  const vdist = Math.hypot(x - VOLCANO_CENTER.x, y - VOLCANO_CENTER.y);
  if (vdist < VOLCANO_CENTER.slopeR * 0.88) {
    return 'volcano';
  }

  // Check rocky cave ridge on north-east of West Island
  const rdx1 = (x - 1370) / 145;
  const rdy1 = (y - 620) / 120;
  const rdx2 = (x - 1260) / 115;
  const rdy2 = (y - 1180) / 92;
  if (Math.hypot(rdx1, rdy1) < 1.0 || Math.hypot(rdx2, rdy2) < 1.0) {
    return 'rock';
  }

  const elev = sampleIslandElevation(x, y);
  if (elev > 0.16) return 'grass';
  if (elev > 0.02) return 'sand';
  if (elev > -0.14) return 'shallow';
  return 'ocean';
}

export function canDinoTraverse(locomotion: DinoLocomotion, terrain: TerrainKind): boolean {
  if (locomotion === 'air' || locomotion === 'amphibious') return true;
  return terrain !== 'ocean';
}

function findNearestWalkable(x: number, y: number, locomotion: DinoLocomotion): Vec2 {
  const cx = clamp(x, 80, WORLD_W - 80);
  const cy = clamp(y, 80, WORLD_H - 80);
  if (canDinoTraverse(locomotion, getTerrainAt(cx, cy))) {
    return { x: cx, y: cy };
  }
  for (let r = 24; r <= 260; r += 24) {
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const nx = clamp(cx + Math.cos(a) * r, 80, WORLD_W - 80);
      const ny = clamp(cy + Math.sin(a) * r, 80, WORLD_H - 80);
      if (canDinoTraverse(locomotion, getTerrainAt(nx, ny))) {
        return { x: nx, y: ny };
      }
    }
  }
  return { x: 1060, y: 960 };
}

function createDino(
  state: DinoIslandState,
  species: DinoSpecies,
  x: number,
  y: number,
  isBaby = false
): DinoEntity {
  const meta = SPECIES_META[species];
  return {
    id: state.nextId++,
    species,
    nameVi: isBaby ? `${meta.nameVi} Con` : meta.nameVi,
    clipId: isBaby ? 'dino_hatch' : meta.clipId,
    locomotion: meta.locomotion,
    diet: meta.diet,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: Math.random() * Math.PI * 2 - Math.PI,
    walkPhase: Math.random() * Math.PI * 2,
    speed: isBaby ? meta.speed * 0.92 : meta.speed,
    scale: isBaby ? meta.scale * 0.6 : meta.scale,
    isBaby,
    path: [],
    state: 'idle',
    stateTimer: 0,
    caveExitIndex: -1,
    caveCooldown: 0,
    tarCooldown: 0,
    idleTimer: 1.5 + Math.random() * 2.5,
    bounce: isBaby ? 1 : 0,
    blinkPhase: Math.random() * 5,
    stepAccum: 0,
    mealsEaten: 0,
    followTargetId: null,
  };
}

function createEmptyEvents(): DinoStepEvents {
  return {
    steps: [],
    eaten: [],
    hatched: [],
    volcanoErupted: false,
    lavaSplashes: [],
    caveExits: [],
    tarStucks: [],
    tarFreed: [],
    fossilRevealed: [],
    seaEmerged: false,
    rainBlooms: [],
    steamPuffs: [],
    boulderHits: [],
    poopSprouts: [],
    scamperCalls: [],
    tarBubbles: [],
    fishJumps: [],
  };
}

export function createDinoIslandState(): DinoIslandState {
  const state: DinoIslandState = {
    camera: { x: 1080, y: 920, zoom: 0.9, vx: 0, vy: 0 },
    timeOfDay: 'morning',
    time: 0,
    nextId: 1,
    dinos: [],
    nests: [],
    volcano: {
      x: VOLCANO_CENTER.x,
      y: VOLCANO_CENTER.y,
      craterR: VOLCANO_CENTER.craterR,
      heat: 0.25,
      eruptTimer: 0,
      shake: 0,
      lavaRocks: [],
    },
    tarPit: {
      x: TAR_PIT_CENTER.x,
      y: TAR_PIT_CENTER.y,
      rx: TAR_PIT_CENTER.rx,
      ry: TAR_PIT_CENTER.ry,
      bubbles: [
        { x: 575, y: 1245, phase: 0.2, speed: 0.55, maxR: 15 },
        { x: 650, y: 1295, phase: 1.4, speed: 0.42, maxR: 18 },
        { x: 610, y: 1320, phase: 2.3, speed: 0.65, maxR: 12 },
        { x: 685, y: 1240, phase: 0.9, speed: 0.48, maxR: 14 },
        { x: 545, y: 1290, phase: 3.1, speed: 0.52, maxR: 13 },
      ],
      bones: [
        { x: 562, y: 1265, angle: -0.45, scale: 1.0, bounce: 0, noteIndex: 0 },
        { x: 668, y: 1255, angle: 0.55, scale: 0.9, bounce: 0, noteIndex: 2 },
        { x: 625, y: 1330, angle: 0.12, scale: 1.05, bounce: 0, noteIndex: 4 },
      ],
    },
    boulders: [],
    fossilRocks: [],
    trees: [],
    mushrooms: [],
    foods: [],
    poops: [],
    flowers: [],
    toads: [],
    centipedes: [],
    fishes: [],
    seaCreature: {
      x: SEA_BAY_CENTER.x,
      y: SEA_BAY_CENTER.y,
      emerge: 0,
      targetEmerge: 0,
      timer: 0,
      wavePhase: 0,
    },
    clouds: [],
    footprints: [],
    footprintCursor: 0,
    ripples: [],
    rippleCursor: 0,
    activeTraceDinoId: null,
    tarHintShownForDino: new Set<number>(),
  };

  // 6 iconic species living across both islands
  state.dinos = [
    createDino(state, 'trex', 980, 910, false),
    createDino(state, 'brachio', 1170, 940, false),
    createDino(state, 'tricera', 900, 1060, false),
    createDino(state, 'ankylo', 1320, 820, false),
    createDino(state, 'spino', 2080, 900, false),
    createDino(state, 'ptero', 1120, 740, false),
  ];
  state.dinos[0].angle = 0.2;
  state.dinos[1].angle = -2.4;
  state.dinos[2].angle = -0.35;
  state.dinos[3].angle = 2.6;
  state.dinos[4].angle = -0.6;

  // 3 warm stone egg nests (2 eggs each)
  const nestSpecs: Array<[number, number, DinoSpecies, DinoSpecies]> = [
    [1085, 1045, 'trex', 'brachio'],
    [825, 830, 'tricera', 'ankylo'],
    [2250, 1015, 'spino', 'ptero'],
  ];
  for (const [nx, ny, spA, spB] of nestSpecs) {
    state.nests.push({
      id: state.nextId++,
      x: nx,
      y: ny,
      eggs: [
        { species: spA, stage: 0, wobble: 0, hatched: false, respawnTimer: 0, offsetX: -18, offsetY: 2 },
        { species: spB, stage: 0, wobble: 0, hatched: false, respawnTimer: 0, offsetX: 18, offsetY: -4 },
      ],
    });
  }

  // 6 rollable boulders (near volcano slope, ridge, valley, and east island)
  const boulderCoords: Array<[number, number, number]> = [
    [790, 665, 24],
    [545, 760, 22],
    [940, 675, 20],
    [1310, 720, 25],
    [1185, 1265, 23],
    [2010, 1090, 22],
  ];
  for (const [bx, by, br] of boulderCoords) {
    state.boulders.push({
      id: state.nextId++,
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      r: br,
      angle: Math.random() * Math.PI,
      isVolcanic: false,
      dragging: false,
    });
  }

  // 3 ancient fossil rocks
  const fossilSpecs: Array<[number, number, FossilRock['kind']]> = [
    [1465, 675, 'amber'],
    [1140, 1215, 'ammonite'],
    [2040, 745, 'fern'],
  ];
  for (const [fx, fy, kind] of fossilSpecs) {
    state.fossilRocks.push({
      id: state.nextId++,
      x: fx,
      y: fy,
      hits: 0,
      discovered: false,
      kind,
      shake: 0,
      glowPhase: Math.random() * Math.PI * 2,
    });
  }

  // Trees & berry bushes scattered organically
  const treeSpecs: Array<[TreeProp['kind'], number, number, number]> = [
    ['palm', 860, 760, 1.08],
    ['palm', 1240, 790, 1.02],
    ['palm', 775, 1045, 0.96],
    ['palm', 1020, 1275, 1.1],
    ['palm', 1425, 1010, 0.94],
    ['palm', 1965, 815, 1.04],
    ['palm', 2385, 920, 1.12],
    ['palm', 2285, 1235, 0.98],
    ['berry', 980, 785, 1.0],
    ['berry', 1175, 860, 0.96],
    ['berry', 835, 1150, 1.04],
    ['berry', 1320, 1045, 0.98],
    ['berry', 2020, 1020, 1.02],
    ['berry', 2295, 1075, 0.98],
    ['fern', 935, 985, 1.0],
    ['fern', 1110, 910, 0.95],
    ['fern', 1015, 1140, 1.05],
    ['fern', 1285, 945, 0.92],
    ['fern', 1920, 925, 0.96],
    ['fern', 2345, 825, 1.02],
    ['fern', 2195, 1185, 0.96],
    ['fern', 745, 885, 0.9],
  ];
  for (const [kind, tx, ty, sc] of treeSpecs) {
    state.trees.push({
      id: state.nextId++,
      kind,
      x: tx,
      y: ty,
      scale: sc,
      sway: 0,
      fruits: kind === 'berry' ? 3 : 0,
      maxFruits: kind === 'berry' ? 3 : 0,
      regrowTimer: 0,
    });
  }

  // Bouncy mushroom grove on East Island + a few near West valley
  const mushSpecs: Array<[number, number, string, number]> = [
    [2280, 1115, '#DC7558', 1.1],
    [2345, 1155, '#F2C14E', 0.96],
    [2395, 1095, '#9B89C0', 1.04],
    [2245, 1185, '#D97278', 0.92],
    [2360, 1215, '#DC7558', 1.08],
    [1045, 1185, '#F2C14E', 0.88],
    [1070, 1265, '#9B89C0', 0.92],
  ];
  for (const [mx, my, col, sc] of mushSpecs) {
    state.mushrooms.push({
      id: state.nextId++,
      x: mx,
      y: my,
      scale: sc,
      color: col,
      bounce: 0,
    });
  }

  // Swamp toads
  const toadCoords: Array<[number, number]> = [
    [2065, 815],
    [2225, 835],
    [2135, 925],
    [2095, 895],
  ];
  for (const [tx, ty] of toadCoords) {
    state.toads.push({
      id: state.nextId++,
      x: tx,
      y: ty,
      baseX: tx,
      baseY: ty,
      hopTimer: 1.5 + Math.random() * 2.5,
      hopPhase: 0,
      angle: Math.random() * Math.PI * 2,
    });
  }

  // Tiny centipedes
  const centiCoords: Array<[number, number]> = [
    [1015, 845],
    [1295, 1005],
    [2325, 965],
  ];
  for (const [cx, cy] of centiCoords) {
    state.centipedes.push({
      id: state.nextId++,
      x: cx,
      y: cy,
      homeX: cx,
      homeY: cy,
      angle: Math.random() * Math.PI * 2,
      phase: Math.random() * 10,
      curlTimer: 0,
      speed: 26 + Math.random() * 10,
    });
  }

  // Jumping fish in swamp and sea channel
  state.fishes = [
    { id: state.nextId++, centerX: 2145, centerY: 860, radius: 68, angle: 0.4, speed: 0.62, jumpTimer: 2.2, jumpHeight: 0 },
    { id: state.nextId++, centerX: 2110, centerY: 890, radius: 52, angle: 2.8, speed: -0.7, jumpTimer: 3.8, jumpHeight: 0 },
    { id: state.nextId++, centerX: 1700, centerY: 1320, radius: 95, angle: 1.1, speed: 0.48, jumpTimer: 2.9, jumpHeight: 0 },
    { id: state.nextId++, centerX: 1990, centerY: 1360, radius: 80, angle: 4.1, speed: -0.52, jumpTimer: 4.4, jumpHeight: 0 },
  ];

  // 3 draggable rain clouds
  state.clouds = [
    { id: state.nextId++, x: 960, y: 690, scale: 1.05, rainTimer: 0, driftSpeed: 10, dragging: false },
    { id: state.nextId++, x: 1620, y: 580, scale: 0.94, rainTimer: 0, driftSpeed: 8, dragging: false },
    { id: state.nextId++, x: 2210, y: 740, scale: 1.02, rainTimer: 0, driftSpeed: 9, dragging: false },
  ];

  // Start with a gentle dropped berry near Brachiosaurus & Triceratops
  state.foods.push(
    { id: state.nextId++, kind: 'berry', x: 1120, y: 890, color: '#DC7558', life: 0 },
    { id: state.nextId++, kind: 'berry', x: 945, y: 1085, color: '#D97278', life: 0 }
  );

  return state;
}

export function clampCamera(state: DinoIslandState, viewW = 1280, viewH = 720): void {
  state.camera.zoom = clamp(state.camera.zoom, MIN_ZOOM, MAX_ZOOM);
  const halfW = (viewW * 0.5) / state.camera.zoom;
  const halfH = (viewH * 0.5) / state.camera.zoom;
  const minX = Math.min(WORLD_W * 0.5, halfW - 60);
  const maxX = Math.max(WORLD_W * 0.5, WORLD_W - halfW + 60);
  const minY = Math.min(WORLD_H * 0.5, halfH - 50);
  const maxY = Math.max(WORLD_H * 0.5, WORLD_H - halfH + 50);
  state.camera.x = clamp(state.camera.x, minX, maxX);
  state.camera.y = clamp(state.camera.y, minY, maxY);
}

export function panCamera(
  state: DinoIslandState,
  dxWorld: number,
  dyWorld: number,
  viewW = 1280,
  viewH = 720
): void {
  state.camera.x += dxWorld;
  state.camera.y += dyWorld;
  clampCamera(state, viewW, viewH);
}

export function zoomCamera(
  state: DinoIslandState,
  nextZoom: number,
  anchorWorldX?: number,
  anchorWorldY?: number,
  viewW = 1280,
  viewH = 720
): void {
  const prevZoom = state.camera.zoom;
  const targetZoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
  if (Math.abs(targetZoom - prevZoom) < 0.0005) return;

  if (anchorWorldX !== undefined && anchorWorldY !== undefined) {
    const ratio = prevZoom / targetZoom;
    state.camera.x = anchorWorldX + (state.camera.x - anchorWorldX) * ratio;
    state.camera.y = anchorWorldY + (state.camera.y - anchorWorldY) * ratio;
  }
  state.camera.zoom = targetZoom;
  clampCamera(state, viewW, viewH);
}

function addFootprint(state: DinoIslandState, x: number, y: number, angle: number, scale: number, isTar: boolean): void {
  const entry: FootprintMark = { x, y, angle, scale, alpha: 0.42, isTar };
  if (state.footprints.length < 64) {
    state.footprints.push(entry);
  } else {
    state.footprints[state.footprintCursor] = entry;
    state.footprintCursor = (state.footprintCursor + 1) % 64;
  }
}

export function addWaterRipple(state: DinoIslandState, x: number, y: number, maxR = 46): void {
  const entry: WaterRipple = { x, y, r: 8, maxR, alpha: 0.55 };
  if (state.ripples.length < 40) {
    state.ripples.push(entry);
  } else {
    state.ripples[state.rippleCursor] = entry;
    state.rippleCursor = (state.rippleCursor + 1) % 40;
  }
}

export function startTracePath(state: DinoIslandState, dinoId: number, pt: Vec2): boolean {
  const dino = state.dinos.find((d) => d.id === dinoId);
  if (!dino || dino.state === 'in_cave') return false;
  const validPt = canDinoTraverse(dino.locomotion, getTerrainAt(pt.x, pt.y))
    ? { x: clamp(pt.x, 70, WORLD_W - 70), y: clamp(pt.y, 70, WORLD_H - 70) }
    : findNearestWalkable(pt.x, pt.y, dino.locomotion);
  dino.path = [validPt];
  if (dino.state === 'sleeping') {
    dino.state = 'walking';
  }
  if (dino.state === 'stuck_tar') {
    dino.state = 'walking';
    dino.tarCooldown = 2.0;
    dino.bounce = 0.7;
  }
  dino.followTargetId = null;
  state.activeTraceDinoId = dinoId;
  return true;
}

export function appendTracePoint(state: DinoIslandState, dinoId: number, pt: Vec2): boolean {
  const dino = state.dinos.find((d) => d.id === dinoId);
  if (!dino || dino.state === 'in_cave') return false;
  if (dino.path.length >= 90) return false;

  const last = dino.path[dino.path.length - 1] ?? { x: dino.x, y: dino.y };
  const clamped = { x: clamp(pt.x, 70, WORLD_W - 70), y: clamp(pt.y, 70, WORLD_H - 70) };
  if (Math.hypot(clamped.x - last.x, clamped.y - last.y) < 18) return false;

  const terrain = getTerrainAt(clamped.x, clamped.y);
  if (!canDinoTraverse(dino.locomotion, terrain)) {
    const safe = findNearestWalkable(clamped.x, clamped.y, dino.locomotion);
    if (Math.hypot(safe.x - last.x, safe.y - last.y) < 16) return false;
    dino.path.push(safe);
    return true;
  }

  dino.path.push(clamped);
  if (dino.state === 'stuck_tar' || dino.state === 'sleeping') {
    dino.state = 'walking';
    dino.tarCooldown = 1.8;
  }
  return true;
}

export function finishTracePath(state: DinoIslandState): void {
  state.activeTraceDinoId = null;
}

export function tapDino(state: DinoIslandState, dinoId: number): DinoEntity | null {
  const dino = state.dinos.find((d) => d.id === dinoId);
  if (!dino || dino.state === 'in_cave') return null;

  dino.bounce = 1;
  if (dino.state === 'stuck_tar') {
    // Give the dinosaur a playful hop toward the valley out of tar!
    const dirX = 1020 - dino.x;
    const dirY = 980 - dino.y;
    const len = Math.max(1, Math.hypot(dirX, dirY));
    dino.x += (dirX / len) * 56;
    dino.y += (dirY / len) * 56;
    dino.state = 'happy';
    dino.stateTimer = 0.85;
    dino.tarCooldown = 3.2;
    return dino;
  }
  if (dino.state === 'sleeping') {
    dino.state = 'happy';
    dino.stateTimer = 1.0;
    return dino;
  }
  dino.state = 'roaring';
  dino.stateTimer = 0.85;

  // Ankylosaurus tail-slams nearby fossil rocks on tap!
  if (dino.species === 'ankylo') {
    for (const fr of state.fossilRocks) {
      if (!fr.discovered && Math.hypot(fr.x - dino.x, fr.y - dino.y) < 120) {
        tapFossilRock(state, fr.id);
      }
    }
  }
  // Triceratops shakes nearby berry bushes!
  if (dino.species === 'tricera') {
    for (const t of state.trees) {
      if (t.kind === 'berry' && t.fruits > 0 && Math.hypot(t.x - dino.x, t.y - dino.y) < 130) {
        shakeTree(state, t.id);
      }
    }
  }
  return dino;
}

export function tapEggNest(
  state: DinoIslandState,
  nestId: number,
  eggIndex: 0 | 1
): { cracked: boolean; hatchedDino: DinoEntity | null } {
  const nest = state.nests.find((n) => n.id === nestId);
  if (!nest) return { cracked: false, hatchedDino: null };
  const egg = nest.eggs[eggIndex];
  if (egg.hatched) return { cracked: false, hatchedDino: null };

  egg.wobble = 1.0;
  if (egg.stage < 2) {
    egg.stage = (egg.stage + 1) as 0 | 1 | 2;
    return { cracked: true, hatchedDino: null };
  }

  // Stage 2 -> Hatch baby dinosaur!
  egg.hatched = true;
  egg.respawnTimer = 26;
  const ex = nest.x + egg.offsetX;
  const ey = nest.y + egg.offsetY + 20;

  let hatchedDino: DinoEntity | null = null;
  if (state.dinos.length < MAX_DINOS) {
    hatchedDino = createDino(state, egg.species, ex, ey, true);
    const parent = state.dinos.find((d) => !d.isBaby && d.species === egg.species);
    hatchedDino.followTargetId = parent?.id ?? null;
    state.dinos.push(hatchedDino);
  }
  return { cracked: true, hatchedDino };
}

export function triggerVolcanoEruption(state: DinoIslandState): boolean {
  if (state.volcano.eruptTimer > 0.35) return false;
  state.volcano.heat = 1.0;
  state.volcano.eruptTimer = 3.2;
  state.volcano.shake = 1.0;

  // Launch 7 warm arcing lava rocks around the crater
  for (let i = 0; i < 7; i++) {
    const a = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.4;
    const spd = 115 + Math.random() * 145;
    state.volcano.lavaRocks.push({
      x: state.volcano.x + Math.cos(a) * 14,
      y: state.volcano.y + Math.sin(a) * 14,
      z: 36,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      vz: 240 + Math.random() * 130,
      r: 12 + Math.random() * 6,
      cool: 0,
      life: 0,
    });
  }

  // Nearby land dinos playfully scamper down away from the lava!
  for (const d of state.dinos) {
    const dist = Math.hypot(d.x - state.volcano.x, d.y - state.volcano.y);
    if (d.locomotion !== 'air' && dist < 340 && d.state !== 'in_cave') {
      const len = Math.max(1, dist);
      const tx = d.x + ((d.x - state.volcano.x) / len) * 210;
      const ty = d.y + ((d.y - state.volcano.y) / len) * 210;
      d.path = [findNearestWalkable(tx, ty, d.locomotion)];
      d.state = 'walking';
      d.bounce = 0.8;
    }
  }
  return true;
}

export function pushBoulder(
  state: DinoIslandState,
  boulderId: number,
  vx: number,
  vy: number
): boolean {
  const b = state.boulders.find((x) => x.id === boulderId);
  if (!b) return false;
  const maxSpd = 460;
  const spd = Math.hypot(vx, vy);
  if (spd > maxSpd) {
    b.vx = (vx / spd) * maxSpd;
    b.vy = (vy / spd) * maxSpd;
  } else {
    b.vx = vx;
    b.vy = vy;
  }
  return true;
}

export function tapFossilRock(
  state: DinoIslandState,
  rockId: number
): { hit: boolean; revealed: boolean; kind?: FossilRock['kind'] } {
  const r = state.fossilRocks.find((f) => f.id === rockId);
  if (!r) return { hit: false, revealed: false };
  r.shake = 1;
  if (r.discovered) return { hit: true, revealed: false, kind: r.kind };
  r.hits += 1;
  if (r.hits >= 2) {
    r.discovered = true;
    return { hit: true, revealed: true, kind: r.kind };
  }
  return { hit: true, revealed: false, kind: r.kind };
}

export function shakeTree(state: DinoIslandState, treeId: number): DroppedFood | null {
  const t = state.trees.find((tr) => tr.id === treeId);
  if (!t) return null;
  t.sway = 1.0;
  if (t.kind === 'berry' && t.fruits > 0) {
    t.fruits -= 1;
    t.regrowTimer = 14;
    const food: DroppedFood = {
      id: state.nextId++,
      kind: 'berry',
      x: t.x + (Math.random() - 0.5) * 56,
      y: t.y + 22 + Math.random() * 24,
      color: Math.random() > 0.4 ? '#DC7558' : '#D97278',
      life: 0,
    };
    state.foods.push(food);
    if (state.foods.length > 20) state.foods.shift();
    return food;
  }
  return null;
}

export function tapMushroom(state: DinoIslandState, mushroomId: number): boolean {
  const m = state.mushrooms.find((x) => x.id === mushroomId);
  if (!m) return false;
  m.bounce = 1.0;
  return true;
}

export function tapToad(state: DinoIslandState, toadId: number): boolean {
  const t = state.toads.find((x) => x.id === toadId);
  if (!t) return false;
  t.hopPhase = 1.0;
  t.angle += 0.9 + Math.random() * 1.4;
  t.x = t.baseX + Math.cos(t.angle) * 24;
  t.y = t.baseY + Math.sin(t.angle) * 18;
  return true;
}

export function tapCentipede(state: DinoIslandState, id: number): boolean {
  const c = state.centipedes.find((x) => x.id === id);
  if (!c) return false;
  c.curlTimer = 2.0;
  return true;
}

export function tapTarBone(state: DinoIslandState, boneIndex: number): number | null {
  const bone = state.tarPit.bones[boneIndex];
  if (!bone) return null;
  bone.bounce = 1.0;
  return bone.noteIndex;
}

export function triggerSeaCreature(state: DinoIslandState): boolean {
  const sc = state.seaCreature;
  if (sc.targetEmerge > 0.5 && sc.timer > 2) return false;
  sc.targetEmerge = 1;
  sc.timer = 5.5;
  addWaterRipple(state, sc.x, sc.y, 92);
  return true;
}

export function activateCloudRain(state: DinoIslandState, cloudId: number): boolean {
  const c = state.clouds.find((x) => x.id === cloudId);
  if (!c) return false;
  c.rainTimer = 6.5;
  return true;
}

export function moveCloud(state: DinoIslandState, cloudId: number, x: number, y: number): void {
  const c = state.clouds.find((cl) => cl.id === cloudId);
  if (!c) return;
  c.x = clamp(x, 120, WORLD_W - 120);
  c.y = clamp(y, 120, WORLD_H - 120);
}

export function cycleIslandTimeOfDay(state: DinoIslandState): RoomMood {
  const order: RoomMood[] = ['morning', 'sunset', 'night'];
  const idx = order.indexOf(state.timeOfDay);
  state.timeOfDay = order[(idx + 1) % order.length];
  if (state.timeOfDay === 'night') {
    for (const d of state.dinos) {
      if (d.path.length === 0 && d.state === 'idle') {
        d.state = 'sleeping';
      }
    }
  } else {
    for (const d of state.dinos) {
      if (d.state === 'sleeping') {
        d.state = 'idle';
      }
    }
  }
  return state.timeOfDay;
}

export function stepDinoIsland(state: DinoIslandState, rawDt: number): DinoStepEvents {
  const dt = Math.min(0.05, Math.max(0.001, rawDt));
  state.time += dt;
  const ev = createEmptyEvents();

  // Camera inertia decay
  if (Math.abs(state.camera.vx) > 2 || Math.abs(state.camera.vy) > 2) {
    panCamera(state, state.camera.vx * dt, state.camera.vy * dt);
    const decay = Math.exp(-6 * dt);
    state.camera.vx *= decay;
    state.camera.vy *= decay;
  }

  // Volcano update & arcing lava rocks
  const vol = state.volcano;
  if (vol.eruptTimer > 0) {
    vol.eruptTimer = Math.max(0, vol.eruptTimer - dt);
    vol.shake = Math.max(0, vol.shake - dt * 0.65);
  } else {
    vol.shake = Math.max(0, vol.shake - dt * 1.4);
    vol.heat = Math.max(0.22, vol.heat - dt * 0.14);
  }

  for (let i = vol.lavaRocks.length - 1; i >= 0; i--) {
    const lr = vol.lavaRocks[i];
    lr.life += dt;
    lr.vz -= 420 * dt;
    lr.x += lr.vx * dt;
    lr.y += lr.vy * dt;
    lr.z += lr.vz * dt;
    if (lr.z <= 0) {
      lr.z = 0;
      lr.vx *= 0.25;
      lr.vy *= 0.25;
      lr.vz = 0;
      lr.cool = Math.min(1, lr.cool + dt * 0.7);
      if (lr.life < 1.8) {
        const terr = getTerrainAt(lr.x, lr.y);
        const inWater = terr === 'ocean' || terr === 'shallow' || terr === 'swamp';
        ev.lavaSplashes.push({ x: lr.x, y: lr.y, inWater });
        if (inWater) addWaterRipple(state, lr.x, lr.y, 44);
      }
      if (lr.life > 5.5) {
        vol.lavaRocks.splice(i, 1);
      }
    }
  }

  // Tar bubbles & bone bounce
  for (const b of state.tarPit.bubbles) {
    const prev = Math.floor(b.phase);
    b.phase += dt * b.speed;
    if (Math.floor(b.phase) > prev) {
      ev.tarBubbles.push({ x: b.x, y: b.y });
    }
  }
  for (const bone of state.tarPit.bones) {
    bone.bounce = Math.max(0, bone.bounce - dt * 3.8);
  }

  // Egg nests wobble & respawn
  for (const nest of state.nests) {
    for (const egg of nest.eggs) {
      egg.wobble = Math.max(0, egg.wobble - dt * 3.4);
      if (egg.hatched) {
        egg.respawnTimer -= dt;
        if (egg.respawnTimer <= 0) {
          egg.hatched = false;
          egg.stage = 0;
          egg.wobble = 0.7;
        }
      }
    }
  }

  // Boulders physics & interactions
  for (const b of state.boulders) {
    if (b.dragging) continue;
    // Gentle volcano slope push away from peak
    const vd = Math.hypot(b.x - vol.x, b.y - vol.y);
    if (vd > vol.craterR * 0.9 && vd < VOLCANO_CENTER.slopeR) {
      const slopeF = 24 * dt;
      b.vx += ((b.x - vol.x) / vd) * slopeF;
      b.vy += ((b.y - vol.y) / vd) * slopeF;
    }

    const spd = Math.hypot(b.vx, b.vy);
    if (spd > 2) {
      b.x = clamp(b.x + b.vx * dt, 70, WORLD_W - 70);
      b.y = clamp(b.y + b.vy * dt, 70, WORLD_H - 70);
      b.angle += (spd / b.r) * dt * (b.vx >= 0 ? 1 : -1);
      const terr = getTerrainAt(b.x, b.y);
      const drag = terr === 'ocean' || terr === 'shallow' || terr === 'swamp' ? 3.8 : terr === 'tar' ? 6.5 : 1.9;
      b.vx *= Math.exp(-drag * dt);
      b.vy *= Math.exp(-drag * dt);

      // Boulder falls into volcano crater -> eruption!
      if (vd < vol.craterR + 10 && vol.eruptTimer <= 0.2) {
        if (triggerVolcanoEruption(state)) {
          ev.volcanoErupted = true;
          ev.boulderHits.push({ kind: 'volcano', x: vol.x, y: vol.y });
        }
        b.vx = 180;
        b.vy = 140;
      }

      // Boulder knocks berry trees
      for (const t of state.trees) {
        if (t.kind === 'berry' && t.fruits > 0 && Math.hypot(t.x - b.x, t.y - b.y) < b.r + 34) {
          if (shakeTree(state, t.id)) {
            ev.boulderHits.push({ kind: 'tree', x: t.x, y: t.y });
          }
          b.vx *= -0.45;
          b.vy *= -0.45;
        }
      }

      // Boulder cracks fossil rocks
      for (const fr of state.fossilRocks) {
        if (!fr.discovered && Math.hypot(fr.x - b.x, fr.y - b.y) < b.r + 32) {
          const res = tapFossilRock(state, fr.id);
          ev.boulderHits.push({ kind: 'fossil', x: fr.x, y: fr.y });
          if (res.revealed) {
            ev.fossilRevealed.push({ id: fr.id, x: fr.x, y: fr.y, kind: fr.kind });
          }
          b.vx *= -0.5;
          b.vy *= -0.5;
        }
      }

      if ((terr === 'ocean' || terr === 'shallow') && spd > 90 && Math.random() < dt * 4) {
        addWaterRipple(state, b.x, b.y, 44);
        ev.boulderHits.push({ kind: 'water', x: b.x, y: b.y });
      }
    } else {
      b.vx = 0;
      b.vy = 0;
    }
  }

  // Fossil rock animation
  for (const fr of state.fossilRocks) {
    fr.shake = Math.max(0, fr.shake - dt * 4);
    fr.glowPhase += dt * 2.4;
  }

  // Trees & mushrooms
  for (const t of state.trees) {
    t.sway *= Math.exp(-3.2 * dt);
    if (t.kind === 'berry' && t.fruits < t.maxFruits) {
      t.regrowTimer -= dt;
      if (t.regrowTimer <= 0) {
        t.fruits += 1;
        t.regrowTimer = 14;
      }
    }
  }
  for (const m of state.mushrooms) {
    m.bounce = Math.max(0, m.bounce - dt * 3.8);
  }

  // Poops sprout into fresh flowers!
  for (let i = state.poops.length - 1; i >= 0; i--) {
    const p = state.poops[i];
    p.timer += dt;
    if (p.timer > 4.2 && !p.sprouted) {
      p.sprouted = true;
      state.flowers.push({
        x: p.x,
        y: p.y,
        color: Math.random() > 0.5 ? '#F2C14E' : '#DC7558',
        bloom: 0.1,
      });
      if (state.flowers.length > 26) state.flowers.shift();
      ev.poopSprouts.push({ x: p.x, y: p.y });
      state.poops.splice(i, 1);
    }
  }
  for (const fl of state.flowers) {
    fl.bloom = Math.min(1, fl.bloom + dt * 1.6);
  }

  // Toads
  for (const t of state.toads) {
    t.hopPhase = Math.max(0, t.hopPhase - dt * 3.2);
    t.hopTimer -= dt;
    if (t.hopTimer <= 0) {
      t.hopTimer = 3 + Math.random() * 4;
      t.hopPhase = 1;
    }
  }

  // Centipedes
  for (const c of state.centipedes) {
    if (c.curlTimer > 0) {
      c.curlTimer = Math.max(0, c.curlTimer - dt);
      continue;
    }
    c.phase += dt * 7;
    c.angle += Math.sin(state.time * 0.7 + c.id) * 0.9 * dt;
    const nx = c.x + Math.cos(c.angle) * c.speed * dt;
    const ny = c.y + Math.sin(c.angle) * c.speed * dt;
    if (Math.hypot(nx - c.homeX, ny - c.homeY) > 95 || getTerrainAt(nx, ny) === 'ocean') {
      c.angle = Math.atan2(c.homeY - c.y, c.homeX - c.x);
    } else {
      c.x = nx;
      c.y = ny;
    }
  }

  // Fishes
  for (const f of state.fishes) {
    f.angle += f.speed * dt;
    f.jumpTimer -= dt;
    if (f.jumpTimer <= 0) {
      f.jumpTimer = 3.2 + Math.random() * 4.5;
      f.jumpHeight = 1.0;
      const fx = f.centerX + Math.cos(f.angle) * f.radius;
      const fy = f.centerY + Math.sin(f.angle) * f.radius * 0.72;
      addWaterRipple(state, fx, fy, 32);
      ev.fishJumps.push({ x: fx, y: fy });
    }
    f.jumpHeight = Math.max(0, f.jumpHeight - dt * 2.2);
  }

  // Clouds & rain effects
  for (const c of state.clouds) {
    if (!c.dragging) {
      c.x += c.driftSpeed * dt;
      if (c.x > WORLD_W - 140) c.x = 140;
    }
    if (c.rainTimer > 0) {
      c.rainTimer = Math.max(0, c.rainTimer - dt);
      // Rain over volcano creates steam puffs and cools heat!
      if (Math.hypot(c.x - vol.x, c.y - vol.y) < 150) {
        vol.heat = Math.max(0.2, vol.heat - dt * 0.35);
        if (Math.random() < dt * 5) {
          ev.steamPuffs.push({ x: vol.x + (Math.random() - 0.5) * 40, y: vol.y - 20 });
        }
      }
      // Rain regrows berries on trees underneath
      for (const t of state.trees) {
        if (t.kind === 'berry' && Math.hypot(t.x - c.x, t.y - c.y) < 145) {
          t.sway = Math.max(t.sway, 0.2);
          if (t.fruits < t.maxFruits && Math.random() < dt * 0.9) {
            t.fruits += 1;
            ev.rainBlooms.push({ x: t.x, y: t.y - 12, color: '#DC7558' });
          }
        }
      }
    }
  }

  // Hidden Sea Creature in south bay
  const sc = state.seaCreature;
  sc.wavePhase += dt * 3;
  if (sc.timer > 0) {
    sc.timer -= dt;
    if (sc.timer <= 0) sc.targetEmerge = 0;
  } else {
    // Check if any dino comes close to south bay shoreline
    for (const d of state.dinos) {
      if (Math.hypot(d.x - sc.x, d.y - sc.y) < 330) {
        if (triggerSeaCreature(state)) {
          ev.seaEmerged = true;
        }
        break;
      }
    }
  }
  sc.emerge += (sc.targetEmerge - sc.emerge) * Math.min(1, dt * 3.5);

  // Dinosaurs movement, trace-a-path, eating, caves, tar pits, sleeping
  for (const d of state.dinos) {
    d.blinkPhase += dt * 1.4;
    d.bounce = Math.max(0, d.bounce - dt * 3.4);
    d.caveCooldown = Math.max(0, d.caveCooldown - dt);
    d.tarCooldown = Math.max(0, d.tarCooldown - dt);

    if (d.state === 'in_cave') {
      d.stateTimer -= dt;
      if (d.stateTimer <= 0) {
        const exitIdx = d.caveExitIndex >= 0 ? d.caveExitIndex : 1;
        const exit = CAVE_PAIR[exitIdx];
        d.x = exit.x + Math.cos(exit.angle) * 66;
        d.y = exit.y + Math.sin(exit.angle) * 66;
        d.angle = exit.angle;
        d.state = 'happy';
        d.stateTimer = 1.1;
        d.caveCooldown = 3.5;
        d.bounce = 0.9;
        d.path = [];
        ev.caveExits.push({ dinoId: d.id, x: d.x, y: d.y });
      }
      continue;
    }

    if (d.stateTimer > 0 && (d.state === 'eating' || d.state === 'roaring' || d.state === 'happy')) {
      d.stateTimer -= dt;
      if (d.stateTimer <= 0) {
        d.state = d.path.length > 0 ? 'walking' : 'idle';
      }
    }

    // Baby dino gently follows its parent when idle
    if (d.isBaby && d.path.length === 0 && d.followTargetId !== null && d.state === 'idle') {
      const parent = state.dinos.find((p) => p.id === d.followTargetId && p.state !== 'in_cave');
      if (parent && Math.hypot(parent.x - d.x, parent.y - d.y) > 105) {
        const safe = findNearestWalkable(parent.x - Math.cos(parent.angle) * 60, parent.y - Math.sin(parent.angle) * 60, d.locomotion);
        d.path = [safe];
        d.state = 'walking';
      }
    }

    // Follow player-traced path
    if (d.path.length > 0 && d.state !== 'eating' && d.state !== 'roaring') {
      const target = d.path[0];
      const dx = target.x - d.x;
      const dy = target.y - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 16) {
        d.path.shift();
        if (d.path.length === 0 && d.state === 'walking') {
          d.state = 'idle';
          d.idleTimer = 3.2 + Math.random() * 2.5;
        }
      } else {
        const terr = getTerrainAt(d.x, d.y);
        const speedMul =
          terr === 'tar' && d.locomotion !== 'air'
            ? 0.42
            : terr === 'swamp' || terr === 'shallow'
              ? d.locomotion === 'amphibious'
                ? 1.12
                : 0.78
              : 1.0;

        const targetAngle = Math.atan2(dy, dx);
        d.angle = lerpAngle(d.angle, targetAngle, dt * 8.5);
        const moveDist = Math.min(dist, d.speed * speedMul * dt);
        const nx = clamp(d.x + Math.cos(targetAngle) * moveDist, 70, WORLD_W - 70);
        const ny = clamp(d.y + Math.sin(targetAngle) * moveDist, 70, WORLD_H - 70);
        const nextTerr = getTerrainAt(nx, ny);
        if (canDinoTraverse(d.locomotion, nextTerr)) {
          d.x = nx;
          d.y = ny;
          d.walkPhase += dt * (d.isBaby ? 11.5 : 8.2) * speedMul;
          d.stepAccum += moveDist;
          d.state = (nextTerr === 'ocean' || nextTerr === 'shallow' || nextTerr === 'swamp') && d.locomotion === 'amphibious' ? 'swimming' : 'walking';

          const stepStride = d.isBaby ? 34 : 52;
          if (d.stepAccum >= stepStride) {
            d.stepAccum = 0;
            if (d.locomotion !== 'air') {
              const surface: 'ground' | 'water' | 'tar' =
                nextTerr === 'tar'
                  ? 'tar'
                  : nextTerr === 'ocean' || nextTerr === 'shallow' || nextTerr === 'swamp'
                    ? 'water'
                    : 'ground';
              if (surface === 'water') {
                addWaterRipple(state, d.x, d.y, 38 * d.scale);
              } else {
                addFootprint(state, d.x, d.y, d.angle, d.scale, surface === 'tar');
              }
              ev.steps.push({ species: d.species, isBaby: d.isBaby, surface, x: d.x, y: d.y });
            }
          }
        } else {
          // Stop cleanly at deep shoreline for land dinosaurs
          d.path.shift();
        }
      }
    } else if (d.state === 'idle' || d.state === 'sleeping') {
      if (state.timeOfDay === 'night') {
        d.state = 'sleeping';
      } else {
        d.idleTimer -= dt;
        if (d.idleTimer <= 0 && d.locomotion === 'air') {
          // Pteranodon glides gently in a broad scenic circle
          const a = state.time * 0.3 + d.id;
          d.path = [{ x: 1120 + Math.cos(a) * 320, y: 820 + Math.sin(a) * 210 }];
          d.idleTimer = 4.0;
        } else if (d.idleTimer <= 0) {
          d.idleTimer = 4.5 + Math.random() * 4;
          const rx = d.x + (Math.random() - 0.5) * 180;
          const ry = d.y + (Math.random() - 0.5) * 150;
          const safe = findNearestWalkable(rx, ry, d.locomotion);
          if (Math.hypot(safe.x - d.x, safe.y - d.y) > 40) {
            d.path = [safe];
          }
        }
      }
    }

    // Check terrain interactions (tar pit, cave tunnel, trees rustling, food eating)
    if (d.locomotion !== 'air') {
      const terr = getTerrainAt(d.x, d.y);
      if (terr === 'tar' && d.tarCooldown <= 0 && d.path.length === 0 && d.state !== 'stuck_tar') {
        d.state = 'stuck_tar';
        ev.tarStucks.push({ dinoId: d.id, x: d.x, y: d.y });
      } else if (d.state === 'stuck_tar' && terr !== 'tar') {
        d.state = 'happy';
        d.stateTimer = 0.7;
        ev.tarFreed.push({ dinoId: d.id, x: d.x, y: d.y });
      }

      // Cave teleportation!
      if (d.caveCooldown <= 0) {
        for (let ci = 0; ci < 2; ci++) {
          const cave = CAVE_PAIR[ci];
          if (Math.hypot(d.x - cave.x, d.y - cave.y) < cave.r * 0.85) {
            d.state = 'in_cave';
            d.stateTimer = 1.15;
            d.caveExitIndex = ci === 0 ? 1 : 0;
            d.path = [];
            break;
          }
        }
      }

      // Rustle ferns & eat berries/foods nearby
      for (const t of state.trees) {
        if (Math.hypot(d.x - t.x, d.y - t.y) < 42) {
          t.sway = Math.max(t.sway, 0.35);
        }
      }

      for (let fi = state.foods.length - 1; fi >= 0; fi--) {
        const f = state.foods[fi];
        if (Math.hypot(d.x - f.x, d.y - f.y) < 46 * d.scale) {
          state.foods.splice(fi, 1);
          d.state = 'eating';
          d.stateTimer = 0.9;
          d.bounce = 0.75;
          d.mealsEaten += 1;
          ev.eaten.push({ dinoId: d.id, species: d.species, x: d.x, y: d.y });
          if (d.mealsEaten % 3 === 0) {
            state.poops.push({
              id: state.nextId++,
              x: d.x - Math.cos(d.angle) * 28,
              y: d.y - Math.sin(d.angle) * 28,
              timer: 0,
              sprouted: false,
            });
          }
          break;
        }
      }
    }
  }

  // Fade footprints & expand water ripples
  for (const fp of state.footprints) {
    fp.alpha = Math.max(0, fp.alpha - dt * 0.045);
  }
  for (const rp of state.ripples) {
    if (rp.alpha > 0) {
      rp.r += dt * 44;
      rp.alpha = Math.max(0, rp.alpha - dt * 0.65);
    }
  }

  // Clean very old dropped foods
  for (let i = state.foods.length - 1; i >= 0; i--) {
    state.foods[i].life += dt;
    if (state.foods[i].life > 55) state.foods.splice(i, 1);
  }

  return ev;
}

export function hitTestDino(state: DinoIslandState, wx: number, wy: number): DinoEntity | null {
  for (let i = state.dinos.length - 1; i >= 0; i--) {
    const d = state.dinos[i];
    if (d.state === 'in_cave') continue;
    const hitR = 46 * d.scale + 10;
    if (Math.hypot(wx - d.x, wy - d.y) <= hitR) {
      return d;
    }
  }
  return null;
}
