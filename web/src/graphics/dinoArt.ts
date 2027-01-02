import {
  BeachCrab,
  BoulderEntity,
  ButterflyCritter,
  CAVE_PAIR,
  CRYSTAL_POOL_CENTER,
  CampfireProp,
  CentipedeCritter,
  CloudEntity,
  CoralReef,
  CrystalCluster,
  DinoEntity,
  DinoIslandState,
  DragonflyCritter,
  DriftwoodProp,
  EggNest,
  FishCritter,
  FossilRock,
  GeyserProp,
  GiantBloom,
  HollowLogProp,
  JellyfishCritter,
  MantaRay,
  MushroomProp,
  PearlClam,
  SWAMP_CENTER,
  SeaCreatureState,
  SeaTurtle,
  StarfishProp,
  StoneTotem,
  TAR_PIT_CENTER,
  TarPitState,
  ToadCritter,
  TreeProp,
  VOLCANO_CENTER,
  VolcanoState,
  WATERFALL_SOURCE,
  WORLD_H,
  WORLD_W,
  WeatherZone,
  WhirlpoolProp,
  getBridge2Point,
  getBridge3Point,
  getTerrainAt,
  sampleIslandElevation,
} from '../toys/dinoIslandLogic';
import { INK } from './uiKit';
import { POK_PALETTE, RoomMood, drawContactShadow } from './pokArt';

type Rgb = [number, number, number];

const TERRAIN_PALETTES: Record<
  RoomMood,
  {
    oceanDeep: Rgb;
    ocean: Rgb;
    shallow: Rgb;
    wetSand: Rgb;
    sand: Rgb;
    grass: Rgb;
    grassHigh: Rgb;
    volcano: Rgb;
    tar: Rgb;
    rock: Rgb;
    swamp: Rgb;
    crystal: Rgb;
  }
> = {
  morning: {
    oceanDeep: [54, 114, 146],
    ocean: [78, 144, 174],
    shallow: [122, 194, 202],
    wetSand: [212, 184, 134],
    sand: [236, 212, 158],
    grass: [130, 175, 124],
    grassHigh: [152, 190, 134],
    volcano: [168, 118, 92],
    tar: [50, 46, 50],
    rock: [188, 173, 148],
    swamp: [92, 150, 136],
    crystal: [124, 212, 214],
  },
  sunset: {
    oceanDeep: [54, 78, 112],
    ocean: [82, 110, 144],
    shallow: [134, 160, 172],
    wetSand: [204, 158, 112],
    sand: [230, 184, 130],
    grass: [138, 152, 102],
    grassHigh: [162, 164, 108],
    volcano: [166, 102, 78],
    tar: [46, 40, 46],
    rock: [178, 148, 124],
    swamp: [94, 128, 114],
    crystal: [142, 184, 192],
  },
  night: {
    oceanDeep: [24, 40, 64],
    ocean: [36, 58, 86],
    shallow: [54, 90, 112],
    wetSand: [112, 100, 82],
    sand: [142, 126, 100],
    grass: [62, 96, 82],
    grassHigh: [74, 110, 92],
    volcano: [94, 68, 62],
    tar: [24, 23, 28],
    rock: [104, 98, 94],
    swamp: [48, 80, 78],
    crystal: [62, 128, 146],
  },
};

