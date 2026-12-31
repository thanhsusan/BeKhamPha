import {
  BoulderEntity,
  CAVE_PAIR,
  CloudEntity,
  DinoEntity,
  EggNest,
  FishCritter,
  FossilRock,
  MushroomProp,
  SWAMP_CENTER,
  SeaCreatureState,
  TAR_PIT_CENTER,
  TarPitState,
  ToadCritter,
  TreeProp,
  VOLCANO_CENTER,
  VolcanoState,
  WATERFALL_SOURCE,
  WORLD_H,
  WORLD_W,
  CentipedeCritter,
  getTerrainAt,
} from '../toys/dinoIslandLogic';
import { INK } from './uiKit';
import { POK_PALETTE, RoomMood, drawContactShadow } from './pokArt';

const TERRAIN_PALETTES: Record<
  RoomMood,
  {
    ocean: [number, number, number];
    shallow: [number, number, number];
    sand: [number, number, number];
    grass: [number, number, number];
    volcano: [number, number, number];
    tar: [number, number, number];
    rock: [number, number, number];
    swamp: [number, number, number];
  }
> = {
  morning: {
    ocean: [82, 146, 174],
    shallow: [122, 189, 198],
    sand: [232, 206, 152],
    grass: [132, 173, 126],
    volcano: [168, 121, 97],
    tar: [56, 52, 54],
    rock: [184, 169, 144],
    swamp: [98, 151, 134],
  },
  sunset: {
    ocean: [82, 110, 144],
    shallow: [130, 156, 168],
    sand: [226, 180, 126],
    grass: [138, 151, 102],
    volcano: [164, 104, 82],
    tar: [52, 46, 50],
    rock: [176, 146, 124],
    swamp: [98, 128, 112],
  },
  night: {
    ocean: [36, 58, 86],
    shallow: [52, 86, 108],
    sand: [138, 122, 98],
    grass: [66, 98, 84],
    volcano: [94, 70, 64],
    tar: [28, 27, 32],
    rock: [104, 98, 92],
    swamp: [52, 82, 78],
  },
};

