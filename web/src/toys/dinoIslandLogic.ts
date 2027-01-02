import type { RoomMood } from '../graphics/pokArt';

export const WORLD_W = 3000;
export const WORLD_H = 2480;
export const MIN_ZOOM = 0.46;
export const MAX_ZOOM = 1.65;
export const MAX_DINOS = 14;

export const VOLCANO_CENTER = { x: 640, y: 560, craterR: 62, slopeR: 250 };
export const TAR_PIT_CENTER = { x: 620, y: 1270, rx: 148, ry: 108 };
export const SWAMP_CENTER = { x: 2140, y: 860, rx: 168, ry: 126 };
export const SOUTH_ISLAND_CENTER = { x: 1560, y: 1960, rx: 520, ry: 350 };
export const CRYSTAL_POOL_CENTER = { x: 1560, y: 1965, rx: 138, ry: 96 };
export const SEA_BAY_CENTER = { x: 1860, y: 1490, r: 155 };
export const WATERFALL_SOURCE = { x: 2150, y: 690 };

export type VolcanoEruptionStyle =
  | 'lava_fountain'
  | 'bubble_party'
  | 'confetti_fireworks'
  | 'fruit_rain'
  | 'music_notes'
  | 'snow_crystals';

export const VOLCANO_ERUPTION_STYLES: readonly VolcanoEruptionStyle[] = [
  'lava_fountain',
  'bubble_party',
  'confetti_fireworks',
  'fruit_rain',
  'music_notes',
  'snow_crystals',
];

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
  | 'swamp'
  | 'crystal';

export type DinoSpecies =
  | 'trex'
  | 'brachio'
  | 'tricera'
  | 'ankylo'
  | 'spino'
  | 'ptero'
  | 'stego'
  | 'parasaur'
  | 'plesio';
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

export interface VolcanoBurstParticle {
  kind: 'bubble' | 'confetti' | 'star' | 'fruit' | 'note' | 'snow';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  color: string;
  spin: number;
  angle: number;
  life: number;
  maxLife: number;
  glyph?: string;
}

export interface VolcanoState {
  x: number;
  y: number;
  craterR: number;
  heat: number;
  eruptTimer: number;
  shake: number;
  lavaRocks: LavaRock[];
  eruptionStyle: VolcanoEruptionStyle;
  nextStyleIndex: number;
  tapCooldown: number;
  ringPulse: number;
  burstParticles: VolcanoBurstParticle[];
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
  kind: 'berry' | 'fish' | 'leaf' | 'coconut';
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
  spoutTimer: number;
}

export interface GeyserProp {
  id: number;
  x: number;
  y: number;
  eruptTimer: number;
  coolTimer: number;
  scale: number;
}

export interface GiantBloom {
  id: number;
  x: number;
  y: number;
  color: string;
  open: number;
  targetOpen: number;
  timer: number;
  scale: number;
}

export interface ButterflyCritter {
  id: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  color: string;
  phase: number;
  speed: number;
}

export interface HollowLogProp {
  id: number;
  x: number;
  y: number;
  angle: number;
  bounce: number;
  peekTimer: number;
  pitch: number;
}

export interface StoneTotem {
  id: number;
  x: number;
  y: number;
  noteIndex: number;
  glow: number;
  shake: number;
}

export interface CampfireProp {
  id: number;
  x: number;
  y: number;
  lit: boolean;
  flame: number;
  smokeTimer: number;
}

export interface CoralReef {
  id: number;
  x: number;
  y: number;
  scale: number;
  palette: string[];
  sway: number;
  fishBurst: number;
}

export interface PearlClam {
  id: number;
  x: number;
  y: number;
  open: boolean;
  openProgress: number;
  sparkle: number;
  scale: number;
}

export interface SeaTurtle {
  id: number;
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  angle: number;
  orbitAngle: number;
  speed: number;
  spinTimer: number;
  scale: number;
}

export interface JellyfishCritter {
  id: number;
  x: number;
  y: number;
  baseY: number;
  phase: number;
  color: string;
  noteIndex: number;
  glowBoost: number;
  bounce: number;
}

export interface BeachCrab {
  id: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  snapTimer: number;
  scurryTimer: number;
  phase: number;
}

export interface StarfishProp {
  id: number;
  x: number;
  y: number;
  color: string;
  angle: number;
  spinVel: number;
  scale: number;
}

export interface WhirlpoolProp {
  id: number;
  x: number;
  y: number;
  r: number;
  phase: number;
  boostTimer: number;
}

export interface DriftwoodProp {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  length: number;
  dragging: boolean;
}

export interface CrystalCluster {
  id: number;
  x: number;
  y: number;
  color: string;
  noteIndex: number;
  glow: number;
  shake: number;
  scale: number;
}

export interface MantaRay {
  id: number;
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  angle: number;
  orbitAngle: number;
  speed: number;
  flipTimer: number;
  scale: number;
}

export interface DragonflyCritter {
  id: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  color: string;
  phase: number;
  loopTimer: number;
  speed: number;
}

export type WeatherZoneId =
  | 'volcano_ash'
  | 'valley_breeze'
  | 'rock_snow'
  | 'swamp_rain'
  | 'sea_squall'
  | 'south_blossom';