function hashNoise(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Painterly gouache/watercolor terrain baker with smoothstep biome transitions,
 * shoreline drop shadow, winding stream, stepping stones, reeds & lily pads.
 */
export function bakeIslandTerrainCanvas(timeOfDay: RoomMood): HTMLCanvasElement {
  const scale = 0.5;
  const cw = Math.round(WORLD_W * scale);
  const ch = Math.round(WORLD_H * scale);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const pal = TERRAIN_PALETTES[timeOfDay];
  const img = ctx.createImageData(cw, ch);
  const data = img.data;

  for (let py = 0; py < ch; py++) {
    const wy = py / scale;
    for (let px = 0; px < cw; px++) {
      const wx = px / scale;
      const elev = sampleIslandElevation(wx, wy);

      // Smooth blended ocean -> shallow -> wet sand -> sand -> grass -> highland grass
      let col: Rgb;
      if (elev < -0.26) {
        col = mixRgb(pal.oceanDeep, pal.ocean, smoothstep(-0.62, -0.26, elev));
      } else if (elev < -0.1) {
        col = mixRgb(pal.ocean, pal.shallow, smoothstep(-0.26, -0.1, elev));
      } else if (elev < 0.0) {
        col = mixRgb(pal.shallow, pal.wetSand, smoothstep(-0.1, 0.0, elev));
      } else if (elev < 0.05) {
        col = mixRgb(pal.wetSand, pal.sand, smoothstep(0.0, 0.05, elev));
      } else if (elev < 0.19) {
        col = mixRgb(pal.sand, pal.grass, smoothstep(0.11, 0.19, elev));
      } else {
        col = mixRgb(pal.grass, pal.grassHigh, smoothstep(0.28, 0.55, elev));
      }

      // Soft shoreline foam contour line directly hugging actual coastline
      const foamBand = Math.abs(elev + 0.02);
      if (foamBand < 0.013) {
        const f = (1 - foamBand / 0.013) * (timeOfDay === 'night' ? 0.25 : 0.45);
        col = mixRgb(col, [255, 253, 246], f);
      }

      // Subtle 2.5D coast drop-shadow shelf just outside island edge
      if (elev < 0.0 && elev > -0.09) {
        const sh = (1 - Math.abs(elev + 0.03) / 0.06) * 0.14;
        if (sh > 0) col = [col[0] * (1 - sh), col[1] * (1 - sh), col[2] * (1 - sh)];
      }

      // Blend biome overlays smoothly (crystal pool, swamp, tar pit, volcano cone, rocky ridges)
      const cdx = (wx - CRYSTAL_POOL_CENTER.x) / CRYSTAL_POOL_CENTER.rx;
      const cdy = (wy - CRYSTAL_POOL_CENTER.y) / CRYSTAL_POOL_CENTER.ry;
      const crD = Math.sqrt(cdx * cdx + cdy * cdy) - Math.sin(wy * 0.032 + wx * 0.018) * 0.05;
      if (crD < 1.18) {
        const cRim = 1 - smoothstep(0.84, 1.16, crD);
        const rimCol: Rgb = timeOfDay === 'night' ? [116, 146, 158] : [222, 234, 232];
        col = mixRgb(col, crD > 0.9 ? rimCol : pal.crystal, cRim);
      }

      const sdx = (wx - SWAMP_CENTER.x) / SWAMP_CENTER.rx;
      const sdy = (wy - SWAMP_CENTER.y) / SWAMP_CENTER.ry;
      const swD = Math.sqrt(sdx * sdx + sdy * sdy) - Math.sin(wx * 0.03) * 0.05;
      if (swD < 1.15) {
        col = mixRgb(col, pal.swamp, 1 - smoothstep(0.84, 1.12, swD));
      }

      const tdx = (wx - TAR_PIT_CENTER.x) / TAR_PIT_CENTER.rx;
      const tdy = (wy - TAR_PIT_CENTER.y) / TAR_PIT_CENTER.ry;
      const tarD = Math.sqrt(tdx * tdx + tdy * tdy) - Math.cos(wy * 0.028 + wx * 0.015) * 0.06;
      if (tarD < 1.14) {
        const tRim = 1 - smoothstep(0.88, 1.12, tarD);
        col = mixRgb(col, tarD > 0.92 ? [102, 92, 82] : pal.tar, tRim);
      }

      const vD = Math.hypot(wx - VOLCANO_CENTER.x, wy - VOLCANO_CENTER.y);
      if (vD < VOLCANO_CENTER.slopeR * 1.05) {
        const shade = Math.max(-20, Math.min(20, (vD - 115) * 0.19));
        const vCol: Rgb = [pal.volcano[0] + shade, pal.volcano[1] + shade * 0.7, pal.volcano[2] + shade * 0.5];
        col = mixRgb(col, vCol, 1 - smoothstep(VOLCANO_CENTER.slopeR * 0.74, VOLCANO_CENTER.slopeR * 1.02, vD));
      }

      const rD1 = Math.hypot((wx - 1370) / 150, (wy - 620) / 124);
      const rD2 = Math.hypot((wx - 1260) / 118, (wy - 1180) / 96);
      const rMin = Math.min(rD1, rD2);
      if (rMin < 1.15) {
        col = mixRgb(col, pal.rock, 1 - smoothstep(0.76, 1.12, rMin));
      }

      // Soft watercolor pigment grain
      const grain = (hashNoise(px * 0.72, py * 0.72) - 0.5) * 9;
      const brush = Math.sin(wx * 0.014 + wy * 0.009) * 4.5 + Math.cos(wy * 0.017 - wx * 0.006) * 3.5;
      const i = (py * cw + px) * 4;
      data[i] = Math.max(0, Math.min(255, Math.round(col[0] + grain + brush)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(col[1] + grain + brush)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(col[2] + grain + brush)));
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.scale(scale, scale);

  // Natural sandy-bank winding stream connecting East Swamp out toward the south bay
  const traceStream = () => {
    ctx.beginPath();
    ctx.moveTo(SWAMP_CENTER.x - 42, SWAMP_CENTER.y + 84);
    ctx.bezierCurveTo(2050, 1085, 2005, 1185, 1985, 1295);
    ctx.bezierCurveTo(1972, 1368, 1938, 1412, 1900, 1472);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = timeOfDay === 'night' ? '#8C7E66' : '#E0C795';
  ctx.lineWidth = 66;
  traceStream();
  ctx.stroke();
  ctx.strokeStyle = timeOfDay === 'night' ? '#497A92' : '#7EC8D8';
  ctx.lineWidth = 42;
  traceStream();
  ctx.stroke();
  ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(180,225,240,0.22)' : 'rgba(255,253,247,0.42)';
  ctx.lineWidth = 4.5;
  ctx.setLineDash([16, 28]);
  traceStream();
  ctx.stroke();
  ctx.setLineDash([]);

  // Soft watercolor elevation contour rings on West valley & South Island
  ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(255,253,247,0.06)' : 'rgba(81,126,104,0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(1040, 930, 310, 220, -0.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(1060, 945, 440, 320, 0.05, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(CRYSTAL_POOL_CENTER.x, CRYSTAL_POOL_CENTER.y, 285, 195, 0.04, 0, Math.PI * 2);
  ctx.stroke();

  const drawSteppingStone = (sx: number, sy: number, i: number) => {
    drawContactShadow(ctx, sx, sy + 5, 22, 12, 0.16);
    ctx.fillStyle = timeOfDay === 'night' ? '#8E8478' : '#ECE0CA';
    ctx.strokeStyle = 'rgba(60,49,43,0.34)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 23, 14, (i % 3) * 0.22 - 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,253,247,0.42)';
    ctx.beginPath();
    ctx.ellipse(sx - 5, sy - 4, 8, 4, -0.2, 0, Math.PI * 2);
    ctx.fill();
  };

  // Stepping stones along Bridge 1 (West <-> East)
  for (let i = 0; i < 10; i++) {
    const sx = 1495 + i * 44;
    const sy = 995 + Math.sin(sx * 0.009) * 18 + (i % 2 === 0 ? -11 : 11);
    drawSteppingStone(sx, sy, i);
  }
  // Stepping stones along Bridge 2 (West <-> South)
  for (let i = 0; i < 8; i++) {
    const pt = getBridge2Point((i + 0.5) / 8);
    drawSteppingStone(pt.x + (i % 2 === 0 ? -10 : 10), pt.y, i + 1);
  }
  // Stepping stones along Bridge 3 (East <-> South)
  for (let i = 0; i < 11; i++) {
    const pt = getBridge3Point((i + 0.5) / 11);
    drawSteppingStone(pt.x + (i % 2 === 0 ? -11 : 11), pt.y, i + 2);
  }

  // Soft grass meadow tufts + tiny wild daisies across all 3 islands
  ctx.lineCap = 'round';
  for (let i = 0; i < 165; i++) {
    const gx = 390 + hashNoise(i, 1.3) * 2210;
    const gy = 450 + hashNoise(i, 7.9) * 1810;
    if (getTerrainAt(gx, gy) !== 'grass') continue;
    ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(34,54,46,0.45)' : 'rgba(72,118,92,0.32)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx - 6, gy - 13, gx - 10, gy - 17);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 5, gy - 12, gx + 9, gy - 15);
    ctx.stroke();
    if (i % 5 === 0) {
      ctx.fillStyle = i % 10 === 0 ? '#FFF6CC' : '#F6C9C9';
      ctx.beginPath();
      ctx.arc(gx + 10, gy - 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Smooth river pebbles around swamp, beach & crystal pool
  const pebbles: Array<[number, number, number]> = [
    [1980, 770, 9],
    [2002, 785, 6],
    [2265, 760, 10],
    [2285, 775, 7],
    [1490, 930, 8],
    [1880, 1065, 10],
    [820, 1405, 9],
    [845, 1418, 6],
    [1460, 1890, 8],
    [1655, 2030, 9],
    [1682, 2016, 6],
  ];
  for (const [px, py, pr] of pebbles) {
    ctx.fillStyle = timeOfDay === 'night' ? '#706B66' : '#CFC2B0';
    ctx.strokeStyle = 'rgba(60,49,43,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.25, pr * 0.9, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Cute lily pads in East Swamp + glowing crystal lotus pads in South Island Crystal Pool
  const lilyCoords: Array<[number, number, number, boolean]> = [
    [2065, 815, 22, true],
    [2225, 835, 20, false],
    [2135, 925, 25, true],
    [2095, 895, 19, false],
    [2190, 795, 17, false],
    [1515, 1945, 19, true],
    [1610, 1995, 21, true],
    [1560, 1915, 16, false],
  ];
  for (const [lx, ly, lr, hasLotus] of lilyCoords) {
    ctx.fillStyle = timeOfDay === 'night' ? '#3E6B55' : '#66A37D';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.arc(lx, ly, lr, 0.25, Math.PI * 2 - 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (hasLotus) {
      ctx.fillStyle = '#F2A2B2';
      ctx.beginPath();
      ctx.arc(lx - 4, ly - 3, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE38A';
      ctx.beginPath();
      ctx.arc(lx - 4, ly - 3, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  return canvas;
}

export function drawWaterfallAndSwampWaves(
  ctx: CanvasRenderingContext2D,
  time: number,
  timeOfDay: RoomMood
): void {
  const sx = WATERFALL_SOURCE.x;
  const sy = WATERFALL_SOURCE.y;

  drawContactShadow(ctx, sx, sy + 18, 68, 22, 0.24);
  ctx.save();
  // Organic layered cliff shelf above waterfall
  ctx.fillStyle = timeOfDay === 'night' ? '#655D54' : '#B29D83';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(sx, sy - 8, 66, 35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = timeOfDay === 'night' ? '#3C6A54' : '#73A67B';
  ctx.beginPath();
  ctx.ellipse(sx - 28, sy - 16, 22, 11, -0.2, 0, Math.PI * 2);
  ctx.ellipse(sx + 30, sy - 14, 20, 10, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Animated cascading water ribbon into East Swamp
  const flowGrad = ctx.createLinearGradient(sx, sy - 8, sx - 4, sy + 82);
  flowGrad.addColorStop(0, timeOfDay === 'night' ? '#7BBCD4' : '#C9EFF6');
  flowGrad.addColorStop(1, timeOfDay === 'night' ? '#498AA4' : '#73C2D4');
  ctx.fillStyle = flowGrad;
  ctx.beginPath();
  ctx.moveTo(sx - 30, sy - 4);
  ctx.lineTo(sx + 30, sy - 4);
  ctx.lineTo(sx + 42, sy + 80);
  ctx.lineTo(sx - 42, sy + 80);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,253,247,0.76)';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const ox = i * 11;
    const drop = (time * 92 + i * 21 + 100) % 72;
    ctx.beginPath();
    ctx.moveTo(sx + ox, sy + drop);
    ctx.lineTo(sx + ox, sy + Math.min(76, drop + 18));
    ctx.stroke();
  }

  // Billowing white foam splash ellipse
  const foamPulse = 1 + Math.sin(time * 5.2) * 0.1;
  ctx.fillStyle = 'rgba(255,253,247,0.72)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 80, 48 * foamPulse, 15 * foamPulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ambient shimmering ocean wave glints
  ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(200,224,240,0.18)' : 'rgba(255,253,247,0.34)';
  ctx.lineWidth = 3.2;
  const waveSpots: Array<[number, number]> = [
    [290, 420],
    [1680, 420],
    [1720, 1420],
    [2480, 1480],
    [340, 1520],
    [2540, 560],
    [190, 960],
    [1360, 1560],
    [2420, 390],
  ];
  for (const [wx, wy] of waveSpots) {
    const drift = Math.sin(time * 1.15 + wx * 0.01) * 18;
    ctx.beginPath();
    ctx.moveTo(wx + drift - 28, wy);
    ctx.quadraticCurveTo(wx + drift, wy - 8, wx + drift + 28, wy);
    ctx.stroke();
  }

  const sr = 28 + Math.sin(time * 2) * 6;
  ctx.strokeStyle = 'rgba(255,253,247,0.32)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(SWAMP_CENTER.x, SWAMP_CENTER.y, sr * 1.8, sr * 1.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawVolcanoOverlay(
  ctx: CanvasRenderingContext2D,
  volcano: VolcanoState,
  time: number
): void {
  const shakeX = volcano.shake > 0 ? Math.sin(time * 42) * volcano.shake * 7 : 0;
  const shakeY = volcano.shake > 0 ? Math.cos(time * 36) * volcano.shake * 5 : 0;
  const vx = volcano.x + shakeX;
  const vy = volcano.y + shakeY;

  ctx.save();
  // Organic scalloped volcanic ridges instead of rigid circles
  const drawRidge = (rad: number, lobes: number, wob: number, col: string) => {
    ctx.fillStyle = col;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const a = (Math.PI * 2 * i) / steps;
      const r = rad * (1 + Math.sin(a * lobes + 0.6) * wob + Math.cos(a * (lobes + 2)) * (wob * 0.45));
      const px = vx + Math.cos(a) * r;
      const py = vy + Math.sin(a) * r * 0.87;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  drawRidge(192, 7, 0.06, '#8F624C');
  drawRidge(150, 6, 0.07, '#A77259');
  drawRidge(112, 8, 0.05, '#7E5442');

  // Subtle basalt rock highlights on sunny side
  ctx.fillStyle = 'rgba(255,224,194,0.16)';
  ctx.beginPath();
  ctx.ellipse(vx - 62, vy - 56, 48, 24, -0.55, 0, Math.PI * 2);
  ctx.fill();

  // Crater glow halo tinted dynamically by active eruption style!
  const pulse = 0.88 + Math.sin(time * (volcano.eruptTimer > 0 ? 11 : 3)) * 0.12;
  const activeStyle = volcano.eruptTimer > 0 ? volcano.eruptionStyle : 'lava_fountain';
  const styleTint: Record<string, [string, string, string]> = {
    lava_fountain: ['rgba(255,152,62,0.52)', '#FFF1A8', '#F5933A'],
    bubble_party: ['rgba(165,232,255,0.56)', '#FFF8FF', '#8EDDF5'],
    confetti_fireworks: ['rgba(232,122,136,0.54)', '#FFF2B2', '#E87A88'],
    fruit_rain: ['rgba(242,157,91,0.52)', '#FFE699', '#EC8F6A'],
    music_notes: ['rgba(155,137,192,0.56)', '#FFF1A8', '#9B89C0'],
    snow_crystals: ['rgba(182,240,250,0.58)', '#FFFFFF', '#7ECBE8'],
  };
  const [haloCol, coreHi, coreMid] = styleTint[activeStyle] ?? styleTint.lava_fountain;

  const haloG = ctx.createRadialGradient(vx, vy, volcano.craterR * 0.6, vx, vy, volcano.craterR * 2.05);
  haloG.addColorStop(0, volcano.eruptTimer > 0 ? haloCol : 'rgba(255,140,62,0.22)');
  haloG.addColorStop(1, 'rgba(255,140,62,0)');
  ctx.fillStyle = haloG;
  ctx.beginPath();
  ctx.arc(vx, vy, volcano.craterR * 2.05, 0, Math.PI * 2);
  ctx.fill();

  // Expanding shockwave ring on every eruption tap
  if (volcano.ringPulse > 0.05) {
    const p = 1 - volcano.ringPulse;
    ctx.strokeStyle = coreHi;
    ctx.globalAlpha = volcano.ringPulse * 0.78;
    ctx.lineWidth = 6 * volcano.ringPulse + 1.5;
    ctx.beginPath();
    ctx.ellipse(vx, vy, volcano.craterR * (0.9 + p * 2.4), volcano.craterR * 0.84 * (0.9 + p * 2.4), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const lavaG = ctx.createRadialGradient(vx - 8, vy - 8, 6, vx, vy, volcano.craterR);
  lavaG.addColorStop(0, coreHi);
  lavaG.addColorStop(0.5, coreMid);
  lavaG.addColorStop(1, activeStyle === 'snow_crystals' ? '#589EC4' : activeStyle === 'bubble_party' ? '#8E7AC4' : '#AE3B27');
  ctx.fillStyle = lavaG;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(vx, vy, volcano.craterR * pulse, volcano.craterR * 0.84 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fissures dripping down slope tinted to match active eruption style
  ctx.strokeStyle = volcano.eruptTimer > 0 ? coreMid : '#F28E3A';
  ctx.lineWidth = volcano.eruptTimer > 0 ? 11 : 7;
  ctx.lineCap = 'round';
  for (const ang of [0.85, 2.25, -1.15]) {
    const len = 76 + Math.sin(time * 3 + ang) * 10 + (volcano.eruptTimer > 0 ? 48 : volcano.heat * 18);
    ctx.beginPath();
    ctx.moveTo(vx + Math.cos(ang) * 44, vy + Math.sin(ang) * 38);
    ctx.quadraticCurveTo(
      vx + Math.cos(ang + 0.16) * (len * 0.62),
      vy + Math.sin(ang + 0.16) * (len * 0.54),
      vx + Math.cos(ang) * len,
      vy + Math.sin(ang) * len * 0.86
    );
    ctx.stroke();
  }

  // Rising warm volcanic puffs
  for (let i = 0; i < 3; i++) {
    const t = ((time * 0.42 + i * 0.33) % 1);
    const sx = vx + Math.sin(time * 1.4 + i * 2) * 18 + t * 24;
    const sy = vy - 18 - t * 68;
    ctx.fillStyle = `rgba(240, 232, 224, ${((1 - t) * (volcano.eruptTimer > 0 ? 0.58 : 0.28)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 12 + t * 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arcing lava rocks
  for (const lr of volcano.lavaRocks) {
    drawContactShadow(ctx, lr.x, lr.y, lr.r * 0.9, lr.r * 0.52, 0.25);
    const ry = lr.y - lr.z;
    const hotCol = lr.cool > 0.7 ? '#70655E' : lr.cool > 0.35 ? '#C45338' : '#F69C3E';
    ctx.fillStyle = hotCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(lr.x, ry, lr.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (lr.cool < 0.65) {
      ctx.fillStyle = '#FFE89A';
      ctx.beginPath();
      ctx.arc(lr.x - lr.r * 0.25, ry - lr.r * 0.25, lr.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Playful 6-style eruption burst particles (bubbles, confetti, stars, fruits, notes, snow crystals)
  for (const p of volcano.burstParticles) {
    const fade = Math.max(0, Math.min(1, (p.maxLife - p.life) / Math.min(0.65, p.maxLife * 0.35)));
    const py = p.y - p.z;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, py);
    ctx.rotate(p.angle);
    if (p.kind === 'bubble') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = fade * 0.62;
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,253,247,0.88)';
      ctx.beginPath();
      ctx.arc(-p.r * 0.32, -p.r * 0.32, p.r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1, 3);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'star') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10 - Math.PI * 0.5;
        const rad = i % 2 === 0 ? p.r * 1.2 : p.r * 0.52;
        const sx = Math.cos(a) * rad;
        const sy = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'fruit') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,253,247,0.65)';
      ctx.beginPath();
      ctx.arc(-p.r * 0.28, -p.r * 0.28, p.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'note') {
      ctx.font = `800 ${Math.round(p.r * 1.7)}px 'Baloo 2', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillStyle = p.color;
      ctx.strokeText(p.glyph ?? '♪', 0, 0);
      ctx.fillText(p.glyph ?? '♪', 0, 0);
    } else {
      // 'snow' crystal star
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((Math.PI * i) / 3);
        ctx.beginPath();
        ctx.moveTo(-p.r, 0);
        ctx.lineTo(p.r, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawTarPitOverlay(ctx: CanvasRenderingContext2D, tarPit: TarPitState): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(205,195,215,0.22)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(TAR_PIT_CENTER.x - 20, TAR_PIT_CENTER.y - 16, TAR_PIT_CENTER.rx * 0.68, TAR_PIT_CENTER.ry * 0.58, -0.1, 0, Math.PI * 2);
  ctx.stroke();

  for (const b of tarPit.bubbles) {
    const t = b.phase % 1;
    const r = Math.sin(t * Math.PI) * b.maxR;
    if (r < 2) continue;
    ctx.fillStyle = '#4B4449';
    ctx.strokeStyle = '#232024';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,253,247,0.42)';
    ctx.beginPath();
    ctx.arc(b.x - r * 0.3, b.y - r * 0.3, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const bone of tarPit.bones) {
    const sc = bone.scale * (1 + Math.sin(bone.bounce * Math.PI) * 0.22);
    ctx.save();
    ctx.translate(bone.x, bone.y - bone.bounce * 8);
    ctx.rotate(bone.angle);
    ctx.scale(sc, sc);
    ctx.fillStyle = '#F7EFE0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-22, -6, 44, 12, 5);
    ctx.fill();
    ctx.stroke();
    for (const [bx, by] of [[-22, -5], [-22, 5], [22, -5], [22, 5]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawCaveMouth(
  ctx: CanvasRenderingContext2D,
  caveIdx: 0 | 1,
  hasDinoInside: boolean,
  time: number
): void {
  const c = CAVE_PAIR[caveIdx];
  ctx.save();
  ctx.translate(c.x, c.y);

  drawContactShadow(ctx, 0, 26, 66, 25, 0.26);
  ctx.fillStyle = '#9D8C78';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, c.r, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(c.r * 0.94, 26);
  ctx.lineTo(-c.r * 0.94, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Moss draping over arch
  ctx.fillStyle = '#6A9D74';
  ctx.beginPath();
  ctx.ellipse(-26, -34, 18, 9, -0.35, 0, Math.PI * 2);
  ctx.ellipse(24, -36, 16, 8, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Glowing crystal gem beside cave entrance
  const gemGlow = 0.7 + Math.sin(time * 3 + caveIdx * 2) * 0.3;
  ctx.fillStyle = `rgba(130, 212, 232, ${(0.32 * gemGlow).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(-44, 16, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8CD8E8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-44, 2);
  ctx.lineTo(-37, 16);
  ctx.lineTo(-44, 24);
  ctx.lineTo(-51, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deep inviting cave interior
  ctx.fillStyle = '#29221E';
  ctx.beginPath();
  ctx.arc(0, 12, c.r * 0.62, Math.PI, Math.PI * 2);
  ctx.lineTo(c.r * 0.62, 26);
  ctx.lineTo(-c.r * 0.62, 26);
  ctx.closePath();
  ctx.fill();

  if (hasDinoInside) {
    const blink = Math.sin(time * 8) > -0.75;
    if (blink) {
      ctx.fillStyle = '#FFE38A';
      ctx.beginPath();
      ctx.arc(-11, 2, 4.5, 0, Math.PI * 2);
      ctx.arc(11, 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawEggNest(ctx: CanvasRenderingContext2D, nest: EggNest, time: number): void {
  ctx.save();
  ctx.translate(nest.x, nest.y);
  drawContactShadow(ctx, 0, 12, 54, 26, 0.24);

  // Woven straw nest rim
  ctx.fillStyle = '#C99E60';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 50, 31, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(130, 88, 38, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 42, 25, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#99723C';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const egg of nest.eggs) {
    if (egg.hatched) {
      ctx.fillStyle = '#F7EFE1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(egg.offsetX, egg.offsetY + 6, 9, 0.2, Math.PI - 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      continue;
    }

    const wob = Math.sin(time * 24) * egg.wobble * 0.22;
    ctx.save();
    ctx.translate(egg.offsetX, egg.offsetY);
    ctx.rotate(wob);

    const baseCol =
      egg.species === 'trex'
        ? '#F6E2C4'
        : egg.species === 'brachio'
          ? '#D8EBD5'
          : egg.species === 'tricera'
            ? '#F6DFAB'
            : egg.species === 'spino' || egg.species === 'plesio'
              ? '#D2E6F2'
              : egg.species === 'stego'
                ? '#D4EAD6'
                : egg.species === 'parasaur'
                  ? '#F8DFCC'
                  : '#EEDDED';
    ctx.fillStyle = baseCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -8, 16, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3D egg sheen highlight
    ctx.fillStyle = 'rgba(255,253,247,0.58)';
    ctx.beginPath();
    ctx.ellipse(-6, -15, 4.5, 7, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(124, 174, 149, 0.68)';
    ctx.beginPath();
    ctx.arc(-5, -10, 3.5, 0, Math.PI * 2);
    ctx.arc(7, -6, 3.2, 0, Math.PI * 2);
    ctx.arc(2, -18, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (egg.stage >= 1) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(-4, -13);
      ctx.lineTo(2, -7);
      if (egg.stage >= 2) {
        ctx.lineTo(8, -13);
        ctx.lineTo(13, -7);
        ctx.moveTo(-4, -13);
        ctx.lineTo(-1, -19);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawTreeOrBush(
  ctx: CanvasRenderingContext2D,
  tree: TreeProp,
  time: number,
  timeOfDay: RoomMood
): void {
  const sway = Math.sin(time * 8) * tree.sway * 0.14 + Math.sin(time * 1.2 + tree.id) * 0.025;
  ctx.save();
  ctx.translate(tree.x, tree.y);
  ctx.scale(tree.scale, tree.scale);

  if (tree.kind === 'palm') {
    drawContactShadow(ctx, 10, 14, 42, 20, 0.2);
    ctx.rotate(sway);
    const frondCol = timeOfDay === 'night' ? '#36604D' : '#5E9367';
    const frondHi = timeOfDay === 'night' ? '#497962' : '#82B886';
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 7 + 0.15);
      ctx.fillStyle = i % 2 === 0 ? frondCol : frondHi;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18, -22, 50, -5);
      ctx.quadraticCurveTo(18, 15, 0, 0);
      ctx.fill();
      ctx.stroke();
      // Center rib line
      ctx.strokeStyle = 'rgba(42,68,48,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(22, -4, 44, -4);
      ctx.stroke();
      ctx.restore();
    }
    // Coconuts tucked around crown!
    const nutPts: Array<[number, number]> = [
      [-9, 4],
      [9, -3],
    ];
    for (let i = 0; i < tree.fruits; i++) {
      const [nx, ny] = nutPts[i % nutPts.length];
      ctx.fillStyle = '#8A5A3A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(nx, ny, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = POK_PALETTE.walnut;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (tree.kind === 'berry') {
    drawContactShadow(ctx, 4, 15, 36, 16, 0.2);
    ctx.rotate(sway * 0.8);
    ctx.fillStyle = timeOfDay === 'night' ? '#365E4E' : '#528761';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    for (const [bx, by, br] of [[-17, 5, 22], [17, 5, 22], [0, -10, 27]]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Soft lighter sunlit crown tuft
    ctx.fillStyle = timeOfDay === 'night' ? '#457360' : '#6DA577';
    ctx.beginPath();
    ctx.arc(-6, -12, 13, 0, Math.PI * 2);
    ctx.fill();
    const berryPts: Array<[number, number]> = [
      [-13, 1],
      [13, -1],
      [0, -14],
    ];
    for (let i = 0; i < tree.fruits; i++) {
      const [fx, fy] = berryPts[i % berryPts.length];
      ctx.fillStyle = i % 2 === 0 ? POK_PALETTE.terracotta : POK_PALETTE.rose;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fy, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,253,247,0.6)';
      ctx.beginPath();
      ctx.arc(fx - 2.2, fy - 2.2, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.rotate(sway * 0.9);
    ctx.fillStyle = timeOfDay === 'night' ? '#42705A' : '#78B080';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 6);
      ctx.beginPath();
      ctx.ellipse(16, 0, 17, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#92C798';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawMushroom(ctx: CanvasRenderingContext2D, m: MushroomProp): void {
  const stretch = 1 + Math.sin(m.bounce * Math.PI) * 0.34;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(m.scale * (1 + (stretch - 1) * 0.35), m.scale * stretch);
  drawContactShadow(ctx, 0, 12, 18, 9, 0.2);

  ctx.fillStyle = '#F6ECD8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-8, -2, 16, 16, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = m.color;
  ctx.beginPath();
  ctx.arc(0, 0, 21, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(21, 9, 0, 8);
  ctx.quadraticCurveTo(-21, 9, -21, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFDF7';
  for (const [dx, dy, dr] of [[-9, -6, 3.8], [3, -12, 4.2], [11, -5, 3.2]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBoulder(ctx: CanvasRenderingContext2D, b: BoulderEntity): void {
  ctx.save();
  ctx.translate(b.x, b.y);
  drawContactShadow(ctx, 4, 8, b.r * 0.96, b.r * 0.68, 0.24);
  ctx.rotate(b.angle);

  ctx.fillStyle = b.dragging ? '#C8B9A6' : '#A99B89';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-b.r * 0.85, -b.r * 0.3);
  ctx.lineTo(-b.r * 0.3, -b.r * 0.92);
  ctx.lineTo(b.r * 0.65, -b.r * 0.72);
  ctx.lineTo(b.r * 0.95, 0);
  ctx.lineTo(b.r * 0.55, b.r * 0.85);
  ctx.lineTo(-b.r * 0.5, b.r * 0.86);
  ctx.lineTo(-b.r * 0.94, b.r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,253,247,0.28)';
  ctx.beginPath();
  ctx.ellipse(-b.r * 0.24, -b.r * 0.34, b.r * 0.38, b.r * 0.22, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawFossilRock(ctx: CanvasRenderingContext2D, fr: FossilRock): void {
  const sx = Math.sin(fr.glowPhase * 9) * fr.shake * 5;
  ctx.save();
  ctx.translate(fr.x + sx, fr.y);
  drawContactShadow(ctx, 0, 12, 34, 15, 0.24);

  if (!fr.discovered) {
    ctx.fillStyle = '#B7AA98';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 24, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = fr.hits > 0 ? '#3C312B' : 'rgba(60,49,43,0.45)';
    ctx.lineWidth = fr.hits > 0 ? 3 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 1.45);
    if (fr.hits > 0) {
      ctx.moveTo(-20, -10);
      ctx.lineTo(0, 2);
      ctx.lineTo(18, 12);
    }
    ctx.stroke();
  } else {
    const pulse = 0.72 + Math.sin(fr.glowPhase) * 0.28;
    ctx.fillStyle = `rgba(242, 193, 78, ${(0.38 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fr.kind === 'amber' ? '#E99B35' : fr.kind === 'ammonite' ? '#E6D6BC' : '#96BA9B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = fr.kind === 'amber' ? '#FFF3C4' : '#6A5848';
    ctx.lineWidth = 2.5;
    if (fr.kind === 'ammonite') {
      ctx.beginPath();
      for (let t = 0; t < 16; t++) {
        const a = t * 0.65;
        const r = t * 0.85;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (fr.kind === 'fern') {
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(0, -12);
      for (let y = -8; y <= 8; y += 5) {
        ctx.moveTo(0, y);
        ctx.lineTo(-8, y - 3);
        ctx.moveTo(0, y);
        ctx.lineTo(8, y - 3);
      }
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-4, -4, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawGeyser(ctx: CanvasRenderingContext2D, g: GeyserProp, time: number): void {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.scale(g.scale, g.scale);
  drawContactShadow(ctx, 0, 8, 30, 15, 0.2);

  // Stone thermal rim
  ctx.fillStyle = '#A89B8B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm turquoise mineral spring pool
  const pulse = 0.85 + Math.sin(time * (g.eruptTimer > 0 ? 12 : 3.2) + g.id) * 0.15;
  ctx.fillStyle = g.eruptTimer > 0 ? '#D4F5FF' : '#7BCED8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 16 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (g.eruptTimer > 0) {
    const h = 42 + Math.sin(time * 22) * 14 + Math.min(1, g.eruptTimer) * 40;
    const plumeG = ctx.createLinearGradient(0, 0, 0, -h);
    plumeG.addColorStop(0, 'rgba(182, 240, 250, 0.92)');
    plumeG.addColorStop(1, 'rgba(255, 253, 247, 0.25)');
    ctx.fillStyle = plumeG;
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.quadraticCurveTo(-24, -h * 0.65, -28, -h);
    ctx.quadraticCurveTo(0, -h - 18, 28, -h);
    ctx.quadraticCurveTo(24, -h * 0.65, 12, -2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawGiantBloom(ctx: CanvasRenderingContext2D, bl: GiantBloom, time: number): void {
  const spread = 0.72 + bl.open * 0.5;
  ctx.save();
  ctx.translate(bl.x, bl.y);
  ctx.scale(bl.scale, bl.scale);
  drawContactShadow(ctx, 0, 10, 24, 11, 0.18);

  // Leaf base
  ctx.fillStyle = '#5F936D';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-16, 8, 15, 7, -0.4, 0, Math.PI * 2);
  ctx.ellipse(16, 8, 15, 7, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blooming giant petals
  ctx.rotate(Math.sin(time * 1.4 + bl.id) * 0.05);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((Math.PI * 2 * i) / 6);
    ctx.fillStyle = bl.color;
    ctx.beginPath();
    ctx.ellipse(13 * spread, 0, 12 * spread, 7.5 * spread, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#FFE38A';
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawButterflies(ctx: CanvasRenderingContext2D, butterflies: ButterflyCritter[]): void {
  for (const bf of butterflies) {
    const flap = Math.abs(Math.sin(bf.phase));
    ctx.save();
    ctx.translate(bf.x, bf.y);
    ctx.rotate(Math.sin(bf.phase * 0.2) * 0.4);
    ctx.fillStyle = bf.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-6 * flap - 2, -2, 7 * flap + 2, 5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(6 * flap + 2, -2, 7 * flap + 2, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawHollowLog(ctx: CanvasRenderingContext2D, hl: HollowLogProp, time: number): void {
  const sc = 1 + Math.sin(hl.bounce * Math.PI) * 0.16;
  ctx.save();
  ctx.translate(hl.x, hl.y);
  ctx.rotate(hl.angle);
  ctx.scale(sc, sc);
  drawContactShadow(ctx, 2, 14, 42, 14, 0.24);

  // Cute peek-a-boo critter popping out of hollow log!
  if (hl.peekTimer > 0) {
    const pop = Math.min(1, hl.peekTimer > 0.4 ? 1 : hl.peekTimer / 0.4);
    const px = 36 + pop * 16 + Math.sin(time * 8) * 2;
    ctx.fillStyle = '#7FB069';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(px, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(px + 4, -4, 2.2, 0, Math.PI * 2);
    ctx.arc(px + 4, 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#8A5C3B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-38, -16, 76, 32, 12);
  ctx.fill();
  ctx.stroke();

  // Bark grain lines
  ctx.strokeStyle = 'rgba(60,36,20,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-24, -6);
  ctx.lineTo(14, -6);
  ctx.moveTo(-18, 6);
  ctx.lineTo(22, 6);
  ctx.stroke();

  // Dark hollow opening on right end
  ctx.fillStyle = '#2B201A';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(36, 0, 8, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawStoneTotem(ctx: CanvasRenderingContext2D, st: StoneTotem, time: number): void {
  const sx = Math.sin(time * 32) * st.shake * 5;
  ctx.save();
  ctx.translate(st.x + sx, st.y);
  drawContactShadow(ctx, 2, 18, 30, 13, 0.26);

  if (st.glow > 0.05) {
    ctx.fillStyle = `rgba(130, 212, 232, ${(0.42 * st.glow).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -14, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stacked standing rune stones
  ctx.fillStyle = '#9D9388';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-22, -26, 44, 44, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#B5AA9D';
  ctx.beginPath();
  ctx.roundRect(-15, -48, 30, 26, 9);
  ctx.fill();
  ctx.stroke();

  // Glowing carved spiral rune
  ctx.strokeStyle = st.glow > 0.1 ? '#B8F6FF' : 'rgba(60,49,43,0.45)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, -6, 9, 0, Math.PI * 1.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -35, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawCrystalCluster(
  ctx: CanvasRenderingContext2D,
  cc: CrystalCluster,
  time: number,
  timeOfDay: RoomMood
): void {
  const sx = Math.sin(time * 28) * cc.shake * 4.5;
  ctx.save();
  ctx.translate(cc.x + sx, cc.y);
  ctx.scale(cc.scale, cc.scale);
  drawContactShadow(ctx, 2, 12, 28, 12, 0.22);

  const glowBase = timeOfDay === 'night' ? 0.42 : timeOfDay === 'sunset' ? 0.26 : 0.14;
  const glowAmt = Math.min(0.8, glowBase + cc.glow * 0.48 + Math.sin(time * 2.8 + cc.id) * 0.06);
  ctx.fillStyle = cc.color;
  ctx.globalAlpha = glowAmt;
  ctx.beginPath();
  ctx.arc(0, -8, 38 + cc.glow * 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // 3 clustered hexagonal crystal prisms
  const prisms: Array<[number, number, number, number, number]> = [
    [-12, 4, 16, 30, -0.35],
    [13, 6, 15, 27, 0.34],
    [0, 6, 19, 40, -0.04],
  ];
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  for (const [px, py, pw, ph, rot] of prisms) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = cc.color;
    ctx.beginPath();
    ctx.moveTo(-pw * 0.5, 0);
    ctx.lineTo(-pw * 0.38, -ph * 0.72);
    ctx.lineTo(0, -ph);
    ctx.lineTo(pw * 0.38, -ph * 0.72);
    ctx.lineTo(pw * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright glossy crystal facet
    ctx.fillStyle = 'rgba(255,253,247,0.52)';
    ctx.beginPath();
    ctx.moveTo(-pw * 0.26, -ph * 0.16);
    ctx.lineTo(-pw * 0.22, -ph * 0.68);
    ctx.lineTo(0, -ph * 0.88);
    ctx.lineTo(0, -ph * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawMantaRay(ctx: CanvasRenderingContext2D, mr: MantaRay, time: number): void {
  const wingFlap = Math.sin(time * 3.4 + mr.id) * 0.12;
  const flipScale = mr.flipTimer > 0 ? Math.cos(mr.flipTimer * Math.PI * 3.2) : 1;
  ctx.save();
  ctx.translate(mr.x, mr.y);
  ctx.rotate(mr.angle);
  ctx.scale(mr.scale, mr.scale * Math.max(0.28, Math.abs(flipScale)));

  // Soft deep-water shadow
  ctx.fillStyle = 'rgba(18, 52, 74, 0.24)';
  ctx.beginPath();
  ctx.ellipse(-2, 10, 26, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Long graceful tail
  ctx.strokeStyle = '#3B6482';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.quadraticCurveTo(-36, Math.sin(time * 4 + mr.id) * 8, -54, Math.sin(time * 4 + mr.id) * 14);
  ctx.stroke();

  // Wide diamond wings
  ctx.fillStyle = '#4B7D9E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  const wy = 40 * (1 + wingFlap);
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.quadraticCurveTo(6, -wy * 0.55, -8, -wy);
  ctx.quadraticCurveTo(-18, -wy * 0.45, -20, 0);
  ctx.quadraticCurveTo(-18, wy * 0.45, -8, wy);
  ctx.quadraticCurveTo(6, wy * 0.55, 22, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lighter pale wing spots & curved cephalic fins
  ctx.fillStyle = 'rgba(220, 245, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-2, -16, 10, 5.5, -0.35, 0, Math.PI * 2);
  ctx.ellipse(-2, 16, 10, 5.5, 0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillStyle = '#7AA8C4';
  ctx.beginPath();
  ctx.ellipse(22, -7, 7, 3.2, 0.25, 0, Math.PI * 2);
  ctx.ellipse(22, 7, 7, 3.2, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawDragonfly(ctx: CanvasRenderingContext2D, df: DragonflyCritter, time: number): void {
  const buzz = Math.sin(df.phase) * 0.35;
  ctx.save();
  ctx.translate(df.x, df.y);
  ctx.rotate(Math.sin(time * 2.2 + df.id) * 0.45);

  // 4 shimmering translucent wings
  ctx.fillStyle = 'rgba(232, 250, 255, 0.72)';
  ctx.strokeStyle = 'rgba(60, 49, 43, 0.48)';
  ctx.lineWidth = 1.2;
  for (const [wy, ang] of [[-1, -0.28 + buzz], [1, 0.28 - buzz], [-1, -0.78 - buzz * 0.6], [1, 0.78 + buzz * 0.6]]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(2, wy * 8, 3.4, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Slender pastel body
  ctx.fillStyle = df.color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-12, -2.2, 22, 4.4, 2.2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(9, -1.6, 1.4, 0, Math.PI * 2);
  ctx.arc(9, 1.6, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCampfire(ctx: CanvasRenderingContext2D, cf: CampfireProp, time: number): void {
  ctx.save();
  ctx.translate(cf.x, cf.y);
  drawContactShadow(ctx, 0, 12, 28, 12, 0.24);

  // Stone ring
  ctx.fillStyle = '#8F857B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 21, Math.sin(a) * 14, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Crossed wood logs
  ctx.fillStyle = '#7D5132';
  for (const rot of [-0.5, 0.5]) {
    ctx.save();
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.roundRect(-18, -4.5, 36, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Animated dancing flame when lit
  if (cf.flame > 0.05) {
    const f = cf.flame;
    const flick = Math.sin(time * 16 + cf.id) * 4;
    const glowG = ctx.createRadialGradient(0, -8, 6, 0, -8, 72 * f);
    glowG.addColorStop(0, `rgba(255,168,68,${(0.42 * f).toFixed(2)})`);
    glowG.addColorStop(1, 'rgba(255,168,68,0)');
    ctx.fillStyle = glowG;
    ctx.beginPath();
    ctx.arc(0, -8, 72 * f, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F28E3A';
    ctx.beginPath();
    ctx.moveTo(-14 * f, 2);
    ctx.quadraticCurveTo(-12 * f, -22 * f, flick * 0.5, -36 * f);
    ctx.quadraticCurveTo(12 * f, -22 * f, 14 * f, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE38A';
    ctx.beginPath();
    ctx.moveTo(-7 * f, 1);
    ctx.quadraticCurveTo(0, -20 * f, 7 * f, 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawCoralReef(ctx: CanvasRenderingContext2D, cr: CoralReef, time: number): void {
  const sw = Math.sin(time * 2.5 + cr.id) * 0.05 + Math.sin(time * 12) * cr.sway * 0.14;
  ctx.save();
  ctx.translate(cr.x, cr.y);
  ctx.scale(cr.scale, cr.scale);
  ctx.rotate(sw);

  // Soft underwater shadow halo
  ctx.fillStyle = 'rgba(22, 72, 92, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 42, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  const branches: Array<[number, number, number, number, string]> = [
    [-20, 4, 15, 0.4, cr.palette[0]],
    [18, 6, 14, -0.35, cr.palette[1]],
    [0, -10, 17, 0.1, cr.palette[2]],
  ];
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  for (const [bx, by, r, rot, col] of branches) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.arc(-r * 0.7, -r * 0.5, r * 0.52, 0, Math.PI * 2);
    ctx.arc(r * 0.7, -r * 0.45, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Darting tiny reef fish burst on tap!
  if (cr.fishBurst > 0.05) {
    const p = 1 - cr.fishBurst;
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * 2 * i) / 4 + p * 2.2;
      const dist = 28 + p * 44;
      ctx.fillStyle = i % 2 === 0 ? '#FFE38A' : '#F29D5B';
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * dist, Math.sin(a) * dist, 7, 4, a + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawPearlClam(ctx: CanvasRenderingContext2D, cl: PearlClam, time: number): void {
  ctx.save();
  ctx.translate(cl.x, cl.y);
  ctx.scale(cl.scale, cl.scale);
  drawContactShadow(ctx, 0, 8, 28, 16, 0.22);

  // Bottom shell
  ctx.fillStyle = '#E8C5CF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 4, 24, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing pearl revealed when open
  if (cl.openProgress > 0.1) {
    const p = cl.openProgress;
    const glow = 0.4 + Math.sin(time * 4) * 0.15 + cl.sparkle * 0.45;
    ctx.fillStyle = `rgba(255, 250, 224, ${Math.min(0.85, glow * p).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 18 * p, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(0, 0, 9.5 * p, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Hinged top scalloped lid opening upward
  const lidY = -cl.openProgress * 18;
  ctx.fillStyle = '#D9A7B8';
  ctx.beginPath();
  ctx.ellipse(0, lidY, 24, 14 * (1 - cl.openProgress * 0.35), 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(24, lidY + 8, 0, lidY + 6);
  ctx.quadraticCurveTo(-24, lidY + 8, -24, lidY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawSeaTurtle(ctx: CanvasRenderingContext2D, tu: SeaTurtle, time: number): void {
  ctx.save();
  ctx.translate(tu.x, tu.y);
  ctx.rotate(tu.angle);
  ctx.scale(tu.scale, tu.scale);

  const stroke = Math.sin(time * 4.5 + tu.id) * 0.25;
  ctx.fillStyle = '#5D9171';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;

  // 4 paddling flippers
  for (const [fx, fy, rot] of [
    [10, -18, -0.5 + stroke],
    [10, 18, 0.5 - stroke],
    [-14, -14, -0.9 - stroke * 0.5],
    [-14, 14, 0.9 + stroke * 0.5],
  ]) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Head
  ctx.beginPath();
  ctx.ellipse(24, 0, 9.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(28, -3, 2, 0, Math.PI * 2);
  ctx.arc(28, 3, 2, 0, Math.PI * 2);
  ctx.fill();

  // Patterned domed shell
  ctx.fillStyle = '#73A272';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#517E58';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawJellyfish(ctx: CanvasRenderingContext2D, jf: JellyfishCritter, time: number, timeOfDay: RoomMood): void {
  const glowAmt = (timeOfDay === 'night' ? 0.65 : timeOfDay === 'sunset' ? 0.4 : 0.22) + jf.glowBoost * 0.45;
  ctx.save();
  ctx.translate(jf.x, jf.y);

  // Soft bioluminescent aura
  ctx.fillStyle = jf.color;
  ctx.globalAlpha = Math.min(0.65, glowAmt);
  ctx.beginPath();
  ctx.arc(0, 0, 32 + jf.bounce * 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Waving tentacles
  ctx.strokeStyle = jf.color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const wave = Math.sin(time * 4 + jf.phase + i) * 6;
    ctx.beginPath();
    ctx.moveTo(i * 6, 4);
    ctx.quadraticCurveTo(i * 6 + wave, 18, i * 5 - wave * 0.5, 29);
    ctx.stroke();
  }

  // Translucent dome bell
  ctx.fillStyle = jf.color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 4, 17, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(17, 10, 0, 9);
  ctx.quadraticCurveTo(-17, 10, -17, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawBeachCrabsAndStarfish(
  ctx: CanvasRenderingContext2D,
  crabs: BeachCrab[],
  stars: StarfishProp[],
  time: number
): void {
  for (const s of stars) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.scale(s.scale, s.scale);
    ctx.fillStyle = s.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      const r = i % 2 === 0 ? 15 : 6.5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (const c of crabs) {
    const snap = c.snapTimer > 0 ? Math.sin(time * 28) * 0.25 : 0;
    ctx.save();
    ctx.translate(c.x, c.y);
    drawContactShadow(ctx, 0, 7, 15, 7, 0.2);
    ctx.fillStyle = '#DC6D56';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    // Cute pincers
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 16, -6);
      ctx.rotate(side * (0.35 + snap));
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0.4, Math.PI * 2 - 0.4);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-5, -8, 2.2, 0, Math.PI * 2);
    ctx.arc(5, -8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawWhirlpool(ctx: CanvasRenderingContext2D, wp: WhirlpoolProp): void {
  ctx.save();
  ctx.translate(wp.x, wp.y);
  ctx.rotate(wp.phase);

  const rings = 3;
  for (let i = 0; i < rings; i++) {
    const r = wp.r * (0.34 + i * 0.28);
    ctx.strokeStyle = i === 0 ? 'rgba(255,253,247,0.72)' : 'rgba(255,253,247,0.42)';
    ctx.lineWidth = i === 0 ? 4 : 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r, i * 1.1, i * 1.1 + Math.PI * 1.35);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(26, 70, 96, 0.42)';
  ctx.beginPath();
  ctx.arc(0, 0, wp.r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawDriftwood(ctx: CanvasRenderingContext2D, dw: DriftwoodProp): void {
  ctx.save();
  ctx.translate(dw.x, dw.y);
  ctx.rotate(dw.angle);
  ctx.fillStyle = 'rgba(255,253,247,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 4, dw.length * 0.56, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = dw.dragging ? '#B98C62' : '#9B6F48';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-dw.length * 0.5, -10, dw.length, 20, 9);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,38,20,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-dw.length * 0.3, -3);
  ctx.lineTo(dw.length * 0.28, -3);
  ctx.stroke();
  ctx.restore();
}

export function drawToadAndCentipede(
  ctx: CanvasRenderingContext2D,
  toads: ToadCritter[],
  centipedes: CentipedeCritter[]
): void {
  for (const t of toads) {
    const hop = Math.abs(Math.sin(t.hopPhase * Math.PI)) * 14;
    ctx.save();
    ctx.translate(t.x, t.y - hop);
    ctx.rotate(t.angle);
    ctx.fillStyle = '#7FB069';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(6, -5, 3.6, 0, Math.PI * 2);
    ctx.arc(6, 5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(7, -5, 1.8, 0, Math.PI * 2);
    ctx.arc(7, 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const c of centipedes) {
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.curlTimer > 0) {
      ctx.fillStyle = '#C97B56';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 1.4);
      ctx.stroke();
    } else {
      ctx.rotate(c.angle);
      for (let i = 4; i >= 0; i--) {
        const sx = -i * 7;
        const sy = Math.sin(c.phase + i * 0.9) * 3;
        ctx.fillStyle = i === 0 ? '#B55B3D' : i % 2 === 0 ? '#D88B64' : '#C97B56';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, sy, i === 0 ? 5.5 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export function drawFishCritter(ctx: CanvasRenderingContext2D, f: FishCritter): void {
  const fx = f.centerX + Math.cos(f.angle) * f.radius;
  const fy = f.centerY + Math.sin(f.angle) * f.radius * 0.72;
  const dir = f.angle + (f.speed >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
  const jumpY = Math.sin(f.jumpHeight * Math.PI) * 28;
  ctx.save();
  ctx.translate(fx, fy - jumpY);
  ctx.rotate(dir);
  ctx.globalAlpha = f.jumpHeight > 0.05 ? 1 : 0.74;
  ctx.fillStyle = f.jumpHeight > 0.05 ? '#F29D5B' : '#DFB27D';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(-18, -6);
  ctx.lineTo(-18, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawSeaCreature(ctx: CanvasRenderingContext2D, sc: SeaCreatureState): void {
  if (sc.emerge < 0.04) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,253,247,0.38)';
    ctx.lineWidth = 3.2;
    const r = 34 + Math.sin(sc.wavePhase) * 9;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, r, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(sc.x, sc.y);
  const s = sc.emerge;
  ctx.fillStyle = 'rgba(255,253,247,0.58)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 62 * s, 22 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle flippers peaking on sides
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillStyle = '#5B8BB3';
  ctx.beginPath();
  ctx.ellipse(-44 * s, 14, 18 * s, 8 * s, -0.35, 0, Math.PI * 2);
  ctx.ellipse(40 * s, 16, 16 * s, 7 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#6D9DC5';
  const wave = Math.sin(sc.wavePhase * 1.4) * 8;
  ctx.beginPath();
  ctx.ellipse(-26, 12, 26 * s, 15 * s, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4, 12);
  ctx.quadraticCurveTo(18 + wave, -36 * s, 4, -70 * s);
  ctx.lineTo(22, -70 * s);
  ctx.quadraticCurveTo(36 + wave, -36 * s, 26, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(22 + wave * 0.4, -76 * s, 23 * s, 14.5 * s, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cheerful water spout arc!
  if (sc.spoutTimer > 0) {
    ctx.strokeStyle = 'rgba(220, 246, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(22 + wave * 0.4, -88 * s);
    ctx.quadraticCurveTo(8, -124 * s, -12, -98 * s);
    ctx.moveTo(22 + wave * 0.4, -88 * s);
    ctx.quadraticCurveTo(36, -124 * s, 54, -98 * s);
    ctx.stroke();
  }

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(28 + wave * 0.4, -79 * s, 3.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCloudWithRain(
  ctx: CanvasRenderingContext2D,
  c: CloudEntity,
  time: number
): void {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(c.scale, c.scale);

  if (c.rainTimer > 0) {
    ctx.strokeStyle = 'rgba(130, 198, 224, 0.78)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const rx = -52 + i * 15;
      const ry = ((time * 185 + i * 31) % 72) + 22;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 14);
      ctx.stroke();
    }
  }

  drawContactShadow(ctx, 18, 86, 48, 18, 0.12);
  const cloudFill = c.rainTimer > 0 ? '#D5E4ED' : '#FFFDF7';
  const drawCloudSilhouette = () => {
    ctx.beginPath();
    ctx.arc(-28, 6, 24, 0, Math.PI * 2);
    ctx.moveTo(32, -8);
    ctx.arc(2, -8, 30, 0, Math.PI * 2);
    ctx.moveTo(56, 6);
    ctx.arc(32, 6, 24, 0, Math.PI * 2);
    ctx.roundRect(-42, -6, 84, 34, 16);
  };
  ctx.strokeStyle = 'rgba(60, 49, 43, 0.42)';
  ctx.lineWidth = 5.4;
  drawCloudSilhouette();
  ctx.stroke();
  ctx.fillStyle = cloudFill;
  drawCloudSilhouette();
  ctx.fill();
  ctx.restore();
}

export function drawWeatherZones(
  ctx: CanvasRenderingContext2D,
  zones: WeatherZone[],
  time: number
): void {
  const fillSoftTint = (x: number, y: number, r: number, rgbaInner: string, rgbaOuter: string) => {
    const g = ctx.createRadialGradient(x, y, r * 0.25, x, y, r);
    g.addColorStop(0, rgbaInner);
    g.addColorStop(1, rgbaOuter);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  for (const z of zones) {
    // 1. Active localized weather particles / feathered radial tint inside the biome
    if (z.intensity > 0.03) {
      ctx.save();
      ctx.globalAlpha = z.intensity;
      if (z.id === 'swamp_rain') {
        fillSoftTint(z.x, z.y, z.r, 'rgba(72, 118, 142, 0.2)', 'rgba(72, 118, 142, 0)');
        ctx.strokeStyle = 'rgba(176, 224, 244, 0.72)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let i = 0; i < 24; i++) {
          const rx = z.x + Math.sin(i * 7.3) * (z.r * 0.8);
          const base = z.y - z.r * 0.56;
          const ry = base + ((time * 280 + i * 53) % (z.r * 1.15));
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 8, ry + 18);
          ctx.stroke();
        }
      } else if (z.id === 'rock_snow') {
        fillSoftTint(z.x, z.y, z.r, 'rgba(210, 232, 248, 0.22)', 'rgba(210, 232, 248, 0)');
        ctx.fillStyle = '#FFFDF7';
        for (let i = 0; i < 22; i++) {
          const sx = z.x + Math.sin(i * 5.7 + time * 0.9) * (z.r * 0.76);
          const sy = z.y - z.r * 0.68 + ((time * 68 + i * 41) % (z.r * 1.32));
          ctx.beginPath();
          ctx.arc(sx, sy, 4 + (i % 3) * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (z.id === 'volcano_ash') {
        fillSoftTint(z.x, z.y, z.r, 'rgba(232, 134, 84, 0.2)', 'rgba(232, 134, 84, 0)');
        for (let i = 0; i < 18; i++) {
          const ax = z.x + Math.cos(time * 0.8 + i * 1.3) * (z.r * 0.62);
          const ay = z.y + Math.sin(time * 1.1 + i * 1.7) * (z.r * 0.52) - ((time * 32 + i * 23) % 45);
          ctx.fillStyle = i % 2 === 0 ? '#F7B46E' : '#E87654';
          ctx.beginPath();
          ctx.arc(ax, ay, 3.6 + (i % 2), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (z.id === 'valley_breeze') {
        ctx.strokeStyle = 'rgba(255, 250, 224, 0.58)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const progress = ((time * 0.6 + i * 0.17) % 1);
          const gx = z.x - z.r * 0.75 + progress * z.r * 1.35;
          const gy = z.y - z.r * 0.45 + i * 54 + Math.sin(progress * Math.PI * 2) * 14;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.quadraticCurveTo(gx + 34, gy - 12, gx + 68, gy);
          ctx.stroke();
        }
      } else if (z.id === 'sea_squall') {
        fillSoftTint(z.x, z.y, z.r, 'rgba(34, 58, 86, 0.28)', 'rgba(34, 58, 86, 0)');
        ctx.strokeStyle = 'rgba(182, 220, 242, 0.72)';
        ctx.lineWidth = 2.8;
        for (let i = 0; i < 24; i++) {
          const rx = z.x + Math.cos(i * 4.3) * (z.r * 0.85);
          const ry = z.y - z.r * 0.6 + ((time * 320 + i * 47) % (z.r * 1.2));
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 14, ry + 24);
          ctx.stroke();
        }
        if (z.lightningFlash > 0.12) {
          ctx.strokeStyle = `rgba(255, 242, 168, ${z.lightningFlash.toFixed(2)})`;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(z.triggerX, z.triggerY + 12);
          ctx.lineTo(z.triggerX - 24, z.triggerY + 70);
          ctx.lineTo(z.triggerX + 12, z.triggerY + 74);
          ctx.lineTo(z.triggerX - 18, z.triggerY + 148);
          ctx.stroke();
        }
      } else if (z.id === 'south_blossom') {
        fillSoftTint(z.x, z.y, z.r, 'rgba(246, 184, 208, 0.2)', 'rgba(246, 184, 208, 0)');
        // Subtle warm pastel sunbeams
        ctx.strokeStyle = 'rgba(255, 242, 198, 0.24)';
        ctx.lineWidth = 22;
        for (let i = -1; i <= 1; i++) {
          const sx = z.x + i * 110;
          ctx.beginPath();
          ctx.moveTo(sx + 50, z.y - z.r * 0.65);
          ctx.lineTo(sx - 60, z.y + z.r * 0.5);
          ctx.stroke();
        }
        // Floating blossom petals
        for (let i = 0; i < 22; i++) {
          const px = z.x + Math.sin(i * 6.1 + time * 1.1) * (z.r * 0.78);
          const py = z.y - z.r * 0.65 + ((time * 54 + i * 43) % (z.r * 1.28));
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(time * 1.8 + i);
          ctx.fillStyle = i % 3 === 0 ? '#F6B8D0' : i % 3 === 1 ? '#FFE3EC' : '#FFE38A';
          ctx.beginPath();
          ctx.ellipse(0, 0, 6.5, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // 2. Rainbow arching over the East Waterfall after/during Swamp Rain!
    if (z.id === 'swamp_rain' && z.rainbowAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = z.rainbowAlpha * 0.78;
      const colors = ['#E87A88', '#F29D5B', '#F2D06B', '#80C495', '#6DB3DC', '#9B89C0'];
      for (let i = 0; i < colors.length; i++) {
        ctx.strokeStyle = colors[i];
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(WATERFALL_SOURCE.x - 10, WATERFALL_SOURCE.y + 100, 175 - i * 9, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Cute tactile sky cluster badge (clickable toggle for each region's weather!)
    ctx.save();
    const bob = Math.sin(z.pulsePhase) * 4;
    ctx.translate(z.triggerX, z.triggerY + bob);
    const badgeFill =
      z.id === 'volcano_ash'
        ? z.active
          ? '#F6B48F'
          : '#EFE2D6'
        : z.id === 'valley_breeze'
          ? z.active
            ? '#FFE699'
            : '#FFF5DA'
          : z.id === 'rock_snow'
            ? z.active
              ? '#D4EEFF'
              : '#F0F7FC'
            : z.id === 'swamp_rain'
              ? z.active
                ? '#A9D6EC'
                : '#E4EFF4'
              : z.id === 'south_blossom'
                ? z.active
                  ? '#F8C4DA'
                  : '#FCEBF2'
                : z.active
                  ? '#7F9AB8'
                  : '#CBD8E6';
    const drawPuff = () => {
      ctx.beginPath();
      ctx.arc(-20, 4, 16, 0, Math.PI * 2);
      ctx.moveTo(22, -6);
      ctx.arc(0, -6, 22, 0, Math.PI * 2);
      ctx.moveTo(36, 4);
      ctx.arc(20, 4, 16, 0, Math.PI * 2);
      ctx.roundRect(-28, -4, 56, 24, 12);
    };
    ctx.strokeStyle = z.active ? '#3C312B' : 'rgba(60,49,43,0.48)';
    ctx.lineWidth = z.active ? 5.6 : 4.2;
    drawPuff();
    ctx.stroke();
    ctx.fillStyle = badgeFill;
    drawPuff();
    ctx.fill();

    // Small minimal icon symbol inside cloud
    ctx.font = "800 18px 'Baloo 2', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    const sym =
      z.id === 'volcano_ash'
        ? '♨'
        : z.id === 'valley_breeze'
          ? '〰'
          : z.id === 'rock_snow'
            ? '❄'
            : z.id === 'swamp_rain'
              ? '☂'
              : z.id === 'south_blossom'
                ? '✿'
                : '⚡';
    ctx.fillText(sym, 0, 2);
    ctx.restore();
  }
}

export function drawAtmosphericGlow(
  ctx: CanvasRenderingContext2D,
  state: DinoIslandState,
  time: number
): void {
  if (state.timeOfDay === 'morning') return;
  const k = state.timeOfDay === 'night' ? 0.45 : 0.16;
  ctx.save();
  // Warm volcano crater night glow
  const vg = ctx.createRadialGradient(state.volcano.x, state.volcano.y, 20, state.volcano.x, state.volcano.y, 280);
  vg.addColorStop(0, `rgba(255, 138, 52, ${(k * (0.9 + Math.sin(time * 4) * 0.1)).toFixed(2)})`);
  vg.addColorStop(1, 'rgba(255, 138, 52, 0)');
  ctx.fillStyle = vg;
  ctx.beginPath();
  ctx.arc(state.volcano.x, state.volcano.y, 280, 0, Math.PI * 2);
  ctx.fill();

  // Soft bioluminescent crystal glow around Island 3 pool at sunset/night
  for (const cc of state.crystalClusters) {
    const cg = ctx.createRadialGradient(cc.x, cc.y, 8, cc.x, cc.y, 125);
    cg.addColorStop(0, `rgba(140, 224, 240, ${(k * 0.65).toFixed(2)})`);
    cg.addColorStop(1, 'rgba(140, 224, 240, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cc.x, cc.y, 125, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDottedTracePath(ctx: CanvasRenderingContext2D, dino: DinoEntity, time: number): void {
  if (dino.path.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = 'rgba(60, 49, 43, 0.25)';
  ctx.lineWidth = 10;
  ctx.setLineDash([2, 18]);
  ctx.lineDashOffset = -time * 28;
  ctx.beginPath();
  ctx.moveTo(dino.x, dino.y + 4);
  for (const pt of dino.path) ctx.lineTo(pt.x, pt.y + 4);
  ctx.stroke();

  ctx.strokeStyle = '#FFF5D6';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(dino.x, dino.y);
  for (const pt of dino.path) ctx.lineTo(pt.x, pt.y);
  ctx.stroke();
  ctx.setLineDash([]);

  const end = dino.path[dino.path.length - 1];
  const r = 9 + Math.sin(time * 6) * 2;
  ctx.fillStyle = POK_PALETTE.ochre;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(end.x, end.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawDinoCreature(
  ctx: CanvasRenderingContext2D,
  dino: DinoEntity,
  time: number
): void {
  if (dino.state === 'in_cave') return;

  const hop = Math.sin(dino.bounce * Math.PI) * 14;
  const tarWobble = dino.state === 'stuck_tar' ? Math.sin(time * 9 + dino.id) * 0.14 : 0;
  const isWalking = dino.state === 'walking' || dino.state === 'swimming';
  const stepSwing = isWalking ? Math.sin(dino.walkPhase) * 8 : 0;
  const tailWag = Math.sin(time * (isWalking ? 6 : 2.5) + dino.id) * (isWalking ? 11 : 6);
  const blinking = Math.sin(dino.blinkPhase) > 0.96 || dino.state === 'sleeping';
  const happyEyes = dino.state === 'happy' || dino.state === 'eating';

  ctx.save();
  ctx.translate(dino.x, dino.y);

  if (dino.species === 'ptero') {
    drawContactShadow(ctx, 22, 54, 42 * dino.scale, 18 * dino.scale, 0.18);
  } else {
    drawContactShadow(ctx, 0, 12, 34 * dino.scale, 19 * dino.scale, 0.24);
  }

  ctx.translate(0, -hop);
  ctx.rotate(dino.angle + tarWobble);
  ctx.scale(dino.scale, dino.scale);

  if (dino.state === 'sleeping') {
    ctx.scale(0.94, 1.04);
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawEye = (ex: number, ey: number, r = 3.6) => {
    if (happyEyes) {
      ctx.beginPath();
      ctx.arc(ex, ey + 1, r * 0.9, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (blinking) {
      ctx.beginPath();
      ctx.moveTo(ex - r, ey);
      ctx.lineTo(ex + r, ey);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(ex, ey, r + 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + 0.8, ey, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(ex + 1.6, ey - 1.2, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawCheeks = (cx: number, cyOffset: number) => {
    if (!happyEyes) return;
    ctx.fillStyle = 'rgba(232, 114, 130, 0.5)';
    ctx.beginPath();
    ctx.arc(cx, -cyOffset, 3.8, 0, Math.PI * 2);
    ctx.arc(cx, cyOffset, 3.8, 0, Math.PI * 2);
    ctx.fill();
  };

  if (dino.species === 'trex') {
    ctx.fillStyle = '#C45B43';
    ctx.beginPath();
    ctx.ellipse(2 + stepSwing, -18, 9, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(2 - stepSwing, 18, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DC7558';
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.quadraticCurveTo(-36, -6 + tailWag * 0.5, -52, tailWag);
    ctx.quadraticCurveTo(-36, 12 + tailWag * 0.5, -14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-2, 0, 26, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,188,0.28)';
    ctx.beginPath();
    ctx.ellipse(-2, -6, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#B35339';
    for (const sx of [-16, -4, 8]) {
      ctx.beginPath();
      ctx.ellipse(sx, 0, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#DC7558';
    ctx.beginPath();
    ctx.roundRect(14, -14, 30, 28, 12);
    ctx.fill();
    ctx.stroke();
    if (dino.state === 'roaring' || dino.state === 'eating') {
      ctx.fillStyle = '#B03D37';
      ctx.beginPath();
      ctx.ellipse(38, 0, 8, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawEye(26, -7, 3.2);
    drawEye(26, 7, 3.2);
    drawCheeks(32, 10);
  } else if (dino.species === 'brachio') {
    ctx.fillStyle = '#629179';
    for (const [lx, ly, ph] of [[12, -16, 1], [-14, -16, -1], [12, 16, -1], [-14, 16, 1]]) {
      ctx.beginPath();
      ctx.arc(lx + stepSwing * ph * 0.6, ly, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#7CAE95';
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.quadraticCurveTo(-40, tailWag * 0.4, -56, tailWag);
    ctx.quadraticCurveTo(-38, 10, -18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-4, 0, 28, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,248,230,0.28)';
    ctx.beginPath();
    ctx.ellipse(-4, -8, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#517E68';
    for (const [sx, sy] of [[-12, -6], [-2, 8], [8, -8]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7CAE95';
    const neckSway = Math.sin(time * 2.2 + dino.id) * 4;
    ctx.beginPath();
    ctx.moveTo(14, -9);
    ctx.quadraticCurveTo(38, -10 + neckSway * 0.5, 52, neckSway);
    ctx.lineTo(52, neckSway + 2);
    ctx.quadraticCurveTo(38, 10 + neckSway * 0.5, 14, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(54, neckSway, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEye(58, neckSway - 4, 2.8);
    drawEye(58, neckSway + 4, 2.8);
    drawCheeks(60, 7);
  } else if (dino.species === 'tricera') {
    ctx.fillStyle = '#CE982C';
    for (const [lx, ly, ph] of [[10, -16, 1], [-12, -16, -1], [10, 16, -1], [-12, 16, 1]]) {
      ctx.beginPath();
      ctx.arc(lx + stepSwing * ph * 0.6, ly, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#EAB84A';
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.lineTo(-42, tailWag * 0.7);
    ctx.lineTo(-16, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-2, 0, 26, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DC7558';
    ctx.beginPath();
    ctx.ellipse(18, 0, 14, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Dotted frill trim
    ctx.fillStyle = '#FFF0B8';
    for (const fy of [-16, -8, 8, 16]) {
      ctx.beginPath();
      ctx.arc(16, fy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#F2C14E';
    ctx.beginPath();
    ctx.ellipse(29, 0, 14, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    for (const [hx, hy, tx, ty] of [
      [34, -9, 50, -13],
      [34, 9, 50, 13],
      [39, 0, 52, 0],
    ]) {
      ctx.beginPath();
      ctx.moveTo(hx, hy - 3);
      ctx.lineTo(tx, ty);
      ctx.lineTo(hx, hy + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    drawEye(30, -6, 2.7);
    drawEye(30, 6, 2.7);
    drawCheeks(35, 9);
  } else if (dino.species === 'ankylo') {
    ctx.fillStyle = '#9B89C0';
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(-46, tailWag * 0.8 - 3);
    ctx.lineTo(-46, tailWag * 0.8 + 3);
    ctx.lineTo(-18, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#75639B';
    ctx.beginPath();
    ctx.ellipse(-49, tailWag * 0.8, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9B89C0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E8D9C5';
    for (const [sx, sy] of [[-12, -11], [2, -12], [-12, 11], [2, 12], [-4, 0], [10, 0]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#9B89C0';
    ctx.beginPath();
    ctx.ellipse(27, 0, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEye(31, -4.5, 2.6);
    drawEye(31, 4.5, 2.6);
    drawCheeks(33, 7);
  } else if (dino.species === 'spino') {
    ctx.fillStyle = '#6798C1';
    ctx.beginPath();
    ctx.moveTo(-16, -9);
    ctx.quadraticCurveTo(-40, tailWag * 0.6, -58, tailWag);
    ctx.quadraticCurveTo(-38, 11, -16, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 29, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DC7558';
    ctx.beginPath();
    ctx.roundRect(-20, -6, 36, 12, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2C14E';
    for (let sx = -13; sx <= 10; sx += 11) {
      ctx.beginPath();
      ctx.arc(sx, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6798C1';
    ctx.beginPath();
    ctx.roundRect(18, -10, 32, 20, 9);
    ctx.fill();
    ctx.stroke();
    drawEye(29, -5.2, 2.7);
    drawEye(29, 5.2, 2.7);
    drawCheeks(34, 8);
  } else if (dino.species === 'stego') {
    // Stegosaurus: sage body + golden-coral diamond back plates + spiked tail
    ctx.fillStyle = '#5F946E';
    for (const [lx, ly, ph] of [[10, -16, 1], [-12, -16, -1], [10, 16, -1], [-12, 16, 1]]) {
      ctx.beginPath();
      ctx.arc(lx + stepSwing * ph * 0.55, ly, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#73B082';
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.quadraticCurveTo(-38, tailWag * 0.45, -52, tailWag);
    ctx.quadraticCurveTo(-36, 10 + tailWag * 0.4, -16, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Playful tail spikes
    ctx.fillStyle = '#FFFDF7';
    for (const sy of [-6, 6]) {
      ctx.beginPath();
      ctx.moveTo(-44, tailWag * 0.7);
      ctx.lineTo(-54, tailWag + sy * 1.4);
      ctx.lineTo(-40, tailWag * 0.7 + sy * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#73B082';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 27, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Iconic diamond plates running along the back
    const plateCols = ['#F29D5B', '#F2C14E', '#E87A88'];
    for (let i = 0; i < 4; i++) {
      const px = -16 + i * 11;
      ctx.fillStyle = plateCols[i % plateCols.length];
      ctx.beginPath();
      ctx.moveTo(px - 6, 0);
      ctx.lineTo(px, -11);
      ctx.lineTo(px + 6, 0);
      ctx.lineTo(px, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#73B082';
    ctx.beginPath();
    ctx.ellipse(27, 0, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEye(31, -4.5, 2.5);
    drawEye(31, 4.5, 2.5);
    drawCheeks(33, 7);
  } else if (dino.species === 'parasaur') {
    // Parasaurolophus: warm apricot-coral body + signature curved musical head crest
    ctx.fillStyle = '#D17D56';
    for (const [lx, ly, ph] of [[8, -15, 1], [-10, -15, -1], [8, 15, -1], [-10, 15, 1]]) {
      ctx.beginPath();
      ctx.arc(lx + stepSwing * ph * 0.65, ly, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#EC9E72';
    ctx.beginPath();
    ctx.moveTo(-14, -9);
    ctx.quadraticCurveTo(-38, tailWag * 0.5, -52, tailWag);
    ctx.quadraticCurveTo(-36, 11, -14, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-2, 0, 25, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cute sunlit cream stripes across back
    ctx.strokeStyle = '#FFF0CC';
    ctx.lineWidth = 4;
    for (const sx of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.moveTo(sx, -10);
      ctx.lineTo(sx, 10);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    // Head & iconic curved musical crest
    ctx.fillStyle = '#EC9E72';
    ctx.beginPath();
    ctx.ellipse(25, 0, 14, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7BC4D4';
    ctx.beginPath();
    ctx.moveTo(22, -6);
    ctx.quadraticCurveTo(4, -10, -4, 0);
    ctx.quadraticCurveTo(4, 10, 22, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawEye(28, -5, 2.7);
    drawEye(28, 5, 2.7);
    drawCheeks(33, 8);
  } else if (dino.species === 'plesio') {
    // Plesiosaurus: cerulean-teal swimmer with 4 paddling flippers & graceful neck
    const flip = Math.sin(time * 5.2 + dino.id) * 0.25;
    ctx.fillStyle = '#4B96B2';
    for (const [fx, fy, rot] of [
      [8, -22, -0.5 + flip],
      [8, 22, 0.5 - flip],
      [-14, -19, -0.85 - flip * 0.6],
      [-14, 19, 0.85 + flip * 0.6],
    ]) {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#62B3C9';
    ctx.beginPath();
    ctx.moveTo(-18, -7);
    ctx.quadraticCurveTo(-40, tailWag * 0.5, -52, tailWag);
    ctx.quadraticCurveTo(-38, 9, -18, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-2, 0, 26, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#AEE8F2';
    for (const [sx, sy] of [[-10, -7], [4, 7], [-2, 0]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const neckSway = Math.sin(time * 2.6 + dino.id) * 4;
    ctx.fillStyle = '#62B3C9';
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.quadraticCurveTo(36, -9 + neckSway * 0.5, 48, neckSway);
    ctx.quadraticCurveTo(36, 9 + neckSway * 0.5, 14, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(50, neckSway, 12, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEye(53, neckSway - 3.6, 2.6);
    drawEye(53, neckSway + 3.6, 2.6);
    drawCheeks(55, 6);
  } else {
    const flap = Math.sin(time * 9.5 + dino.id) * 14;
    ctx.fillStyle = '#D97278';
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.quadraticCurveTo(-18, -42 + flap, -4, -62 + flap * 1.4);
    ctx.quadraticCurveTo(10, -34 + flap, 10, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, 8);
    ctx.quadraticCurveTo(-18, 42 - flap, -4, 62 - flap * 1.4);
    ctx.quadraticCurveTo(10, 34 - flap, 10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Delicate wing ribs
    ctx.strokeStyle = 'rgba(255,232,190,0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(-2, -46 + flap);
    ctx.moveTo(0, 10);
    ctx.lineTo(-2, 46 - flap);
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.fillStyle = '#C95A62';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2C14E';
    ctx.beginPath();
    ctx.moveTo(14, -5);
    ctx.lineTo(44, 0);
    ctx.lineTo(14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D97278';
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.lineTo(-14, 0);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawEye(12, -4, 2.4);
    drawEye(12, 4, 2.4);
  }

  ctx.restore();

  if (dino.state === 'sleeping') {
    ctx.save();
    ctx.font = "800 18px 'Baloo 2', sans-serif";
    ctx.fillStyle = '#FFF3C4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    const zOff = (time * 16 + dino.id * 7) % 24;
    ctx.strokeText('z', dino.x + 22, dino.y - 26 - zOff);
    ctx.fillText('z', dino.x + 22, dino.y - 26 - zOff);
    ctx.restore();
  }
}