function hashNoise(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Bakes the entire 2800x1900 dual-island terrain once per timeOfDay into an offscreen buffer
 * scaled down slightly for silky 60fps tablet panning and zooming with gouache/paper grain.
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

  // Compute organic smooth pixel map (1x1 at half-res with subtle paper grain — crisp & anti-blocky!)
  for (let py = 0; py < ch; py++) {
    const wy = py / scale;
    for (let px = 0; px < cw; px++) {
      const wx = px / scale;
      const t = getTerrainAt(wx, wy);
      const rgb = pal[t];
      const grain = (hashNoise(px * 0.7, py * 0.7) - 0.5) * 10;
      const macro = Math.sin(wx * 0.015) * Math.cos(wy * 0.013) * 5;
      let r = rgb[0] + grain + macro;
      let g = rgb[1] + grain + macro;
      let b = rgb[2] + grain + macro;

      if (t === 'volcano') {
        const d = Math.hypot(wx - VOLCANO_CENTER.x, wy - VOLCANO_CENTER.y);
        const shade = Math.max(-22, Math.min(22, (d - 110) * 0.2));
        r += shade;
        g += shade * 0.7;
        b += shade * 0.5;
      }

      const i = (py * cw + px) * 4;
      data[i] = Math.max(0, Math.min(255, Math.round(r)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Hand-drawn stylized contour details in world coords
  ctx.save();
  ctx.scale(scale, scale);

  // Stepping stones along the sandbar bridge between islands
  for (let i = 0; i < 9; i++) {
    const sx = 1525 + i * 42;
    const sy = 995 + Math.sin(sx * 0.009) * 18 + (i % 2 === 0 ? -12 : 12);
    ctx.fillStyle = timeOfDay === 'night' ? '#8E8478' : '#E7DAC2';
    ctx.strokeStyle = 'rgba(60,49,43,0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 22, 13, (i % 3) * 0.25 - 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Soft grass meadow tufts on both islands
  ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(34,54,46,0.45)' : 'rgba(81,126,104,0.32)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const gx = 420 + hashNoise(i, 1.3) * 2100;
    const gy = 480 + hashNoise(i, 7.9) * 960;
    if (getTerrainAt(gx, gy) !== 'grass') continue;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx - 6, gy - 14, gx - 10, gy - 18);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 5, gy - 12, gx + 9, gy - 16);
    ctx.stroke();
  }

  // Rocky ridge shading bands around caves
  ctx.fillStyle = timeOfDay === 'night' ? 'rgba(54,48,44,0.35)' : 'rgba(130,108,84,0.22)';
  ctx.beginPath();
  ctx.ellipse(1370, 620, 135, 108, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1260, 1180, 105, 80, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Gentle shoreline foam dashes along shallow edge
  ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(170,210,226,0.18)' : 'rgba(255,253,247,0.42)';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 22]);
  ctx.beginPath();
  ctx.ellipse(1020, 960, 710, 600, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(2160, 980, 488, 456, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cute dashed lily pads in the east swamp
  const lilyCoords: Array<[number, number, number]> = [
    [2065, 815, 22],
    [2225, 835, 20],
    [2135, 925, 24],
    [2095, 895, 19],
    [2190, 795, 16],
  ];
  for (const [lx, ly, lr] of lilyCoords) {
    ctx.fillStyle = timeOfDay === 'night' ? '#42705A' : '#6DA581';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.arc(lx, ly, lr, 0.25, Math.PI * 2 - 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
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

  // Stone cliff shelf above waterfall
  drawContactShadow(ctx, sx, sy + 18, 66, 22, 0.24);
  ctx.save();
  ctx.fillStyle = timeOfDay === 'night' ? '#6B6258' : '#B7A288';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(sx, sy - 6, 62, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Animated cascading water ribbon into East Swamp
  const flowGrad = ctx.createLinearGradient(sx, sy - 8, sx - 6, sy + 76);
  flowGrad.addColorStop(0, timeOfDay === 'night' ? '#70B0C8' : '#BCE7F0');
  flowGrad.addColorStop(1, timeOfDay === 'night' ? '#4A89A2' : '#7BC4D4');
  ctx.fillStyle = flowGrad;
  ctx.beginPath();
  ctx.moveTo(sx - 28, sy - 6);
  ctx.lineTo(sx + 28, sy - 6);
  ctx.lineTo(sx + 38, sy + 76);
  ctx.lineTo(sx - 38, sy + 76);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,253,247,0.72)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const ox = i * 16;
    const drop = (time * 88 + i * 24) % 68;
    ctx.beginPath();
    ctx.moveTo(sx + ox, sy + drop);
    ctx.lineTo(sx + ox, sy + Math.min(72, drop + 18));
    ctx.stroke();
  }

  // White foam splash ellipse where waterfall meets swamp
  const foamPulse = 1 + Math.sin(time * 5.2) * 0.1;
  ctx.fillStyle = 'rgba(255,253,247,0.68)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 76, 46 * foamPulse, 14 * foamPulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle ambient ocean glint waves
  ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(200,224,240,0.16)' : 'rgba(255,253,247,0.28)';
  ctx.lineWidth = 3;
  const waveSpots: Array<[number, number]> = [
    [290, 420],
    [1680, 420],
    [1720, 1420],
    [2480, 1480],
    [340, 1520],
    [2540, 560],
  ];
  for (const [wx, wy] of waveSpots) {
    const drift = Math.sin(time * 1.1 + wx * 0.01) * 18;
    ctx.beginPath();
    ctx.moveTo(wx + drift - 28, wy);
    ctx.quadraticCurveTo(wx + drift, wy - 7, wx + drift + 28, wy);
    ctx.stroke();
  }

  // Gentle swamp center ripple
  const sr = 28 + Math.sin(time * 2) * 6;
  ctx.strokeStyle = 'rgba(255,253,247,0.28)';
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
  // Stepped terracotta volcano cone rings
  const rings: Array<[number, string]> = [
    [188, '#9A6B54'],
    [146, '#AE795F'],
    [106, '#845946'],
  ];
  for (const [r, col] of rings) {
    ctx.fillStyle = col;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(vx, vy, r, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Lava glow rim & molten pool inside crater
  const pulse = 0.85 + Math.sin(time * (volcano.eruptTimer > 0 ? 11 : 3)) * 0.15;
  const lavaG = ctx.createRadialGradient(vx, vy, 6, vx, vy, volcano.craterR);
  lavaG.addColorStop(0, '#FFE38A');
  lavaG.addColorStop(0.55, '#F28E3A');
  lavaG.addColorStop(1, '#B8422C');
  ctx.fillStyle = lavaG;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(vx, vy, volcano.craterR * pulse, volcano.craterR * 0.84 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lava rivulets dripping gently down slope when hot
  if (volcano.heat > 0.38 || volcano.eruptTimer > 0) {
    ctx.strokeStyle = '#F28E3A';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    for (const ang of [0.9, 2.2, -1.2]) {
      const len = 72 + Math.sin(time * 3 + ang) * 10 + (volcano.eruptTimer > 0 ? 40 : 0);
      ctx.beginPath();
      ctx.moveTo(vx + Math.cos(ang) * 46, vy + Math.sin(ang) * 40);
      ctx.quadraticCurveTo(
        vx + Math.cos(ang + 0.15) * (len * 0.65),
        vy + Math.sin(ang + 0.15) * (len * 0.56),
        vx + Math.cos(ang) * len,
        vy + Math.sin(ang) * len * 0.86
      );
      ctx.stroke();
    }
  }

  // Arcing lava rocks with shadow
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

  ctx.restore();
}

export function drawTarPitOverlay(ctx: CanvasRenderingContext2D, tarPit: TarPitState): void {
  ctx.save();
  // Sticky glossy sheen ellipse
  ctx.strokeStyle = 'rgba(205,195,210,0.22)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(TAR_PIT_CENTER.x - 18, TAR_PIT_CENTER.y - 14, TAR_PIT_CENTER.rx * 0.72, TAR_PIT_CENTER.ry * 0.62, -0.1, 0, Math.PI * 2);
  ctx.stroke();

  // Animated tar bubbles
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
    ctx.fillStyle = 'rgba(255,253,247,0.38)';
    ctx.beginPath();
    ctx.arc(b.x - r * 0.3, b.y - r * 0.3, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Playable xylophone dino bones poking out of tar
  for (const bone of tarPit.bones) {
    const sc = bone.scale * (1 + Math.sin(bone.bounce * Math.PI) * 0.22);
    ctx.save();
    ctx.translate(bone.x, bone.y - bone.bounce * 8);
    ctx.rotate(bone.angle);
    ctx.scale(sc, sc);
    ctx.fillStyle = '#F5ECD8';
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

  // Outer stone mound arch
  drawContactShadow(ctx, 0, 26, 62, 24, 0.25);
  ctx.fillStyle = '#9F8F7B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, c.r, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(c.r * 0.92, 26);
  ctx.lineTo(-c.r * 0.92, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark inviting cave tunnel interior
  ctx.fillStyle = '#2B2420';
  ctx.beginPath();
  ctx.arc(0, 12, c.r * 0.62, Math.PI, Math.PI * 2);
  ctx.lineTo(c.r * 0.62, 26);
  ctx.lineTo(-c.r * 0.62, 26);
  ctx.closePath();
  ctx.fill();

  // Cute blinking eyes peering out when a dinosaur is traversing inside!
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
  drawContactShadow(ctx, 0, 12, 52, 26, 0.22);

  // Woven straw ring nest
  ctx.fillStyle = '#C99F64';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#9E7843';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const egg of nest.eggs) {
    if (egg.hatched) {
      // Empty cracked shell pieces in nest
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

    const shellCol =
      egg.species === 'trex'
        ? '#F6E4C8'
        : egg.species === 'brachio'
          ? '#DCECD9'
          : egg.species === 'tricera'
            ? '#F6E2B3'
            : egg.species === 'spino'
              ? '#D7E8F2'
              : '#EFE0EE';
    ctx.fillStyle = shellCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -8, 16, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute speckles
    ctx.fillStyle = 'rgba(124, 174, 149, 0.65)';
    ctx.beginPath();
    ctx.arc(-6, -12, 3.5, 0, Math.PI * 2);
    ctx.arc(7, -6, 3, 0, Math.PI * 2);
    ctx.arc(1, -18, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Progressive crack zigzag lines!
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
    drawContactShadow(ctx, 8, 12, 38, 18, 0.2);
    ctx.rotate(sway);
    const frondCol = timeOfDay === 'night' ? '#3B6652' : '#6A9C72';
    const frondHi = timeOfDay === 'night' ? '#4C7E66' : '#86B889';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 6 + 0.2);
      ctx.fillStyle = i % 2 === 0 ? frondCol : frondHi;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18, -22, 46, -6);
      ctx.quadraticCurveTo(18, 14, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = POK_PALETTE.walnut;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (tree.kind === 'berry') {
    drawContactShadow(ctx, 4, 14, 34, 15, 0.2);
    ctx.rotate(sway * 0.8);
    ctx.fillStyle = timeOfDay === 'night' ? '#3B6654' : '#5F936D';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    for (const [bx, by, br] of [[-16, 4, 22], [16, 4, 22], [0, -10, 26]]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Red/coral berries hanging on bush
    const berryPts: Array<[number, number]> = [
      [-13, 0],
      [12, -2],
      [0, -14],
    ];
    for (let i = 0; i < tree.fruits; i++) {
      const [fx, fy] = berryPts[i % berryPts.length];
      ctx.fillStyle = i % 2 === 0 ? POK_PALETTE.terracotta : POK_PALETTE.rose;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,253,247,0.55)';
      ctx.beginPath();
      ctx.arc(fx - 2.2, fy - 2.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Low fern cluster
    ctx.rotate(sway * 0.9);
    ctx.fillStyle = timeOfDay === 'night' ? '#42705A' : '#7CB084';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 5);
      ctx.beginPath();
      ctx.ellipse(16, 0, 17, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawMushroom(ctx: CanvasRenderingContext2D, m: MushroomProp): void {
  const stretch = 1 + Math.sin(m.bounce * Math.PI) * 0.34;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(m.scale * (2 - stretch * 0.5 > 0 ? 1 + (stretch - 1) * 0.5 : 1), m.scale * stretch);
  drawContactShadow(ctx, 0, 12, 18, 9, 0.2);

  // Cream stem
  ctx.fillStyle = '#F6ECD8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-8, -2, 16, 16, 6);
  ctx.fill();
  ctx.stroke();

  // Polka-dot cap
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

  // Warm rock highlight facet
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
    // Hint spiral or crack lines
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
    // Glowing discovered amber / ammonite / fossil fern!
    const pulse = 0.72 + Math.sin(fr.glowPhase) * 0.28;
    ctx.fillStyle = `rgba(242, 193, 78, ${0.35 * pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fr.kind === 'amber' ? '#E99B35' : fr.kind === 'ammonite' ? '#E6D6BC' : '#96BA9B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner fossil glyph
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
      // Curled cute spiral ball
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
  ctx.globalAlpha = f.jumpHeight > 0.05 ? 1 : 0.72;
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
    // Mysterious gentle swirl silhouette in south bay inviting curiosity
    ctx.save();
    ctx.strokeStyle = 'rgba(255,253,247,0.32)';
    ctx.lineWidth = 3;
    const r = 34 + Math.sin(sc.wavePhase) * 8;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, r, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(sc.x, sc.y);
  const s = sc.emerge;
  ctx.fillStyle = 'rgba(255,253,247,0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 56 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Friendly Plesiosaur neck & head curving gracefully out of water
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.fillStyle = '#6D9DC5';
  const wave = Math.sin(sc.wavePhase * 1.4) * 8;
  ctx.beginPath();
  ctx.ellipse(-28, 12, 24 * s, 14 * s, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4, 12);
  ctx.quadraticCurveTo(18 + wave, -36 * s, 4, -68 * s);
  ctx.lineTo(22, -68 * s);
  ctx.quadraticCurveTo(36 + wave, -36 * s, 26, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(22 + wave * 0.4, -74 * s, 22 * s, 14 * s, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(28 + wave * 0.4, -77 * s, 3.2 * s, 0, Math.PI * 2);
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

  // Falling gentle raindrops beneath cloud when active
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
  // Draw seamless outer outline first, then solid puffy interior fill (no inner overlapping seams!)
  ctx.strokeStyle = 'rgba(60, 49, 43, 0.42)';
  ctx.lineWidth = 5.4;
  drawCloudSilhouette();
  ctx.stroke();
  ctx.fillStyle = cloudFill;
  drawCloudSilhouette();
  ctx.fill();
  ctx.restore();
}

export function drawDottedTracePath(ctx: CanvasRenderingContext2D, dino: DinoEntity, time: number): void {
  if (dino.path.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft dark shadow under path
  ctx.strokeStyle = 'rgba(60, 49, 43, 0.25)';
  ctx.lineWidth = 10;
  ctx.setLineDash([2, 18]);
  ctx.lineDashOffset = -time * 28;
  ctx.beginPath();
  ctx.moveTo(dino.x, dino.y + 4);
  for (const pt of dino.path) ctx.lineTo(pt.x, pt.y + 4);
  ctx.stroke();

  // Warm cream/ochre Pok Pok dotted path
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

  ctx.save();
  ctx.translate(dino.x, dino.y);

  // Flying Pteranodon renders shadow offset lower on the ground
  if (dino.species === 'ptero') {
    drawContactShadow(ctx, 22, 54, 42 * dino.scale, 18 * dino.scale, 0.18);
  } else {
    drawContactShadow(ctx, 0, 12, 34 * dino.scale, 19 * dino.scale, 0.24);
  }

  ctx.translate(0, -hop);
  ctx.rotate(dino.angle + tarWobble);
  ctx.scale(dino.scale, dino.scale);

  // Sleeping curled posture tint
  if (dino.state === 'sleeping') {
    ctx.scale(0.94, 1.04);
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawEye = (ex: number, ey: number, r = 3.6) => {
    if (blinking) {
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
    }
  };

  if (dino.species === 'trex') {
    // Feet
    ctx.fillStyle = '#C45B43';
    ctx.beginPath();
    ctx.ellipse(2 + stepSwing, -18, 9, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(2 - stepSwing, 18, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tail
    ctx.fillStyle = '#DC7558';
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.quadraticCurveTo(-36, -6 + tailWag * 0.5, -52, tailWag);
    ctx.quadraticCurveTo(-36, 12 + tailWag * 0.5, -14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.beginPath();
    ctx.ellipse(-2, 0, 26, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Back stripes
    ctx.fillStyle = '#B35339';
    for (const sx of [-16, -4, 8]) {
      ctx.beginPath();
      ctx.ellipse(sx, 0, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Head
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
  } else if (dino.species === 'brachio') {
    // 4 sturdy legs
    ctx.fillStyle = '#629179';
    for (const [lx, ly, ph] of [[12, -16, 1], [-14, -16, -1], [12, 16, -1], [-14, 16, 1]]) {
      ctx.beginPath();
      ctx.arc(lx + stepSwing * ph * 0.6, ly, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Tail
    ctx.fillStyle = '#7CAE95';
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.quadraticCurveTo(-40, tailWag * 0.4, -56, tailWag);
    ctx.quadraticCurveTo(-38, 10, -18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Large rounded body
    ctx.beginPath();
    ctx.ellipse(-4, 0, 28, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Warm spots
    ctx.fillStyle = '#517E68';
    for (const [sx, sy] of [[-12, -6], [-2, 8], [8, -8]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Long graceful neck reaching forward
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
    // Iconic scalloped frill shield
    ctx.fillStyle = '#DC7558';
    ctx.beginPath();
    ctx.ellipse(18, 0, 14, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Head + 3 ivory horns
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
  } else if (dino.species === 'ankylo') {
    // Tail club!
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

    // Armored shell body
    ctx.fillStyle = '#9B89C0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E8D9C5';
    for (const [sx, sy] of [[-12, -11], [2, -12], [-12, 11], [2, 12], [-4, 0], [10, 0]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Cute blunt head
    ctx.fillStyle = '#9B89C0';
    ctx.beginPath();
    ctx.ellipse(27, 0, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEye(31, -4.5, 2.6);
    drawEye(31, 4.5, 2.6);
  } else if (dino.species === 'spino') {
    // Swimming ripple tail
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
    // Iconic terracotta/gold dorsal sail running down the spine!
    ctx.fillStyle = '#DC7558';
    ctx.beginPath();
    ctx.roundRect(-20, -6, 36, 12, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2C14E';
    for (let sx = -13; sx <= 10; sx += 11) {
      ctx.beginPath();
      ctx.arc(sx, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Long snout head
    ctx.fillStyle = '#6798C1';
    ctx.beginPath();
    ctx.roundRect(18, -10, 32, 20, 9);
    ctx.fill();
    ctx.stroke();
    drawEye(29, -5.2, 2.7);
    drawEye(29, 5.2, 2.7);
  } else {
    // Soaring Pteranodon wings flapping gracefully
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

    // Body, crest & golden beak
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
    // Rear head crest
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

  // Floating gentle Zzz when sleeping at night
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