export interface WeatherZone {
  id: WeatherZoneId;
  nameVi: string;
  x: number;
  y: number;
  r: number;
  triggerX: number;
  triggerY: number;
  active: boolean;
  intensity: number;
  timer: number;
  lightningFlash: number;
  rainbowAlpha: number;
  pulsePhase: number;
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
  geysers: GeyserProp[];
  giantBlooms: GiantBloom[];
  butterflies: ButterflyCritter[];
  hollowLogs: HollowLogProp[];
  stoneTotems: StoneTotem[];
  campfires: CampfireProp[];
  coralReefs: CoralReef[];
  pearlClams: PearlClam[];
  seaTurtles: SeaTurtle[];
  jellyfishes: JellyfishCritter[];
  beachCrabs: BeachCrab[];
  starfishes: StarfishProp[];
  whirlpools: WhirlpoolProp[];
  driftwoods: DriftwoodProp[];
  crystalClusters: CrystalCluster[];
  mantaRays: MantaRay[];
  dragonflies: DragonflyCritter[];
  weatherZones: WeatherZone[];
  footprints: FootprintMark[];
  footprintCursor: number;
  ripples: WaterRipple[];
  rippleCursor: number;
  activeTraceDinoId: number | null;
  tarHintShownForDino: Set<number>;
  greetCooldown: number;
  snowSneezeCooldown: number;
  thunderCooldown: number;
  rainbowSpoken: boolean;
  pendingMushroomChain: Array<{ id: number; delay: number }>;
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
  volcanoStyle: VolcanoEruptionStyle | null;
  lavaSplashes: Array<{ x: number; y: number; inWater: boolean }>;
  caveExits: Array<{ dinoId: number; x: number; y: number }>;
  boulderCaveTeleport: Array<{ boulderId: number; x: number; y: number }>;
  tarStucks: Array<{ dinoId: number; x: number; y: number }>;
  tarFreed: Array<{ dinoId: number; x: number; y: number }>;
  fossilRevealed: Array<{ id: number; x: number; y: number; kind: FossilRock['kind'] }>;
  seaEmerged: boolean;
  rainBlooms: Array<{ x: number; y: number; color: string }>;
  steamPuffs: Array<{ x: number; y: number }>;
  boulderHits: Array<{
    kind: 'tree' | 'fossil' | 'water' | 'volcano' | 'totem' | 'boulder' | 'whirlpool';
    x: number;
    y: number;
    noteIndex?: number;
  }>;
  poopSprouts: Array<{ x: number; y: number }>;
  scamperCalls: Array<{ species: DinoSpecies; x: number; y: number }>;
  tarBubbles: Array<{ x: number; y: number }>;
  fishJumps: Array<{ x: number; y: number }>;
  dinoGreetings: Array<{ x: number; y: number }>;
  mushroomChain: Array<{ id: number; x: number; y: number; color: string }>;
  geyserErupts: Array<{ x: number; y: number }>;
  campfireLitEvents: Array<{ x: number; y: number }>;
  campfireExtinguished: Array<{ x: number; y: number }>;
  whirlpoolSwirls: Array<{ x: number; y: number }>;
  lightningStrikes: Array<{ x: number; y: number }>;
  rainbowAppeared: boolean;
  totemChimes: Array<{ x: number; y: number; noteIndex: number }>;
  logDrums: Array<{ x: number; y: number; pitch: number }>;
  crabSnaps: Array<{ x: number; y: number }>;
  snowSneezes: Array<{ x: number; y: number }>;
  crystalChimes: Array<{ x: number; y: number; noteIndex: number }>;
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
  stego: {
    nameVi: 'Khủng Long Kiếm Lưng',
    clipId: 'dino_stego',
    locomotion: 'land',
    diet: 'herbivore',
    speed: 106,
    scale: 1.06,
  },
  parasaur: {
    nameVi: 'Khủng Long Mào Nhạc',
    clipId: 'dino_parasaur',
    locomotion: 'land',
    diet: 'herbivore',
    speed: 124,
    scale: 1.04,
  },
  plesio: {
    nameVi: 'Khủng Long Biển Xanh',
    clipId: 'dino_plesio',
    locomotion: 'amphibious',
    diet: 'carnivore',
    speed: 134,
    scale: 1.08,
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

export function getBridge2Point(t: number): Vec2 {
  const ct = clamp(t, 0, 1);
  const y = 1410 + ct * 310;
  const x = 1140 + ct * 140 + Math.sin(y * 0.012) * 20;
  return { x, y };
}

export function getBridge3Point(t: number): Vec2 {
  const ct = clamp(t, 0, 1);
  const y = 1340 + ct * 470;
  const x = 2185 - ct * 245 + Math.sin(ct * Math.PI) * 95;
  return { x, y };
}

/**
 * Smooth organic elevation field for the 3-island Cretaceous archipelago.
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

  // South Crystal & Blossom Island (centered around 1560, 1960)
  const sdx = (x - SOUTH_ISLAND_CENTER.x) / SOUTH_ISLAND_CENTER.rx;
  const sdy = (y - SOUTH_ISLAND_CENTER.y) / SOUTH_ISLAND_CENTER.ry;
  const south = 1 - Math.sqrt(sdx * sdx + sdy * sdy) + wobble * 0.92;

  // Smooth Continuous Sandbar Bridge 1 connecting West & East Islands around x=1460..1920, y=995
  const tx = clamp((x - 1460) / 460, 0, 1);
  const segX = 1460 + tx * 460;
  const segY = 995 + Math.sin(segX * 0.009) * 18;
  const dBridge = Math.hypot((x - segX) * 0.9, y - segY);
  const bridge = 0.14 - (dBridge - 58) * 0.0068 + wobble * 0.25;

  // Bridge 2 connecting West <-> South
  const ty2 = clamp((y - 1410) / 310, 0, 1);
  const seg2Y = 1410 + ty2 * 310;
  const seg2X = 1140 + ty2 * 140 + Math.sin(seg2Y * 0.012) * 20;
  const dBridge2 = Math.hypot(x - seg2X, (y - seg2Y) * 0.9);
  const bridge2 = 0.12 - (dBridge2 - 48) * 0.0068 + wobble * 0.25;

  // Bridge 3 connecting East <-> South
  const ty3 = clamp((y - 1340) / 470, 0, 1);
  const seg3Y = 1340 + ty3 * 470;
  const seg3X = 2185 - ty3 * 245 + Math.sin(ty3 * Math.PI) * 95;
  const dBridge3 = Math.hypot((x - seg3X) * 0.92, y - seg3Y);
  const bridge3 = 0.12 - (dBridge3 - 48) * 0.0068 + wobble * 0.25;

  return Math.max(west, east, south, bridge, bridge2, bridge3);
}

export function getTerrainAt(x: number, y: number): TerrainKind {
  // Check crystal pool inside South Island first
  const cdx = (x - CRYSTAL_POOL_CENTER.x) / CRYSTAL_POOL_CENTER.rx;
  const cdy = (y - CRYSTAL_POOL_CENTER.y) / CRYSTAL_POOL_CENTER.ry;
  if (Math.hypot(cdx, cdy) < 1.0 + Math.sin(y * 0.032 + x * 0.018) * 0.06) {
    return 'crystal';
  }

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
    volcanoStyle: null,
    lavaSplashes: [],
    caveExits: [],
    boulderCaveTeleport: [],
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
    dinoGreetings: [],
    mushroomChain: [],
    geyserErupts: [],
    campfireLitEvents: [],
    campfireExtinguished: [],
    whirlpoolSwirls: [],
    lightningStrikes: [],
    rainbowAppeared: false,
    totemChimes: [],
    logDrums: [],
    crabSnaps: [],
    snowSneezes: [],
    crystalChimes: [],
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
      eruptionStyle: 'lava_fountain',
      nextStyleIndex: 0,
      tapCooldown: 0,
      ringPulse: 0,
      burstParticles: [],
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
      spoutTimer: 0,
    },
    clouds: [],
    geysers: [],
    giantBlooms: [],
    butterflies: [],
    hollowLogs: [],
    stoneTotems: [],
    campfires: [],
    coralReefs: [],
    pearlClams: [],
    seaTurtles: [],
    jellyfishes: [],
    beachCrabs: [],
    starfishes: [],
    whirlpools: [],
    driftwoods: [],
    crystalClusters: [],
    mantaRays: [],
    dragonflies: [],
    weatherZones: [],
    footprints: [],
    footprintCursor: 0,
    ripples: [],
    rippleCursor: 0,
    activeTraceDinoId: null,
    tarHintShownForDino: new Set<number>(),
    greetCooldown: 0,
    snowSneezeCooldown: 0,
    thunderCooldown: 0,
    rainbowSpoken: false,
    pendingMushroomChain: [],
  };

  // 9 iconic species living across all 3 islands
  state.dinos = [
    createDino(state, 'trex', 980, 910, false),
    createDino(state, 'brachio', 1170, 940, false),
    createDino(state, 'tricera', 900, 1060, false),
    createDino(state, 'ankylo', 1320, 820, false),
    createDino(state, 'spino', 2080, 900, false),
    createDino(state, 'ptero', 1120, 740, false),
    createDino(state, 'stego', 1335, 1985, false),
    createDino(state, 'parasaur', 1745, 2005, false),
    createDino(state, 'plesio', 1665, 1595, false),
  ];
  state.dinos[0].angle = 0.2;
  state.dinos[1].angle = -2.4;
  state.dinos[2].angle = -0.35;
  state.dinos[3].angle = 2.6;
  state.dinos[4].angle = -0.6;
  state.dinos[6].angle = 0.15;
  state.dinos[7].angle = -2.8;
  state.dinos[8].angle = 0.5;

  // 5 warm stone egg nests (2 eggs each) across all 3 islands
  const nestSpecs: Array<[number, number, DinoSpecies, DinoSpecies]> = [
    [1085, 1045, 'trex', 'brachio'],
    [825, 830, 'tricera', 'ankylo'],
    [2250, 1015, 'spino', 'ptero'],
    [1405, 1895, 'stego', 'parasaur'],
    [1720, 2105, 'plesio', 'tricera'],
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

  // 8 rollable boulders (near volcano slope, ridge, valley, east island & south island)
  const boulderCoords: Array<[number, number, number]> = [
    [790, 665, 24],
    [545, 760, 22],
    [940, 675, 20],
    [1310, 720, 25],
    [1185, 1265, 23],
    [2010, 1090, 22],
    [1255, 1940, 23],
    [1840, 2030, 22],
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

  // 4 ancient fossil rocks
  const fossilSpecs: Array<[number, number, FossilRock['kind']]> = [
    [1465, 675, 'amber'],
    [1140, 1215, 'ammonite'],
    [2040, 745, 'fern'],
    [1780, 1915, 'amber'],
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
    // Island 3 trees & bushes
    ['palm', 1275, 2045, 1.06],
    ['palm', 1845, 1870, 1.02],
    ['berry', 1425, 2085, 1.02],
    ['berry', 1765, 2055, 0.98],
    ['fern', 1515, 1825, 0.98],
    ['fern', 1650, 2145, 0.96],
  ];
  for (const [kind, tx, ty, sc] of treeSpecs) {
    state.trees.push({
      id: state.nextId++,
      kind,
      x: tx,
      y: ty,
      scale: sc,
      sway: 0,
      fruits: kind === 'berry' ? 3 : kind === 'palm' ? 2 : 0,
      maxFruits: kind === 'berry' ? 3 : kind === 'palm' ? 2 : 0,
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
    // Island 3 bouncy mushrooms
    [1365, 2075, '#D97278', 0.98],
    [1625, 2095, '#F2C14E', 1.04],
    [1815, 1975, '#9B89C0', 0.94],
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

  // 4 draggable rain clouds
  state.clouds = [
    { id: state.nextId++, x: 960, y: 690, scale: 1.05, rainTimer: 0, driftSpeed: 10, dragging: false },
    { id: state.nextId++, x: 1620, y: 580, scale: 0.94, rainTimer: 0, driftSpeed: 8, dragging: false },
    { id: state.nextId++, x: 2210, y: 740, scale: 1.02, rainTimer: 0, driftSpeed: 9, dragging: false },
    { id: state.nextId++, x: 1320, y: 1805, scale: 1.0, rainTimer: 0, driftSpeed: 9, dragging: false },
  ];

  // Start with a gentle dropped berry near Brachiosaurus & Triceratops
  state.foods.push(
    { id: state.nextId++, kind: 'berry', x: 1120, y: 890, color: '#DC7558', life: 0 },
    { id: state.nextId++, kind: 'berry', x: 945, y: 1085, color: '#D97278', life: 0 }
  );

  // --- 5 New Land Object Types (plus Island 3 expansions) ---
  const geyserSpecs: Array<[number, number, number]> = [
    [505, 860, 1.05],
    [840, 560, 0.96],
    [1985, 675, 1.0],
    [1315, 2105, 1.0],
  ];
  for (const [gx, gy, sc] of geyserSpecs) {
    state.geysers.push({ id: state.nextId++, x: gx, y: gy, eruptTimer: 0, coolTimer: 0, scale: sc });
  }

  const bloomSpecs: Array<[number, number, string, number]> = [
    [740, 960, '#E87A88', 1.0],
    [1080, 620, '#F2B84B', 0.95],
    [1360, 1085, '#B28AD6', 1.02],
    [2110, 1225, '#EC8F6A', 1.06],
    [2385, 1015, '#F2C14E', 0.96],
    [1460, 2145, '#E87A88', 1.06],
    [1690, 2135, '#9B89C0', 1.02],
  ];
  for (const [bx, by, col, sc] of bloomSpecs) {
    state.giantBlooms.push({
      id: state.nextId++,
      x: bx,
      y: by,
      color: col,
      open: 0.25,
      targetOpen: 0.25,
      timer: 0,
      scale: sc,
    });
  }

  const butterflyColors = ['#F2C14E', '#EC8F6A', '#9B89C0', '#7BC4D4', '#E87A88', '#F6D365'];
  for (let i = 0; i < 8; i++) {
    const b = state.giantBlooms[i % state.giantBlooms.length];
    state.butterflies.push({
      id: state.nextId++,
      x: b.x + (Math.random() - 0.5) * 60,
      y: b.y + (Math.random() - 0.5) * 60,
      homeX: b.x,
      homeY: b.y,
      targetX: b.x + (Math.random() - 0.5) * 120,
      targetY: b.y + (Math.random() - 0.5) * 120,
      color: butterflyColors[i % butterflyColors.length],
      phase: i * 1.1,
      speed: 44 + (i % 3) * 12,
    });
  }

  state.hollowLogs = [
    { id: state.nextId++, x: 910, y: 1210, angle: -0.22, bounce: 0, peekTimer: 0, pitch: 1.0 },
    { id: state.nextId++, x: 2175, y: 1155, angle: 0.28, bounce: 0, peekTimer: 0, pitch: 1.24 },
    { id: state.nextId++, x: 1290, y: 1835, angle: 0.35, bounce: 0, peekTimer: 0, pitch: 1.38 },
  ];

  state.stoneTotems = [
    { id: state.nextId++, x: 1470, y: 545, noteIndex: 1, glow: 0, shake: 0 },
    { id: state.nextId++, x: 2425, y: 825, noteIndex: 4, glow: 0, shake: 0 },
    { id: state.nextId++, x: 1875, y: 1945, noteIndex: 5, glow: 0, shake: 0 },
  ];

  state.campfires = [
    { id: state.nextId++, x: 780, y: 745, lit: true, flame: 1.0, smokeTimer: 0 },
    { id: state.nextId++, x: 1225, y: 975, lit: false, flame: 0, smokeTimer: 0 },
    { id: state.nextId++, x: 1560, y: 2165, lit: true, flame: 1.0, smokeTimer: 0 },
  ];

  // --- Singing Crystal Clusters around Island 3 Crystal Pool ---
  const crystalSpecs: Array<[number, number, string, number, number]> = [
    [1425, 1955, '#8CD8E8', 0, 1.08],
    [1695, 1945, '#C4A1E8', 2, 1.04],
    [1555, 1850, '#F6B8D0', 4, 1.0],
    [1570, 2085, '#9CE8C8', 6, 1.05],
  ];
  for (const [cx, cy, col, noteIdx, sc] of crystalSpecs) {
    state.crystalClusters.push({
      id: state.nextId++,
      x: cx,
      y: cy,
      color: col,
      noteIndex: noteIdx,
      glow: 0,
      shake: 0,
      scale: sc,
    });
  }

  // --- 8+ Ocean & Coastline Object/Creature Types (including Island 3 waters) ---
  const coralSpecs: Array<[number, number, number, string[]]> = [
    [275, 680, 1.08, ['#E87A88', '#F2B84B', '#9B89C0']],
    [340, 1385, 1.04, ['#EC8F6A', '#E87A88', '#7BC4D4']],
    [1645, 765, 1.0, ['#F2C14E', '#EC8F6A', '#7CAE95']],
    [1665, 1295, 1.1, ['#E87A88', '#9B89C0', '#F2C14E']],
    [2615, 725, 1.06, ['#EC8F6A', '#7BC4D4', '#E87A88']],
    [2535, 1335, 1.02, ['#9B89C0', '#F2B84B', '#E87A88']],
    [960, 2140, 1.06, ['#7BC4D4', '#F2B84B', '#E87A88']],
    [2240, 2160, 1.04, ['#EC8F6A', '#9B89C0', '#7BC4D4']],
  ];
  for (const [cx, cy, sc, pal] of coralSpecs) {
    state.coralReefs.push({ id: state.nextId++, x: cx, y: cy, scale: sc, palette: pal, sway: 0, fishBurst: 0 });
  }

  const clamSpecs: Array<[number, number, number]> = [
    [1490, 1450, 1.02],
    [1685, 1135, 0.98],
    [2015, 1525, 1.05],
    [685, 1525, 1.0],
    [1080, 1690, 1.0],
    [2140, 1940, 1.02],
  ];
  for (const [px, py, sc] of clamSpecs) {
    state.pearlClams.push({ id: state.nextId++, x: px, y: py, open: false, openProgress: 0, sparkle: 0, scale: sc });
  }

  const turtleSpecs: Array<[number, number, number, number, number, number]> = [
    [250, 1080, 72, 115, 0.28, 1.04],
    [1680, 470, 135, 68, -0.26, 0.98],
    [2420, 1780, 120, 80, 0.24, 1.02],
    [790, 1960, 95, 110, -0.22, 1.0],
  ];
  for (const [cx, cy, rx, ry, spd, sc] of turtleSpecs) {
    state.seaTurtles.push({
      id: state.nextId++,
      x: cx + rx,
      y: cy,
      centerX: cx,
      centerY: cy,
      radiusX: rx,
      radiusY: ry,
      angle: 0,
      orbitAngle: Math.random() * Math.PI * 2,
      speed: spd,
      spinTimer: 0,
      scale: sc,
    });
  }

  const jellySpecs: Array<[number, number, string, number]> = [
    [220, 620, '#A5E8FF', 0],
    [320, 1550, '#F5B8FF', 2],
    [1660, 310, '#A8F5E0', 4],
    [2580, 560, '#FFE4A3', 5],
    [2540, 1490, '#A5E8FF', 7],
    [1180, 2360, '#F5B8FF', 1],
    [2060, 2350, '#A8F5E0', 6],
  ];
  for (const [jx, jy, col, noteIdx] of jellySpecs) {
    state.jellyfishes.push({
      id: state.nextId++,
      x: jx,
      y: jy,
      baseY: jy,
      phase: Math.random() * Math.PI * 2,
      color: col,
      noteIndex: noteIdx,
      glowBoost: 0,
      bounce: 0,
    });
  }

  state.beachCrabs = [];
  const crabCoords: Array<[number, number]> = [
    [1585, 975],
    [1745, 1010],
    [880, 1455],
    [1925, 675],
    [2455, 1045],
    [1220, 1795],
    [1935, 1785],
  ];
  for (const [cx, cy] of crabCoords) {
    state.beachCrabs.push({
      id: state.nextId++,
      x: cx,
      y: cy,
      homeX: cx,
      homeY: cy,
      vx: 0,
      vy: 0,
      snapTimer: 0,
      scurryTimer: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  const starSpecs: Array<[number, number, string, number]> = [
    [1520, 995, '#E87A88', 0.92],
    [1695, 1045, '#F2C14E', 1.0],
    [1045, 1455, '#EC8F6A', 0.96],
    [1865, 955, '#9B89C0', 0.88],
    [2410, 1145, '#E87A88', 0.95],
    [515, 1125, '#F2C14E', 0.9],
    [1160, 1895, '#EC8F6A', 0.94],
    [1965, 1855, '#7BC4D4', 0.96],
  ];
  for (const [sx, sy, col, sc] of starSpecs) {
    state.starfishes.push({
      id: state.nextId++,
      x: sx,
      y: sy,
      color: col,
      angle: Math.random() * Math.PI,
      spinVel: 0,
      scale: sc,
    });
  }

  state.whirlpools = [
    { id: state.nextId++, x: 1695, y: 640, r: 86, phase: 0, boostTimer: 0 },
    { id: state.nextId++, x: 295, y: 860, r: 80, phase: 2.1, boostTimer: 0 },
    { id: state.nextId++, x: 2430, y: 2060, r: 84, phase: 4.0, boostTimer: 0 },
  ];

  state.driftwoods = [
    { id: state.nextId++, x: 1585, y: 1220, vx: 0, vy: 0, angle: -0.25, length: 78, dragging: false },
    { id: state.nextId++, x: 1830, y: 730, vx: 0, vy: 0, angle: 0.4, length: 72, dragging: false },
    { id: state.nextId++, x: 360, y: 1180, vx: 0, vy: 0, angle: 0.15, length: 74, dragging: false },
    { id: state.nextId++, x: 1040, y: 1820, vx: 0, vy: 0, angle: -0.18, length: 74, dragging: false },
  ];

  // --- Graceful Ocean Manta Rays ---
  const mantaSpecs: Array<[number, number, number, number, number, number]> = [
    [680, 1780, 115, 85, 0.24, 1.02],
    [2480, 1480, 95, 115, -0.22, 0.96],
    [1560, 2375, 145, 55, 0.2, 1.06],
  ];
  for (const [cx, cy, rx, ry, spd, sc] of mantaSpecs) {
    state.mantaRays.push({
      id: state.nextId++,
      x: cx + rx,
      y: cy,
      centerX: cx,
      centerY: cy,
      radiusX: rx,
      radiusY: ry,
      angle: 0,
      orbitAngle: Math.random() * Math.PI * 2,
      speed: spd,
      flipTimer: 0,
      scale: sc,
    });
  }

  // --- Shimmering Dragonflies hovering over Crystal Pool & East Swamp ---
  const dfColors = ['#7ED8E8', '#C4A1E8', '#9CE8C8', '#F6B8D0', '#FFE38A'];
  for (let i = 0; i < 5; i++) {
    const isCrystal = i < 3;
    const homeX = isCrystal ? CRYSTAL_POOL_CENTER.x : SWAMP_CENTER.x;
    const homeY = isCrystal ? CRYSTAL_POOL_CENTER.y : SWAMP_CENTER.y;
    state.dragonflies.push({
      id: state.nextId++,
      x: homeX + (Math.random() - 0.5) * 140,
      y: homeY + (Math.random() - 0.5) * 100,
      homeX,
      homeY,
      targetX: homeX + (Math.random() - 0.5) * 180,
      targetY: homeY + (Math.random() - 0.5) * 120,
      color: dfColors[i % dfColors.length],
      phase: i * 1.4,
      loopTimer: 0,
      speed: 74 + (i % 3) * 14,
    });
  }

  // --- 6 Regional Weather Clusters ---
  state.weatherZones = [
    {
      id: 'volcano_ash',
      nameVi: 'Tro ấm núi lửa',
      x: 650,
      y: 560,
      r: 340,
      triggerX: 515,
      triggerY: 455,
      active: false,
      intensity: 0,
      timer: 0,
      lightningFlash: 0,
      rainbowAlpha: 0,
      pulsePhase: 0.4,
    },
    {
      id: 'valley_breeze',
      nameVi: 'Gió mát thung lũng',
      x: 1080,
      y: 960,
      r: 390,
      triggerX: 1045,
      triggerY: 725,
      active: false,
      intensity: 0,
      timer: 0,
      lightningFlash: 0,
      rainbowAlpha: 0,
      pulsePhase: 1.5,
    },
    {
      id: 'rock_snow',
      nameVi: 'Tuyết rơi đỉnh đá',
      x: 1390,
      y: 620,
      r: 290,
      triggerX: 1380,
      triggerY: 470,
      active: false,
      intensity: 0,
      timer: 0,
      lightningFlash: 0,
      rainbowAlpha: 0,
      pulsePhase: 2.8,
    },
    {
      id: 'swamp_rain',
      nameVi: 'Mưa rào đầm lầy',
      x: 2180,
      y: 960,
      r: 410,
      triggerX: 2195,
      triggerY: 650,
      active: false,
      intensity: 0,
      timer: 0,
      lightningFlash: 0,
      rainbowAlpha: 0,
      pulsePhase: 3.9,
    },
    {
      id: 'sea_squall',
      nameVi: 'Giông biển xa',
      x: 1820,
      y: 1480,
      r: 440,
      triggerX: 1755,
      triggerY: 1215,
      active: false,
      intensity: 0,
      timer: 0,
      lightningFlash: 0,
      rainbowAlpha: 0,
      pulsePhase: 5.1,
    },
    {
      id: 'south_blossom',
      nameVi: 'Mưa hoa đảo Nam',
      x: SOUTH_ISLAND_CENTER.x,
      y: SOUTH_ISLAND_CENTER.y,
      r: 410,
      triggerX: SOUTH_ISLAND_CENTER.x,
      triggerY: 1695,
      active: false,
      intensity: 0,
      timer: 0,
      lightningFlash: 0,
      rainbowAlpha: 0,
      pulsePhase: 0.9,
    },
  ];

  return state;
}

export function clampCamera(state: DinoIslandState, viewW = 1280, viewH = 720): void {
  state.camera.zoom = clamp(state.camera.zoom, MIN_ZOOM, MAX_ZOOM);
  const halfW = (viewW * 0.5) / state.camera.zoom;
  const halfH = (viewH * 0.5) / state.camera.zoom;
  const minX = Math.min(WORLD_W * 0.5, halfW);
  const maxX = Math.max(WORLD_W * 0.5, WORLD_W - halfW);
  const minY = Math.min(WORLD_H * 0.5, halfH);
  const maxY = Math.max(WORLD_H * 0.5, WORLD_H - halfH);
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

  // T-Rex roar playfully startles nearby herbivores!
  if (dino.species === 'trex' && !dino.isBaby) {
    for (const other of state.dinos) {
      if (other.id !== dino.id && other.diet === 'herbivore' && other.state !== 'in_cave' && other.state !== 'stuck_tar') {
        const dist = Math.hypot(other.x - dino.x, other.y - dino.y);
        if (dist < 170) {
          const len = Math.max(1, dist);
          const tx = other.x + ((other.x - dino.x) / len) * 115;
          const ty = other.y + ((other.y - dino.y) / len) * 115;
          other.path = [findNearestWalkable(tx, ty, other.locomotion)];
          other.state = 'walking';
          other.bounce = 0.85;
        }
      }
    }
  }
  // Ankylosaurus tail-slams nearby fossil rocks on tap!
  if (dino.species === 'ankylo') {
    for (const fr of state.fossilRocks) {
      if (!fr.discovered && Math.hypot(fr.x - dino.x, fr.y - dino.y) < 120) {
        tapFossilRock(state, fr.id);
      }
    }
  }
  // Triceratops shakes nearby berry bushes & palm trees!
  if (dino.species === 'tricera') {
    for (const t of state.trees) {
      if ((t.kind === 'berry' || t.kind === 'palm') && t.fruits > 0 && Math.hypot(t.x - dino.x, t.y - dino.y) < 135) {
        shakeTree(state, t.id);
      }
    }
  }
  // Stegosaurus chimes nearby crystals & shakes berry bushes!
  if (dino.species === 'stego') {
    for (const cc of state.crystalClusters) {
      if (Math.hypot(cc.x - dino.x, cc.y - dino.y) < 160) {
        tapCrystalCluster(state, cc.id);
      }
    }
    for (const t of state.trees) {
      if (t.kind === 'berry' && t.fruits > 0 && Math.hypot(t.x - dino.x, t.y - dino.y) < 140) {
        shakeTree(state, t.id);
      }
    }
  }
  // Parasaurolophus honks cheerfully: bounces nearby dinos & chimes totems/crystals!
  if (dino.species === 'parasaur') {
    for (const other of state.dinos) {
      if (other.id !== dino.id && other.state !== 'in_cave' && Math.hypot(other.x - dino.x, other.y - dino.y) < 220) {
        other.bounce = Math.max(other.bounce, 0.85);
        if (other.state === 'idle') {
          other.state = 'happy';
          other.stateTimer = 0.8;
        }
      }
    }
    for (const st of state.stoneTotems) {
      if (Math.hypot(st.x - dino.x, st.y - dino.y) < 200) tapStoneTotem(state, st.id);
    }
    for (const cc of state.crystalClusters) {
      if (Math.hypot(cc.x - dino.x, cc.y - dino.y) < 200) tapCrystalCluster(state, cc.id);
    }
  }
  // Plesiosaurus splashes ripples & excites nearby turtles/fish!
  if (dino.species === 'plesio') {
    addWaterRipple(state, dino.x, dino.y, 76);
    for (const tu of state.seaTurtles) {
      if (Math.hypot(tu.x - dino.x, tu.y - dino.y) < 260) tu.spinTimer = 1.1;
    }
    for (const f of state.fishes) {
      if (Math.hypot(f.centerX - dino.x, f.centerY - dino.y) < 280) f.jumpHeight = 1.0;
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

export function triggerVolcanoEruption(
  state: DinoIslandState,
  forcedStyle?: VolcanoEruptionStyle
): boolean {
  if (!forcedStyle && state.volcano.tapCooldown > 0) return false;
  const vol = state.volcano;
  const style = forcedStyle ?? VOLCANO_ERUPTION_STYLES[vol.nextStyleIndex];
  const idx = VOLCANO_ERUPTION_STYLES.indexOf(style);
  vol.nextStyleIndex = (idx + 1) % VOLCANO_ERUPTION_STYLES.length;
  vol.eruptionStyle = style;
  vol.eruptTimer = 3.0;
  vol.tapCooldown = 0.55;
  vol.shake = 1.0;
  vol.ringPulse = 1.0;

  // Keep burst particle count bounded for smooth performance on rapid tapping
  if (vol.burstParticles.length > 64) {
    vol.burstParticles.splice(0, vol.burstParticles.length - 44);
  }

  if (style === 'lava_fountain') {
    vol.heat = 1.0;
    // Launch 9 warm arcing lava rocks around the crater
    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * 2 * i) / 9 + (Math.random() - 0.5) * 0.35;
      const spd = 115 + Math.random() * 145;
      vol.lavaRocks.push({
        x: vol.x + Math.cos(a) * 14,
        y: vol.y + Math.sin(a) * 14,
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
      const dist = Math.hypot(d.x - vol.x, d.y - vol.y);
      if (d.locomotion !== 'air' && dist < 340 && d.state !== 'in_cave') {
        const len = Math.max(1, dist);
        const tx = d.x + ((d.x - vol.x) / len) * 210;
        const ty = d.y + ((d.y - vol.y) / len) * 210;
        d.path = [findNearestWalkable(tx, ty, d.locomotion)];
        d.state = 'walking';
        d.bounce = 0.8;
      }
    }
  } else if (style === 'bubble_party') {
    const bubbleColors = ['#A5E8FF', '#F5B8FF', '#A8F5E0', '#FFF2B2', '#FFD1DC'];
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.4;
      const spd = 45 + Math.random() * 95;
      vol.burstParticles.push({
        kind: 'bubble',
        x: vol.x + Math.cos(a) * 18,
        y: vol.y + Math.sin(a) * 12,
        z: 34 + Math.random() * 16,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.65 - 12,
        vz: 68 + Math.random() * 58,
        r: 11 + Math.random() * 11,
        color: bubbleColors[i % bubbleColors.length],
        spin: (Math.random() - 0.5) * 2,
        angle: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 2.8 + Math.random() * 0.9,
      });
    }
    for (const d of state.dinos) {
      if (Math.hypot(d.x - vol.x, d.y - vol.y) < 420 && d.state !== 'in_cave') {
        d.state = 'happy';
        d.stateTimer = 1.4;
        d.bounce = 0.9;
      }
    }
  } else if (style === 'confetti_fireworks') {
    const festColors = ['#E87A88', '#F2C14E', '#7BC4D4', '#9B89C0', '#80C495', '#F29D5B'];
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.25;
      const spd = 95 + Math.random() * 155;
      const isStar = i % 3 === 0;
      vol.burstParticles.push({
        kind: isStar ? 'star' : 'confetti',
        x: vol.x + Math.cos(a) * 14,
        y: vol.y + Math.sin(a) * 10,
        z: 42,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.85,
        vz: 165 + Math.random() * 115,
        r: isStar ? 11 + Math.random() * 4 : 9 + Math.random() * 5,
        color: festColors[i % festColors.length],
        spin: (Math.random() - 0.5) * 10,
        angle: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 2.4 + Math.random() * 0.7,
      });
    }
    for (const bl of state.giantBlooms) {
      if (Math.hypot(bl.x - vol.x, bl.y - vol.y) < 500) {
        bl.targetOpen = 1.0;
        bl.timer = 7.0;
      }
    }
    for (const d of state.dinos) {
      if (Math.hypot(d.x - vol.x, d.y - vol.y) < 420 && d.state !== 'in_cave') {
        d.state = 'happy';
        d.stateTimer = 1.3;
        d.bounce = 0.95;
      }
    }
  } else if (style === 'fruit_rain') {
    const fruitColors = ['#DC7558', '#D97278', '#F2C14E', '#8A5A3A'];
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.3;
      const spd = 95 + Math.random() * 120;
      vol.burstParticles.push({
        kind: 'fruit',
        x: vol.x + Math.cos(a) * 14,
        y: vol.y + Math.sin(a) * 10,
        z: 40,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.85,
        vz: 215 + Math.random() * 95,
        r: 9.5 + Math.random() * 3,
        color: fruitColors[i % fruitColors.length],
        spin: (Math.random() - 0.5) * 6,
        angle: 0,
        life: 0,
        maxLife: 1.6 + Math.random() * 0.4,
      });
    }
    // Spawn 5 real edible berries/coconuts around volcano slope!
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 + Math.random() * 0.5;
      const dist = 165 + Math.random() * 70;
      const isCoconut = i % 2 === 1;
      const fx = clamp(vol.x + Math.cos(a) * dist, 120, WORLD_W - 120);
      const fy = clamp(vol.y + Math.sin(a) * dist, 120, WORLD_H - 120);
      state.foods.push({
        id: state.nextId++,
        kind: isCoconut ? 'coconut' : 'berry',
        x: fx,
        y: fy,
        color: isCoconut ? '#8A5A3A' : i === 0 ? '#DC7558' : '#D97278',
        life: 0,
      });
    }
    while (state.foods.length > 28) state.foods.shift();
    for (const d of state.dinos) {
      if (d.state === 'idle' && Math.hypot(d.x - vol.x, d.y - vol.y) < 420) {
        d.angle = Math.atan2(vol.y - d.y, vol.x - d.x);
        d.bounce = 0.8;
      }
    }
  } else if (style === 'music_notes') {
    const noteColors = ['#9B89C0', '#F2C14E', '#7BC4D4', '#E87A88', '#80C495'];
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.3;
      const spd = 55 + Math.random() * 85;
      vol.burstParticles.push({
        kind: 'note',
        x: vol.x + Math.cos(a) * 16,
        y: vol.y + Math.sin(a) * 10,
        z: 40 + (i % 3) * 12,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.65 - 10,
        vz: 74 + Math.random() * 48,
        r: 18 + (i % 2) * 5,
        color: noteColors[i % noteColors.length],
        spin: (Math.random() - 0.5) * 1.4,
        angle: (Math.random() - 0.5) * 0.3,
        life: 0,
        maxLife: 2.6 + Math.random() * 0.6,
        glyph: i % 2 === 0 ? '♪' : '♫',
      });
    }
    for (const d of state.dinos) {
      if (Math.hypot(d.x - vol.x, d.y - vol.y) < 480 && d.state !== 'in_cave') {
        d.state = 'happy';
        d.stateTimer = 1.4;
        d.bounce = 0.95;
      }
    }
    for (const m of state.mushrooms) {
      if (Math.hypot(m.x - vol.x, m.y - vol.y) < 560) {
        m.bounce = 1.0;
      }
    }
  } else {
    // 'snow_crystals'
    vol.heat = 0.2;
    const snowColors = ['#FFFDF7', '#D4EEFF', '#B6F0FA'];
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.35;
      const spd = 65 + Math.random() * 125;
      vol.burstParticles.push({
        kind: 'snow',
        x: vol.x + Math.cos(a) * 18,
        y: vol.y + Math.sin(a) * 12,
        z: 42 + Math.random() * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.72,
        vz: 92 + Math.random() * 68,
        r: 7 + Math.random() * 6,
        color: snowColors[i % snowColors.length],
        spin: (Math.random() - 0.5) * 4,
        angle: Math.random() * Math.PI,
        life: 0,
        maxLife: 2.8 + Math.random() * 0.8,
      });
    }
    for (const d of state.dinos) {
      if (Math.hypot(d.x - vol.x, d.y - vol.y) < 420 && d.state !== 'in_cave') {
        d.bounce = 0.85;
      }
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

  // Rustling ferns wakes nearby butterflies!
  if (t.kind === 'fern') {
    for (const bf of state.butterflies) {
      if (Math.hypot(bf.x - t.x, bf.y - t.y) < 180) {
        bf.targetX = t.x + (Math.random() - 0.5) * 200;
        bf.targetY = t.y + (Math.random() - 0.5) * 160;
      }
    }
  }

  if ((t.kind === 'berry' || t.kind === 'palm') && t.fruits > 0) {
    t.fruits -= 1;
    t.regrowTimer = 14;
    const isCoconut = t.kind === 'palm';
    const food: DroppedFood = {
      id: state.nextId++,
      kind: isCoconut ? 'coconut' : 'berry',
      x: t.x + (Math.random() - 0.5) * 60,
      y: t.y + 24 + Math.random() * 24,
      color: isCoconut ? '#8A5A3A' : Math.random() > 0.4 ? '#DC7558' : '#D97278',
      life: 0,
    };
    state.foods.push(food);
    if (state.foods.length > 24) state.foods.shift();
    return food;
  }
  return null;
}

export function tapMushroom(state: DinoIslandState, mushroomId: number): boolean {
  const m = state.mushrooms.find((x) => x.id === mushroomId);
  if (!m) return false;
  m.bounce = 1.0;
  // Domino chorus: queue nearby mushrooms to bounce sequentially!
  for (const other of state.mushrooms) {
    if (other.id !== m.id) {
      const dist = Math.hypot(other.x - m.x, other.y - m.y);
      if (dist < 130 && !state.pendingMushroomChain.some((q) => q.id === other.id)) {
        state.pendingMushroomChain.push({ id: other.id, delay: 0.14 + (dist / 130) * 0.22 });
      }
    }
  }
  // Nearby dinos hop cheerfully!
  for (const d of state.dinos) {
    if (d.locomotion !== 'air' && Math.hypot(d.x - m.x, d.y - m.y) < 105) {
      d.bounce = Math.max(d.bounce, 0.72);
    }
  }
  return true;
}

export function tapGeyser(state: DinoIslandState, geyserId: number): boolean {
  const g = state.geysers.find((x) => x.id === geyserId);
  if (!g || g.eruptTimer > 0.5) return false;
  g.eruptTimer = 2.4;
  // Geyser steam pushes nearby boulders and makes dinos hop!
  for (const b of state.boulders) {
    const dist = Math.hypot(b.x - g.x, b.y - g.y);
    if (dist < 95) {
      const len = Math.max(1, dist);
      pushBoulder(state, b.id, ((b.x - g.x) / len) * 240, ((b.y - g.y) / len) * 240);
    }
  }
  for (const d of state.dinos) {
    if (d.locomotion !== 'air' && Math.hypot(d.x - g.x, d.y - g.y) < 100) {
      d.bounce = 0.95;
      d.state = 'happy';
      d.stateTimer = 0.85;
    }
  }
  return true;
}

export function tapGiantBloom(state: DinoIslandState, bloomId: number): boolean {
  const b = state.giantBlooms.find((x) => x.id === bloomId);
  if (!b) return false;
  b.targetOpen = b.targetOpen > 0.7 ? 0.3 : 1.0;
  b.timer = 7.5;
  // Opening attracts butterflies to flutter around this flower!
  if (b.targetOpen > 0.7) {
    for (const bf of state.butterflies) {
      if (Math.hypot(bf.x - b.x, bf.y - b.y) < 420) {
        bf.targetX = b.x + (Math.random() - 0.5) * 48;
        bf.targetY = b.y + (Math.random() - 0.5) * 40;
      }
    }
  }
  return true;
}

export function tapHollowLog(state: DinoIslandState, logId: number): { hit: boolean; pitch: number } {
  const l = state.hollowLogs.find((x) => x.id === logId);
  if (!l) return { hit: false, pitch: 1 };
  l.bounce = 1.0;
  l.peekTimer = 2.4;
  return { hit: true, pitch: l.pitch };
}

export function tapStoneTotem(state: DinoIslandState, totemId: number): number | null {
  const t = state.stoneTotems.find((x) => x.id === totemId);
  if (!t) return null;
  t.glow = 1.0;
  t.shake = 1.0;
  return t.noteIndex;
}

export function tapCampfire(state: DinoIslandState, fireId: number): boolean {
  const f = state.campfires.find((x) => x.id === fireId);
  if (!f) return false;
  f.lit = !f.lit;
  f.flame = f.lit ? 1.0 : 0;
  return f.lit;
}

export function tapCoralReef(state: DinoIslandState, reefId: number): boolean {
  const c = state.coralReefs.find((x) => x.id === reefId);
  if (!c) return false;
  c.sway = 1.0;
  c.fishBurst = 1.0;
  addWaterRipple(state, c.x, c.y, 64 * c.scale);
  return true;
}

export function tapPearlClam(state: DinoIslandState, clamId: number): boolean {
  const cl = state.pearlClams.find((x) => x.id === clamId);
  if (!cl) return false;
  cl.open = !cl.open;
  if (cl.open) {
    cl.sparkle = 1.0;
    addWaterRipple(state, cl.x, cl.y, 52 * cl.scale);
  }
  return cl.open;
}

export function tapSeaTurtle(state: DinoIslandState, turtleId: number): boolean {
  const t = state.seaTurtles.find((x) => x.id === turtleId);
  if (!t) return false;
  t.spinTimer = 1.3;
  addWaterRipple(state, t.x, t.y, 58);
  return true;
}

export function tapJellyfish(state: DinoIslandState, jellyId: number): number | null {
  const j = state.jellyfishes.find((x) => x.id === jellyId);
  if (!j) return null;
  j.bounce = 1.0;
  j.glowBoost = 1.0;
  addWaterRipple(state, j.x, j.y, 44);
  return j.noteIndex;
}

export function tapBeachCrab(state: DinoIslandState, crabId: number): boolean {
  const c = state.beachCrabs.find((x) => x.id === crabId);
  if (!c) return false;
  c.snapTimer = 0.7;
  c.scurryTimer = 1.1;
  const dir = Math.random() > 0.5 ? 1 : -1;
  c.vx = dir * 115;
  c.vy = (Math.random() - 0.5) * 40;
  return true;
}

export function tapStarfish(state: DinoIslandState, starId: number): boolean {
  const s = state.starfishes.find((x) => x.id === starId);
  if (!s) return false;
  s.spinVel = 8.5;
  return true;
}

export function tapWhirlpool(state: DinoIslandState, poolId: number): boolean {
  const w = state.whirlpools.find((x) => x.id === poolId);
  if (!w) return false;
  w.boostTimer = 3.2;
  addWaterRipple(state, w.x, w.y, w.r + 34);
  return true;
}

export function pushDriftwood(
  state: DinoIslandState,
  woodId: number,
  vx: number,
  vy: number
): boolean {
  const d = state.driftwoods.find((x) => x.id === woodId);
  if (!d) return false;
  const maxSpd = 380;
  const spd = Math.hypot(vx, vy);
  if (spd > maxSpd) {
    d.vx = (vx / spd) * maxSpd;
    d.vy = (vy / spd) * maxSpd;
  } else {
    d.vx = vx;
    d.vy = vy;
  }
  return true;
}

export function getWeatherAt(state: DinoIslandState, x: number, y: number): WeatherZone | null {
  for (const z of state.weatherZones) {
    if (z.active && Math.hypot(x - z.x, y - z.y) <= z.r) {
      return z;
    }
  }
  return null;
}

export function tapCrystalCluster(state: DinoIslandState, crystalId: number): number | null {
  const cc = state.crystalClusters.find((x) => x.id === crystalId);
  if (!cc) return null;
  cc.glow = 1.0;
  cc.shake = 1.0;
  return cc.noteIndex;
}

export function tapMantaRay(state: DinoIslandState, rayId: number): boolean {
  const mr = state.mantaRays.find((x) => x.id === rayId);
  if (!mr) return false;
  mr.flipTimer = 1.3;
  addWaterRipple(state, mr.x, mr.y, 70 * mr.scale);
  return true;
}

export function tapDragonfly(state: DinoIslandState, dfId: number): boolean {
  const df = state.dragonflies.find((x) => x.id === dfId);
  if (!df) return false;
  df.loopTimer = 1.25;
  df.targetX = df.homeX + (Math.random() - 0.5) * 190;
  df.targetY = df.homeY + (Math.random() - 0.5) * 130;
  return true;
}

export function toggleWeatherZone(state: DinoIslandState, zoneId: WeatherZoneId): boolean {
  const z = state.weatherZones.find((w) => w.id === zoneId);
  if (!z) return false;
  z.active = !z.active;
  z.timer = z.active ? 16 : 0;
  if (z.active && z.id === 'swamp_rain') {
    z.rainbowAlpha = 0.05;
  }
  if (z.active && z.id === 'sea_squall') {
    z.lightningFlash = 0.85;
    triggerSeaCreature(state);
    for (const j of state.jellyfishes) j.glowBoost = 1.0;
  }
  if (z.active && z.id === 'volcano_ash') {
    state.volcano.heat = Math.min(1, state.volcano.heat + 0.35);
  }
  return z.active;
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
  if (sc.targetEmerge > 0.5 && sc.timer > 2) {
    sc.spoutTimer = 1.8;
    addWaterRipple(state, sc.x, sc.y, 108);
    return false;
  }
  sc.targetEmerge = 1;
  sc.timer = 6.5;
  sc.spoutTimer = 2.0;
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

  // Volcano update, arcing lava rocks & 6-style burst particles
  const vol = state.volcano;
  vol.tapCooldown = Math.max(0, vol.tapCooldown - dt);
  vol.ringPulse = Math.max(0, vol.ringPulse - dt * 1.15);
  if (vol.eruptTimer > 0) {
    vol.eruptTimer = Math.max(0, vol.eruptTimer - dt);
    vol.shake = Math.max(0, vol.shake - dt * 0.65);
  } else {
    vol.shake = Math.max(0, vol.shake - dt * 1.4);
    vol.heat = Math.max(0.22, vol.heat - dt * 0.14);
  }

  for (let i = vol.burstParticles.length - 1; i >= 0; i--) {
    const p = vol.burstParticles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      vol.burstParticles.splice(i, 1);
      continue;
    }
    p.angle += p.spin * dt;
    if (p.kind === 'bubble') {
      p.x += p.vx * dt + Math.sin(p.life * 4 + i) * 18 * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= Math.exp(-0.7 * dt);
      p.vy *= Math.exp(-0.7 * dt);
      p.vz = Math.max(24, p.vz - 10 * dt);
    } else if (p.kind === 'confetti' || p.kind === 'star') {
      p.vz -= 210 * dt;
      p.x += p.vx * dt + Math.sin(p.life * 6 + i) * 22 * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      if (p.z === 0) {
        p.vx *= 0.85;
        p.vy *= 0.85;
      }
    } else if (p.kind === 'fruit') {
      p.vz -= 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
    } else if (p.kind === 'note') {
      p.x += p.vx * dt + Math.sin(p.life * 5 + i) * 28 * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= Math.exp(-0.65 * dt);
    } else {
      // 'snow'
      p.vz -= 68 * dt;
      p.x += p.vx * dt + Math.sin(p.life * 3.5 + i) * 24 * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vx *= Math.exp(-0.9 * dt);
      p.vy *= Math.exp(-0.9 * dt);
    }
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
        // Lava rock lights nearby unlit campfires!
        for (const cf of state.campfires) {
          if (!cf.lit && Math.hypot(lr.x - cf.x, lr.y - cf.y) < 120) {
            cf.lit = true;
            cf.flame = 1.0;
            ev.campfireLitEvents.push({ x: cf.x, y: cf.y });
          }
        }
        // Lava rock warms nearby nests!
        for (const nest of state.nests) {
          if (Math.hypot(lr.x - nest.x, lr.y - nest.y) < 130) {
            for (const egg of nest.eggs) {
              if (!egg.hatched) egg.wobble = Math.max(egg.wobble, 0.9);
            }
          }
        }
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
      if (vd < vol.craterR + 10 && vol.tapCooldown <= 0) {
        if (triggerVolcanoEruption(state)) {
          ev.volcanoErupted = true;
          ev.volcanoStyle = vol.eruptionStyle;
          ev.boulderHits.push({ kind: 'volcano', x: vol.x, y: vol.y });
        }
        b.vx = 180;
        b.vy = 140;
      }

      // Boulder hits other boulders (elastic bounce!)
      for (const other of state.boulders) {
        if (other.id <= b.id || other.dragging) continue;
        const dx = other.x - b.x;
        const dy = other.y - b.y;
        const dist = Math.hypot(dx, dy);
        const minDist = b.r + other.r;
        if (dist > 0.01 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const push = (minDist - dist) * 0.52;
          b.x -= nx * push;
          b.y -= ny * push;
          other.x += nx * push;
          other.y += ny * push;
          const tmpVx = b.vx;
          const tmpVy = b.vy;
          b.vx = other.vx * 0.78 - nx * 45;
          b.vy = other.vy * 0.78 - ny * 45;
          other.vx = tmpVx * 0.78 + nx * 45;
          other.vy = tmpVy * 0.78 + ny * 45;
          ev.boulderHits.push({ kind: 'boulder', x: (b.x + other.x) * 0.5, y: (b.y + other.y) * 0.5 });
        }
      }

      // Boulder rolls into a cave -> shoots out the other cave!
      for (let ci = 0; ci < 2; ci++) {
        const cave = CAVE_PAIR[ci];
        if (spd > 60 && Math.hypot(b.x - cave.x, b.y - cave.y) < cave.r * 0.65) {
          const exit = CAVE_PAIR[ci === 0 ? 1 : 0];
          b.x = exit.x + Math.cos(exit.angle) * 76;
          b.y = exit.y + Math.sin(exit.angle) * 76;
          b.vx = Math.cos(exit.angle) * Math.max(190, spd * 0.85);
          b.vy = Math.sin(exit.angle) * Math.max(190, spd * 0.85);
          ev.boulderCaveTeleport.push({ boulderId: b.id, x: b.x, y: b.y });
          break;
        }
      }

      // Boulder chimes stone totems!
      for (const st of state.stoneTotems) {
        if (Math.hypot(b.x - st.x, b.y - st.y) < b.r + 28) {
          st.glow = 1.0;
          st.shake = 1.0;
          b.vx *= -0.55;
          b.vy *= -0.55;
          ev.boulderHits.push({ kind: 'totem', x: st.x, y: st.y, noteIndex: st.noteIndex });
          ev.totemChimes.push({ x: st.x, y: st.y, noteIndex: st.noteIndex });
        }
      }

      // Boulder chimes singing crystal clusters!
      for (const cc of state.crystalClusters) {
        if (Math.hypot(b.x - cc.x, b.y - cc.y) < b.r + 26) {
          cc.glow = 1.0;
          cc.shake = 1.0;
          b.vx *= -0.55;
          b.vy *= -0.55;
          ev.crystalChimes.push({ x: cc.x, y: cc.y, noteIndex: cc.noteIndex });
        }
      }

      // Boulder triggers geyser!
      for (const g of state.geysers) {
        if (g.eruptTimer <= 0.2 && Math.hypot(b.x - g.x, b.y - g.y) < b.r + 30) {
          if (tapGeyser(state, g.id)) {
            ev.geyserErupts.push({ x: g.x, y: g.y });
          }
        }
      }

      // Boulder swirls inside whirlpools!
      for (const wp of state.whirlpools) {
        const wdist = Math.hypot(b.x - wp.x, b.y - wp.y);
        if (wdist < wp.r) {
          const ang = Math.atan2(b.y - wp.y, b.x - wp.x);
          b.vx += (-Math.sin(ang) * 260 - (b.x - wp.x) * 2) * dt;
          b.vy += (Math.cos(ang) * 260 - (b.y - wp.y) * 2) * dt;
          wp.boostTimer = Math.max(wp.boostTimer, 1.4);
          ev.boulderHits.push({ kind: 'whirlpool', x: wp.x, y: wp.y });
        }
      }

      // Boulder knocks berry & coconut trees
      for (const t of state.trees) {
        if ((t.kind === 'berry' || t.kind === 'palm') && t.fruits > 0 && Math.hypot(t.x - b.x, t.y - b.y) < b.r + 34) {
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

  // Trees & mushrooms (including domino mushroom chain queue!)
  for (const t of state.trees) {
    t.sway *= Math.exp(-3.2 * dt);
    if ((t.kind === 'berry' || t.kind === 'palm') && t.fruits < t.maxFruits) {
      t.regrowTimer -= dt;
      if (t.regrowTimer <= 0) {
        t.fruits += 1;
        t.regrowTimer = 14;
      }
    }
  }
  for (let i = state.pendingMushroomChain.length - 1; i >= 0; i--) {
    const q = state.pendingMushroomChain[i];
    q.delay -= dt;
    if (q.delay <= 0) {
      state.pendingMushroomChain.splice(i, 1);
      const m = state.mushrooms.find((x) => x.id === q.id);
      if (m) {
        m.bounce = 1.0;
        ev.mushroomChain.push({ id: m.id, x: m.x, y: m.y, color: m.color });
      }
    }
  }
  for (const m of state.mushrooms) {
    m.bounce = Math.max(0, m.bounce - dt * 3.8);
  }

  // --- New Land Objects Updates ---
  for (const g of state.geysers) {
    g.eruptTimer = Math.max(0, g.eruptTimer - dt);
    g.coolTimer = Math.max(0, g.coolTimer - dt);
  }
  for (const bl of state.giantBlooms) {
    if (bl.timer > 0) {
      bl.timer -= dt;
      if (bl.timer <= 0) bl.targetOpen = 0.25;
    }
    bl.open += (bl.targetOpen - bl.open) * Math.min(1, dt * 4.5);
  }
  for (const bf of state.butterflies) {
    bf.phase += dt * 11;
    const dx = bf.targetX - bf.x;
    const dy = bf.targetY - bf.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 16) {
      const pick = state.giantBlooms[(bf.id + Math.floor(state.time * 0.4)) % state.giantBlooms.length];
      bf.targetX = (pick ? pick.x : bf.homeX) + (Math.random() - 0.5) * 90;
      bf.targetY = (pick ? pick.y : bf.homeY) + (Math.random() - 0.5) * 75;
    } else {
      bf.x += (dx / dist) * bf.speed * dt + Math.sin(bf.phase * 0.35) * 14 * dt;
      bf.y += (dy / dist) * bf.speed * dt + Math.cos(bf.phase * 0.28) * 10 * dt;
    }
  }
  for (const hl of state.hollowLogs) {
    hl.bounce = Math.max(0, hl.bounce - dt * 4);
    hl.peekTimer = Math.max(0, hl.peekTimer - dt);
  }
  for (const st of state.stoneTotems) {
    st.glow = Math.max(0, st.glow - dt * 0.85);
    st.shake = Math.max(0, st.shake - dt * 4);
  }
  for (const cf of state.campfires) {
    cf.flame += ((cf.lit ? 1 : 0) - cf.flame) * Math.min(1, dt * 6);
    if (cf.lit) {
      // Rain clouds extinguish campfire!
      for (const cl of state.clouds) {
        if (cl.rainTimer > 0 && Math.hypot(cl.x - cf.x, cl.y - cf.y) < 120) {
          cf.lit = false;
          ev.campfireExtinguished.push({ x: cf.x, y: cf.y });
          ev.steamPuffs.push({ x: cf.x, y: cf.y });
          break;
        }
      }
    }
  }

  // --- New Ocean & Coastline Objects Updates ---
  for (const cr of state.coralReefs) {
    cr.sway = Math.max(0, cr.sway - dt * 2.4);
    cr.fishBurst = Math.max(0, cr.fishBurst - dt * 0.8);
  }
  for (const cl of state.pearlClams) {
    cl.openProgress += ((cl.open ? 1 : 0) - cl.openProgress) * Math.min(1, dt * 4.8);
    cl.sparkle = Math.max(0, cl.sparkle - dt * 0.7);
  }
  for (const tu of state.seaTurtles) {
    if (tu.spinTimer > 0) {
      tu.spinTimer = Math.max(0, tu.spinTimer - dt);
      tu.angle += dt * 9.5;
      tu.orbitAngle += tu.speed * 2.2 * dt;
    } else {
      tu.orbitAngle += tu.speed * dt;
      const nx = tu.centerX + Math.cos(tu.orbitAngle) * tu.radiusX;
      const ny = tu.centerY + Math.sin(tu.orbitAngle) * tu.radiusY;
      tu.angle = Math.atan2(ny - tu.y, nx - tu.x);
      tu.x = nx;
      tu.y = ny;
    }
    // Sea turtle entering whirlpool spins!
    for (const wp of state.whirlpools) {
      if (Math.hypot(tu.x - wp.x, tu.y - wp.y) < wp.r * 0.85 && tu.spinTimer <= 0.1) {
        tu.spinTimer = 1.4;
        wp.boostTimer = Math.max(wp.boostTimer, 1.8);
        ev.whirlpoolSwirls.push({ x: wp.x, y: wp.y });
      }
    }
  }
  for (const jf of state.jellyfishes) {
    jf.phase += dt * 2.2;
    jf.y = jf.baseY + Math.sin(jf.phase) * 14 - jf.bounce * 18;
    jf.bounce = Math.max(0, jf.bounce - dt * 3.2);
    jf.glowBoost = Math.max(0, jf.glowBoost - dt * 0.65);
  }
  for (const cb of state.beachCrabs) {
    cb.phase += dt * 7;
    cb.snapTimer = Math.max(0, cb.snapTimer - dt);
    cb.scurryTimer = Math.max(0, cb.scurryTimer - dt);
    if (Math.hypot(cb.vx, cb.vy) > 4) {
      cb.x = clamp(cb.x + cb.vx * dt, 70, WORLD_W - 70);
      cb.y = clamp(cb.y + cb.vy * dt, 70, WORLD_H - 70);
      cb.vx *= Math.exp(-3.2 * dt);
      cb.vy *= Math.exp(-3.2 * dt);
    } else if (Math.hypot(cb.x - cb.homeX, cb.y - cb.homeY) > 12) {
      cb.x += (cb.homeX - cb.x) * dt * 0.7;
      cb.y += (cb.homeY - cb.y) * dt * 0.7;
    }
    // Dinos or boulders walking close make crabs scurry sideways!
    if (cb.scurryTimer <= 0) {
      for (const d of state.dinos) {
        if (d.locomotion !== 'air' && Math.hypot(d.x - cb.x, d.y - cb.y) < 80) {
          cb.scurryTimer = 1.2;
          cb.snapTimer = 0.5;
          const dir = cb.x >= d.x ? 1 : -1;
          cb.vx = dir * 105;
          cb.vy = (Math.random() - 0.5) * 45;
          ev.crabSnaps.push({ x: cb.x, y: cb.y });
          break;
        }
      }
    }
  }
  for (const sf of state.starfishes) {
    if (Math.abs(sf.spinVel) > 0.05) {
      sf.angle += sf.spinVel * dt;
      sf.spinVel *= Math.exp(-2.6 * dt);
    }
  }
  for (const wp of state.whirlpools) {
    wp.boostTimer = Math.max(0, wp.boostTimer - dt);
    wp.phase += dt * (wp.boostTimer > 0 ? 5.2 : 1.7);
  }
  for (const dw of state.driftwoods) {
    if (dw.dragging) continue;
    const spd = Math.hypot(dw.vx, dw.vy);
    // Gentle drift toward whirlpools!
    for (const wp of state.whirlpools) {
      const dist = Math.hypot(dw.x - wp.x, dw.y - wp.y);
      if (dist < wp.r + 30 && dist > 6) {
        const ang = Math.atan2(dw.y - wp.y, dw.x - wp.x);
        dw.vx += (-Math.sin(ang) * 180 - (dw.x - wp.x) * 1.4) * dt;
        dw.vy += (Math.cos(ang) * 180 - (dw.y - wp.y) * 1.4) * dt;
        dw.angle += dt * 3.8;
        wp.boostTimer = Math.max(wp.boostTimer, 1.2);
      }
    }
    if (spd > 2) {
      const nx = clamp(dw.x + dw.vx * dt, 90, WORLD_W - 90);
      const ny = clamp(dw.y + dw.vy * dt, 90, WORLD_H - 90);
      const terr = getTerrainAt(nx, ny);
      if (terr === 'ocean' || terr === 'shallow' || terr === 'swamp') {
        dw.x = nx;
        dw.y = ny;
        dw.vx *= Math.exp(-1.5 * dt);
        dw.vy *= Math.exp(-1.5 * dt);
        if (spd > 55 && Math.random() < dt * 3) addWaterRipple(state, dw.x, dw.y, 40);
      } else {
        dw.vx *= -0.55;
        dw.vy *= -0.55;
      }
    }
    // Driftwood entering south bay wakes up the Sea Creature!
    if (Math.hypot(dw.x - SEA_BAY_CENTER.x, dw.y - SEA_BAY_CENTER.y) < 175 && state.seaCreature.targetEmerge < 0.5) {
      if (triggerSeaCreature(state)) ev.seaEmerged = true;
    }
  }

  // --- Singing Crystals, Manta Rays & Dragonflies Updates ---
  for (const cc of state.crystalClusters) {
    cc.glow = Math.max(0, cc.glow - dt * 0.75);
    cc.shake = Math.max(0, cc.shake - dt * 4);
  }
  for (const mr of state.mantaRays) {
    if (mr.flipTimer > 0) {
      mr.flipTimer = Math.max(0, mr.flipTimer - dt);
      mr.orbitAngle += mr.speed * 1.9 * dt;
    } else {
      mr.orbitAngle += mr.speed * dt;
    }
    const nx = mr.centerX + Math.cos(mr.orbitAngle) * mr.radiusX;
    const ny = mr.centerY + Math.sin(mr.orbitAngle) * mr.radiusY;
    mr.angle = Math.atan2(ny - mr.y, nx - mr.x);
    mr.x = nx;
    mr.y = ny;
  }
  for (const df of state.dragonflies) {
    df.phase += dt * 22;
    if (df.loopTimer > 0) {
      df.loopTimer = Math.max(0, df.loopTimer - dt);
      const a = state.time * 9 + df.id;
      df.x += Math.cos(a) * 145 * dt;
      df.y += Math.sin(a) * 115 * dt;
    } else {
      const dx = df.targetX - df.x;
      const dy = df.targetY - df.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 18) {
        df.targetX = df.homeX + (Math.random() - 0.5) * 210;
        df.targetY = df.homeY + (Math.random() - 0.5) * 145;
      } else {
        df.x += (dx / dist) * df.speed * dt + Math.sin(df.phase * 0.25) * 18 * dt;
        df.y += (dy / dist) * df.speed * dt + Math.cos(df.phase * 0.22) * 14 * dt;
      }
    }
  }

  // --- 6 Regional Weather Clusters ---
  state.snowSneezeCooldown = Math.max(0, state.snowSneezeCooldown - dt);
  state.thunderCooldown = Math.max(0, state.thunderCooldown - dt);
  for (const wz of state.weatherZones) {
    wz.pulsePhase += dt * 2.1;
    wz.lightningFlash = Math.max(0, wz.lightningFlash - dt * 2.6);
    if (wz.active) {
      wz.timer -= dt;
      if (wz.timer <= 0) wz.active = false;
      wz.intensity = Math.min(1, wz.intensity + dt * 2.4);

      if (wz.id === 'swamp_rain') {
        wz.rainbowAlpha = Math.min(1, wz.rainbowAlpha + dt * 0.45);
        if (!state.rainbowSpoken && wz.rainbowAlpha > 0.45) {
          state.rainbowSpoken = true;
          ev.rainbowAppeared = true;
        }
        // Regrow berries & bloom giant flowers in East island!
        for (const t of state.trees) {
          if (t.kind === 'berry' && Math.hypot(t.x - wz.x, t.y - wz.y) < wz.r && t.fruits < t.maxFruits && Math.random() < dt * 0.8) {
            t.fruits += 1;
            ev.rainBlooms.push({ x: t.x, y: t.y - 12, color: '#DC7558' });
          }
        }
        for (const bl of state.giantBlooms) {
          if (Math.hypot(bl.x - wz.x, bl.y - wz.y) < wz.r) {
            bl.targetOpen = 1.0;
            bl.timer = 6.0;
          }
        }
      } else if (wz.id === 'valley_breeze') {
        for (const t of state.trees) {
          if (Math.hypot(t.x - wz.x, t.y - wz.y) < wz.r) {
            t.sway = Math.max(t.sway, 0.35 + Math.sin(state.time * 4 + t.id) * 0.15);
          }
        }
        for (const bl of state.giantBlooms) {
          if (Math.hypot(bl.x - wz.x, bl.y - wz.y) < wz.r) {
            bl.targetOpen = 1.0;
            bl.timer = 5.0;
          }
        }
      } else if (wz.id === 'rock_snow') {
        if (state.snowSneezeCooldown <= 0) {
          for (const d of state.dinos) {
            if (Math.hypot(d.x - wz.x, d.y - wz.y) < wz.r * 0.9) {
              d.bounce = 0.8;
              state.snowSneezeCooldown = 4.5;
              ev.snowSneezes.push({ x: d.x, y: d.y });
              break;
            }
          }
        }
      } else if (wz.id === 'volcano_ash') {
        vol.heat = Math.min(1, vol.heat + dt * 0.18);
      } else if (wz.id === 'sea_squall') {
        if (state.thunderCooldown <= 0 && Math.random() < dt * 0.35) {
          state.thunderCooldown = 5.2;
          wz.lightningFlash = 1.0;
          ev.lightningStrikes.push({ x: wz.x + (Math.random() - 0.5) * 180, y: wz.y - 80 });
        }
        for (const jf of state.jellyfishes) {
          if (Math.hypot(jf.x - wz.x, jf.y - wz.y) < wz.r + 220) {
            jf.glowBoost = Math.max(jf.glowBoost, 0.65);
          }
        }
      } else if (wz.id === 'south_blossom') {
        for (const t of state.trees) {
          if (Math.hypot(t.x - wz.x, t.y - wz.y) < wz.r) {
            t.sway = Math.max(t.sway, 0.28 + Math.sin(state.time * 3.2 + t.id) * 0.1);
          }
        }
        for (const bl of state.giantBlooms) {
          if (Math.hypot(bl.x - wz.x, bl.y - wz.y) < wz.r) {
            bl.targetOpen = 1.0;
            bl.timer = 6.0;
          }
        }
        for (const cc of state.crystalClusters) {
          if (Math.hypot(cc.x - wz.x, cc.y - wz.y) < wz.r) {
            cc.glow = Math.max(cc.glow, 0.52);
          }
        }
      }
    } else {
      wz.intensity = Math.max(0, wz.intensity - dt * 1.8);
      if (wz.id === 'swamp_rain') {
        wz.rainbowAlpha = Math.max(0, wz.rainbowAlpha - dt * 0.28);
        if (wz.rainbowAlpha <= 0.05) state.rainbowSpoken = false;
      }
    }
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
  sc.spoutTimer = Math.max(0, sc.spoutTimer - dt);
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

  // Dino-to-Dino friendly greetings!
  state.greetCooldown = Math.max(0, state.greetCooldown - dt);
  if (state.greetCooldown <= 0) {
    for (let i = 0; i < state.dinos.length; i++) {
      const a = state.dinos[i];
      if (a.state === 'in_cave' || a.state === 'sleeping' || a.locomotion === 'air') continue;
      for (let j = i + 1; j < state.dinos.length; j++) {
        const b = state.dinos[j];
        if (b.state === 'in_cave' || b.state === 'sleeping' || b.locomotion === 'air') continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < 84) {
          if (a.diet === 'herbivore' && b.diet === 'herbivore') {
            a.bounce = Math.max(a.bounce, 0.72);
            b.bounce = Math.max(b.bounce, 0.72);
            state.greetCooldown = 6.5;
            ev.dinoGreetings.push({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 - 24 });
            break;
          }
        }
      }
      if (state.greetCooldown > 0) break;
    }
  }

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

      // Land dinos bounce mushrooms (domino chorus!), trigger geysers, drum hollow logs & warm eggs!
      for (const m of state.mushrooms) {
        if (m.bounce <= 0.1 && Math.hypot(d.x - m.x, d.y - m.y) < 42 * d.scale) {
          tapMushroom(state, m.id);
          ev.mushroomChain.push({ id: m.id, x: m.x, y: m.y, color: m.color });
        }
      }
      for (const g of state.geysers) {
        if (g.eruptTimer <= 0.1 && Math.hypot(d.x - g.x, d.y - g.y) < 46) {
          if (tapGeyser(state, g.id)) ev.geyserErupts.push({ x: g.x, y: g.y });
        }
      }
      for (const hl of state.hollowLogs) {
        if (hl.bounce <= 0.08 && Math.hypot(d.x - hl.x, d.y - hl.y) < 48) {
          hl.bounce = 0.9;
          hl.peekTimer = 2.0;
          ev.logDrums.push({ x: hl.x, y: hl.y, pitch: hl.pitch });
        }
      }
      for (const cc of state.crystalClusters) {
        if (cc.glow <= 0.1 && Math.hypot(d.x - cc.x, d.y - cc.y) < 52) {
          cc.glow = 1.0;
          cc.shake = 0.85;
          ev.crystalChimes.push({ x: cc.x, y: cc.y, noteIndex: cc.noteIndex });
        }
      }
      for (const nest of state.nests) {
        if (!d.isBaby && Math.hypot(d.x - nest.x, d.y - nest.y) < 92) {
          for (const egg of nest.eggs) {
            if (!egg.hatched && egg.wobble < 0.15 && Math.random() < dt * 0.45) {
              egg.wobble = 0.65;
            }
          }
        }
      }

      // Spinosaurus catches jumping fish while swimming!
      if (d.species === 'spino') {
        for (const f of state.fishes) {
          const fx = f.centerX + Math.cos(f.angle) * f.radius;
          const fy = f.centerY + Math.sin(f.angle) * f.radius * 0.72;
          if (f.jumpHeight > 0.2 && Math.hypot(d.x - fx, d.y - fy) < 68) {
            f.jumpHeight = 0;
            d.state = 'eating';
            d.stateTimer = 0.75;
            d.bounce = 0.8;
            ev.eaten.push({ dinoId: d.id, species: d.species, x: fx, y: fy });
            break;
          }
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
