import { INK, roundRectPath } from './uiKit';
import { sharedSpriteCache } from './spriteCache';

export const POK_PALETTE = {
  linen: '#F5EDE0',
  paper: '#FBF7F0',
  cream: '#FFFDF7',
  woodLight: '#ECD0A8',
  woodMid: '#DEB683',
  woodDark: '#C39058',
  walnut: '#9A693E',
  walnutDeep: '#6D4626',
  ink: '#3C312B',
  inkSoft: '#6E5E53',
  terracotta: '#DC7558',
  terracottaDark: '#B35339',
  ochre: '#F2C14E',
  ochreDark: '#CC9729',
  sage: '#7CAE95',
  sageDark: '#517E68',
  slateBlue: '#6798C1',
  slateBlueDark: '#477296',
  rose: '#D97278',
  roseDark: '#B14F55',
  lavender: '#9B89C0',
  lavenderDark: '#75639B',
  brass: '#DFB150',
  brassDark: '#A87C26',
  feltCream: '#EFE6D5',
  feltSage: '#BDD7C8',
  feltRose: '#EFC9CB',
  feltBlue: '#C4D9EA',
  feltYellow: '#F8E3AB',
} as const;

export type RoomMood = 'morning' | 'sunset' | 'night';

const patternCache = new Map<string, CanvasPattern | null>();
const gradientCache = new Map<string, CanvasGradient>();
const shadeCache = new Map<string, string>();

function canUseOffscreenCanvas(): boolean {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

export function adjustHex(hex: string, factor: number): string {
  const key = `${hex}_${factor.toFixed(2)}`;
  const cached = shadeCache.get(key);
  if (cached) return cached;
  if (!hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) return hex;
  const full =
    hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(5, 7), 16) * factor)));
  const out = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  shadeCache.set(key, out);
  return out;
}

function getLinenPattern(ctx: CanvasRenderingContext2D, mood: RoomMood): CanvasPattern | null {
  const key = `linen_${mood}`;
  if (patternCache.has(key)) return patternCache.get(key) ?? null;
  if (!canUseOffscreenCanvas()) return null;

  const off = document.createElement('canvas');
  off.width = 96;
  off.height = 96;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const base =
    mood === 'night' ? '#252E44' : mood === 'sunset' ? '#F2DBC0' : POK_PALETTE.linen;
  const weaveA =
    mood === 'night' ? 'rgba(255,244,214,0.03)' : 'rgba(130,98,66,0.04)';
  const weaveB =
    mood === 'night' ? 'rgba(16,22,36,0.07)' : 'rgba(255,253,247,0.11)';

  octx.fillStyle = base;
  octx.fillRect(0, 0, 96, 96);

  octx.fillStyle = weaveA;
  for (let y = 0; y < 96; y += 6) {
    octx.fillRect(0, y, 96, 1);
  }
  for (let x = 0; x < 96; x += 10) {
    octx.fillRect(x, 0, 1, 96);
  }
  // Subtle watercolor paper flecks
  octx.fillStyle = weaveB;
  for (let i = 0; i < 65; i++) {
    const px = (i * 37) % 96;
    const py = (i * 23) % 96;
    octx.fillRect(px, py, 2 + (i % 2), 1 + (i % 2));
  }

  const pat = ctx.createPattern(off, 'repeat');
  patternCache.set(key, pat);
  return pat;
}

export function fillLinenBackdrop(
  ctx: CanvasRenderingContext2D,
  bounds: { left: number; top: number; width: number; height: number },
  mood: RoomMood = 'morning'
): void {
  const pat = getLinenPattern(ctx, mood);
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
  } else {
    ctx.fillStyle =
      mood === 'night' ? '#252E44' : mood === 'sunset' ? '#F2DBC0' : POK_PALETTE.linen;
    ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
  }

  const gradKey = `wash_${mood}_${Math.round(bounds.top)}_${Math.round(bounds.height)}`;
  let g = gradientCache.get(gradKey);
  if (!g) {
    if (gradientCache.size > 32) gradientCache.clear();
    g = ctx.createLinearGradient(0, bounds.top, 0, bounds.top + bounds.height);
    if (mood === 'night') {
      g.addColorStop(0, 'rgba(18, 25, 45, 0.36)');
      g.addColorStop(0.55, 'rgba(42, 51, 72, 0.04)');
      g.addColorStop(1, 'rgba(16, 20, 32, 0.45)');
    } else if (mood === 'sunset') {
      g.addColorStop(0, 'rgba(242, 193, 78, 0.2)');
      g.addColorStop(0.5, 'rgba(224, 122, 95, 0.09)');
      g.addColorStop(1, 'rgba(154, 105, 62, 0.16)');
    } else {
      g.addColorStop(0, 'rgba(255, 253, 245, 0.46)');
      g.addColorStop(0.55, 'rgba(245, 237, 224, 0.02)');
      g.addColorStop(1, 'rgba(195, 144, 88, 0.16)');
    }
    gradientCache.set(gradKey, g);
  }
  ctx.fillStyle = g;
  ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
}

export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.2
): void {
  ctx.save();
  ctx.fillStyle = `rgba(52, 38, 28, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(4, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export interface WoodPanelOpts {
  fill?: string;
  grainColor?: string;
  borderColor?: string;
  borderWidth?: number;
  shadowOffset?: number;
  depth?: number;
  verticalGrain?: boolean;
  screws?: boolean;
  grainSeed?: number;
}

/**
 * 2.5D handcrafted wooden panel with soft contact shadow, darker extruded front thickness lip,
 * multi-stop gouache vertical gradient, organic grain lines, top bevel highlight, and zero clipping.
 */
export function drawWoodPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 18,
  opts?: WoodPanelOpts
): void {
  const fill = opts?.fill ?? POK_PALETTE.woodMid;
  const grainColor = opts?.grainColor ?? 'rgba(104, 66, 34, 0.12)';
  const borderColor = opts?.borderColor ?? POK_PALETTE.ink;
  const borderWidth = opts?.borderWidth ?? 2.6;
  const shadowOffset = opts?.shadowOffset ?? 5;
  const depth = opts?.depth ?? (shadowOffset > 0 ? Math.min(7, Math.max(2, Math.round(shadowOffset * 0.85))) : 0);
  const seed = opts?.grainSeed ?? 1;

  ctx.save();
  // Ambient soft drop shadow
  if (shadowOffset > 0) {
    ctx.fillStyle = 'rgba(54, 38, 26, 0.16)';
    roundRectPath(ctx, x + 1, y + shadowOffset + depth * 0.65, w, h, r);
    ctx.fill();
  }

  // Extruded 2.5D wooden front edge lip
  if (depth > 0) {
    ctx.fillStyle = adjustHex(fill, 0.78);
    roundRectPath(ctx, x, y + depth, w, h, r);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;
    roundRectPath(ctx, x, y + depth, w, h, r);
    ctx.stroke();
  }

  // Multi-stop gouache top face gradient
  if (w > 4 && h > 4 && fill.startsWith('#')) {
    const faceG = ctx.createLinearGradient(x, y, x, y + h);
    faceG.addColorStop(0, adjustHex(fill, 1.07));
    faceG.addColorStop(0.55, fill);
    faceG.addColorStop(1, adjustHex(fill, 0.92));
    ctx.fillStyle = faceG;
  } else {
    ctx.fillStyle = fill;
  }
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  // Hand-drawn organic wood grain lines strictly inside panel margins (batched into 1 stroke!)
  if (w >= 38 && h >= 22) {
    ctx.strokeStyle = grainColor;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    const padX = Math.min(r * 0.55 + 4, w * 0.13);
    const padY = Math.min(r * 0.55 + 4, h * 0.13);
    ctx.beginPath();
    if (opts?.verticalGrain) {
      const count = Math.max(2, Math.min(9, Math.floor(w / 28)));
      for (let i = 1; i <= count; i++) {
        const gx = x + padX + ((w - padX * 2) * i) / (count + 1);
        const wave = Math.sin(i * 1.9 + seed) * Math.min(4, w * 0.045);
        ctx.moveTo(gx, y + padY);
        ctx.bezierCurveTo(
          gx + wave,
          y + h * 0.34,
          gx - wave,
          y + h * 0.68,
          gx,
          y + h - padY
        );
      }
    } else {
      const count = Math.max(2, Math.min(8, Math.floor(h / 26)));
      for (let i = 1; i <= count; i++) {
        const gy = y + padY + ((h - padY * 2) * i) / (count + 1);
        const wave = Math.sin(i * 2.1 + seed) * Math.min(4, h * 0.055);
        ctx.moveTo(x + padX, gy);
        ctx.bezierCurveTo(
          x + w * 0.32,
          gy + wave,
          x + w * 0.68,
          gy - wave,
          x + w - padX,
          gy
        );
      }
    }
    ctx.stroke();
  }

  // Glossy top-edge chamfer highlight
  if (w > 16 && h > 10) {
    ctx.strokeStyle = 'rgba(255, 252, 244, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.max(6, r * 0.75), y + 2.8);
    ctx.lineTo(x + w - Math.max(6, r * 0.75), y + 2.8);
    ctx.stroke();
  }

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = borderWidth;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();

  if (opts?.screws) {
    const inset = Math.max(12, Math.min(20, Math.min(w, h) * 0.12));
    drawBrassScrew(ctx, x + inset, y + inset, 6);
    drawBrassScrew(ctx, x + w - inset, y + inset, 6);
    drawBrassScrew(ctx, x + inset, y + h - inset, 6);
    drawBrassScrew(ctx, x + w - inset, y + h - inset, 6);
  }
  ctx.restore();
}

function drawGlossySphereVector(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  material: 'glass' | 'steel' | 'rubber' | 'wood'
): void {
  ctx.save();
  // Soft floor/board drop shadow
  ctx.fillStyle = 'rgba(48, 34, 24, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.14, cy + r * 0.24, r * 0.96, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(
    cx - r * 0.34,
    cy - r * 0.36,
    r * 0.08,
    cx,
    cy,
    r
  );
  if (material === 'steel') {
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.28, '#C9D3DC');
    g.addColorStop(0.7, '#707F8C');
    g.addColorStop(1, '#44505B');
  } else if (material === 'glass') {
    g.addColorStop(0, '#FFFDF9');
    g.addColorStop(0.22, adjustHex(color, 1.24));
    g.addColorStop(0.72, color);
    g.addColorStop(1, adjustHex(color, 0.68));
  } else {
    g.addColorStop(0, adjustHex(color, 1.18));
    g.addColorStop(0.55, color);
    g.addColorStop(1, adjustHex(color, 0.78));
  }

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Glass internal ribbon swirl
  if (material === 'glass') {
    ctx.strokeStyle = 'rgba(255, 253, 247, 0.5)';
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx + r * 0.06, cy + r * 0.08, r * 0.52, -0.5, 1.65);
    ctx.stroke();
  }

  // Rim bounce light at bottom-right
  ctx.strokeStyle = 'rgba(255, 252, 240, 0.32)';
  ctx.lineWidth = Math.max(1.4, r * 0.1);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.82, 0.35 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Crisp specular glint top-left
  ctx.fillStyle = material === 'rubber' ? 'rgba(255,253,247,0.45)' : 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.32, cy - r * 0.34, r * 0.28, r * 0.18, -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = POK_PALETTE.ink;
  ctx.lineWidth = Math.max(2, r * 0.15);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawGlossySphere(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  material: 'glass' | 'steel' | 'rubber' | 'wood' = 'glass'
): void {
  const spriteR = Math.max(2, Math.round(r));
  const half = Math.ceil(spriteR * 1.25 + 3);
  const size = half * 2;
  const key = `sphere_${spriteR}_${color}_${material}`;
  const sprite = sharedSpriteCache.getOrBake(key, size, size, 2, (octx) => {
    drawGlossySphereVector(octx, half, half, spriteR, color, material);
  });
  if (sprite) {
    const ratio = r / spriteR;
    const dh = half * ratio;
    ctx.drawImage(sprite, cx - dh, cy - dh, dh * 2, dh * 2);
    return;
  }
  drawGlossySphereVector(ctx, cx, cy, r, color, material);
}

export function drawWoodBlockShape(
  ctx: CanvasRenderingContext2D,
  shape: 'rect' | 'triangle' | 'circle' | 'arch' | 'pillar',
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
  rotation = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (rotation) ctx.rotate(rotation);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = POK_PALETTE.ink;
  ctx.lineWidth = 2.6;

  if (shape === 'circle') {
    drawGlossySphere(ctx, 0, 0, Math.min(w, h) * 0.5, fill, 'rubber');
  } else if (shape === 'triangle') {
    // Matches Matter.Bodies.fromVertices exact centroid-centered triangle (0,-h*0.67) to (±w/2, h*0.33)
    const topY = -h * 0.667;
    const botY = h * 0.333;
    const g = ctx.createLinearGradient(0, topY, 0, botY);
    g.addColorStop(0, adjustHex(fill, 1.1));
    g.addColorStop(1, adjustHex(fill, 0.86));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(w * 0.5, botY);
    ctx.lineTo(-w * 0.5, botY);
    ctx.closePath();
    ctx.fill();

    // Inner wood chamfer highlight
    ctx.strokeStyle = 'rgba(255,252,244,0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, botY - 8);
    ctx.lineTo(0, topY + 12);
    ctx.stroke();

    ctx.strokeStyle = POK_PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(w * 0.5, botY);
    ctx.lineTo(-w * 0.5, botY);
    ctx.closePath();
    ctx.stroke();
  } else if (shape === 'arch') {
    // Fits exact w x h bounding box matching the compound Matter.js arch body!
    const hw = w * 0.5;
    const hh = h * 0.5;
    const innerW = w * 0.44;
    const topBarH = h * 0.34;
    const g = ctx.createLinearGradient(0, -hh, 0, hh);
    g.addColorStop(0, adjustHex(fill, 1.09));
    g.addColorStop(1, adjustHex(fill, 0.86));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-hw, hh);
    ctx.lineTo(-hw, -hh + 10);
    ctx.quadraticCurveTo(-hw, -hh, -hw + 10, -hh);
    ctx.lineTo(hw - 10, -hh);
    ctx.quadraticCurveTo(hw, -hh, hw, -hh + 10);
    ctx.lineTo(hw, hh);
    ctx.lineTo(innerW * 0.5, hh);
    ctx.lineTo(innerW * 0.5, -hh + topBarH + 8);
    ctx.quadraticCurveTo(0, -hh + topBarH - 6, -innerW * 0.5, -hh + topBarH + 8);
    ctx.lineTo(-innerW * 0.5, hh);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,252,244,0.38)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-hw + 12, -hh + 4);
    ctx.lineTo(hw - 12, -hh + 4);
    ctx.stroke();
  } else {
    drawWoodPanel(
      ctx,
      -w * 0.5,
      -h * 0.5,
      w,
      h,
      shape === 'pillar' ? Math.min(w, h) * 0.28 : 9,
      {
        fill,
        shadowOffset: 0,
        depth: 0,
        borderWidth: 2.6,
        verticalGrain: h > w,
      }
    );
  }
  ctx.restore();
}

export function drawBrassScrew(ctx: CanvasRenderingContext2D, x: number, y: number, r = 6): void {
  const spriteR = Math.max(2, Math.round(r));
  const half = spriteR + 3;
  const size = half * 2;
  const sprite = sharedSpriteCache.getOrBake(`screw_${spriteR}`, size, size, 2, (octx) => {
    const g = octx.createRadialGradient(
      half - spriteR * 0.3,
      half - spriteR * 0.3,
      spriteR * 0.1,
      half,
      half,
      spriteR
    );
    g.addColorStop(0, '#FBE29D');
    g.addColorStop(0.55, POK_PALETTE.brass);
    g.addColorStop(1, POK_PALETTE.brassDark);
    octx.fillStyle = g;
    octx.strokeStyle = POK_PALETTE.ink;
    octx.lineWidth = 1.7;
    octx.beginPath();
    octx.arc(half, half, spriteR, 0, Math.PI * 2);
    octx.fill();
    octx.stroke();

    octx.strokeStyle = POK_PALETTE.walnutDeep;
    octx.lineWidth = 1.6;
    octx.beginPath();
    octx.moveTo(half - spriteR * 0.52, half - spriteR * 0.28);
    octx.lineTo(half + spriteR * 0.52, half + spriteR * 0.28);
    octx.stroke();
  });
  if (sprite) {
    const ratio = r / spriteR;
    const dh = half * ratio;
    ctx.drawImage(sprite, x - dh, y - dh, dh * 2, dh * 2);
    return;
  }
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#FBE29D');
  g.addColorStop(0.55, POK_PALETTE.brass);
  g.addColorStop(1, POK_PALETTE.brassDark);
  ctx.fillStyle = g;
  ctx.strokeStyle = POK_PALETTE.ink;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = POK_PALETTE.walnutDeep;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.52, y - r * 0.28);
  ctx.lineTo(x + r * 0.52, y + r * 0.28);
  ctx.stroke();
  ctx.restore();
}

export function drawFeltPatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stitchColor = 'rgba(60, 49, 43, 0.25)'
): void {
  ctx.save();
  // Recessed soft shadow beneath felt pad
  ctx.fillStyle = 'rgba(60, 49, 43, 0.12)';
  roundRectPath(ctx, x, y + 3, w, h, r);
  ctx.fill();

  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, adjustHex(fill, 1.03));
  g.addColorStop(1, adjustHex(fill, 0.95));
  ctx.fillStyle = g;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  ctx.strokeStyle = POK_PALETTE.ink;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();

  ctx.strokeStyle = stitchColor;
  ctx.lineWidth = 1.7;
  ctx.setLineDash([5, 5]);
  roundRectPath(
    ctx,
    x + 6,
    y + 6,
    Math.max(4, w - 12),
    Math.max(4, h - 12),
    Math.max(3, r - 5)
  );
  ctx.stroke();
  ctx.restore();
}

export interface CharacterState {
  time?: number;
  blink?: boolean;
  mouthOpen?: number;
  chewPhase?: number;
  happy?: boolean;
  facing?: 1 | -1;
}

export function drawMontessoriCharacter(
  ctx: CanvasRenderingContext2D,
  kind: 'bibo' | 'bear' | 'cat' | 'child',
  cx: number,
  cy: number,
  size: number,
  state?: CharacterState
): void {
  const t = state?.time ?? 0;
  const mouthOpen = Math.max(0, Math.min(1, state?.mouthOpen ?? 0));
  const chew = state?.chewPhase ?? 0;
  const blink = state?.blink ?? (t > 0 && Math.sin(t * 0.9) > 0.985);
  const happy = state?.happy ?? false;
  const facing = state?.facing ?? 1;
  const s = size / 120;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s * facing, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft floor contact shadow
  ctx.fillStyle = 'rgba(54, 38, 26, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 56, 36, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const cheekPuff = chew > 0 ? Math.abs(Math.sin(chew * 12)) * 5 : 0;
  const armWave = Math.sin(t * 3.4) * 0.16 + mouthOpen * 0.45;

  if (kind === 'bibo') {
    const tailG = ctx.createLinearGradient(-56, -4, -14, 34);
    tailG.addColorStop(0, POK_PALETTE.sageDark);
    tailG.addColorStop(1, POK_PALETTE.sage);
    ctx.fillStyle = tailG;
    ctx.beginPath();
    ctx.moveTo(-20, 18);
    ctx.quadraticCurveTo(-56, 12, -58, -8);
    ctx.quadraticCurveTo(-40, 34, -10, 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft ochre back crests
    for (const [bx, by] of [[-12, -46], [-27, -33], [-36, -13]]) {
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Little feet
    ctx.fillStyle = POK_PALETTE.sageDark;
    roundRectPath(ctx, -20, 42, 18, 14, 7);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 8, 42, 18, 14, 7);
    ctx.fill();
    ctx.stroke();

    // Gouache shaded body
    const bodyG = ctx.createRadialGradient(-10, 10, 6, 0, 24, 38);
    bodyG.addColorStop(0, '#9AD0B4');
    bodyG.addColorStop(0.65, POK_PALETTE.sage);
    bodyG.addColorStop(1, POK_PALETTE.sageDark);
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.ellipse(-2, 24, 31, 30, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ECF5EE';
    ctx.beginPath();
    ctx.ellipse(9, 28, 16, 20, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Waving tiny hand
    ctx.save();
    ctx.translate(22, 18);
    ctx.rotate(-0.4 - armWave);
    ctx.fillStyle = POK_PALETTE.sage;
    ctx.beginPath();
    ctx.ellipse(10, 0, 12, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Gouache shaded head
    const headG = ctx.createRadialGradient(-6, -32, 6, 6, -16, 42);
    headG.addColorStop(0, '#A6D7BE');
    headG.addColorStop(0.65, POK_PALETTE.sage);
    headG.addColorStop(1, POK_PALETTE.sageDark);
    ctx.fillStyle = headG;
    ctx.beginPath();
    ctx.ellipse(6, -16, 37 + cheekPuff * 0.4, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (blink || happy) {
      ctx.beginPath();
      ctx.arc(14, -22, 6.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(14, -22, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(15.8, -23.8, 2, 0, Math.PI * 2);
      ctx.arc(12.2, -20.2, 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(220,117,88,0.44)';
    ctx.beginPath();
    ctx.ellipse(-1 - cheekPuff * 0.2, -10, 7.5 + cheekPuff * 0.5, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMouth(ctx, 20, -6, mouthOpen, chew, 11);
  } else if (kind === 'bear') {
    const furG = ctx.createRadialGradient(-12, -30, 8, 0, -14, 48);
    furG.addColorStop(0, '#D4A578');
    furG.addColorStop(0.65, '#B27C50');
    furG.addColorStop(1, '#8A5A35');

    ctx.fillStyle = '#99643C';
    ctx.beginPath();
    ctx.arc(-28, -40, 14, 0, Math.PI * 2);
    ctx.arc(28, -40, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E6C29D';
    ctx.beginPath();
    ctx.arc(-28, -40, 7, 0, Math.PI * 2);
    ctx.arc(28, -40, 7, 0, Math.PI * 2);
    ctx.fill();

    // Little arms
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 28, 18);
      ctx.rotate(dir * (-0.35 - armWave));
      ctx.fillStyle = '#A67247';
      ctx.beginPath();
      ctx.ellipse(dir * 10, 0, 12, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = furG;
    ctx.beginPath();
    ctx.ellipse(0, 28, 34, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = POK_PALETTE.feltCream;
    roundRectPath(ctx, -20, 10, 40, 40, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = furG;
    ctx.beginPath();
    ctx.ellipse(0, -14, 38 + cheekPuff * 0.5, 33, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F4DFC4';
    ctx.beginPath();
    ctx.ellipse(0, -2, 19, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    drawPairEyes(ctx, -14, 14, -20, blink, happy);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, -7, 6.2, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,253,247,0.45)';
    ctx.beginPath();
    ctx.ellipse(-2, -8.5, 2.2, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(217,114,120,0.4)';
    ctx.beginPath();
    ctx.ellipse(-22, -6, 6.8 + cheekPuff * 0.4, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(22, -6, 6.8 + cheekPuff * 0.4, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMouth(ctx, 0, 4, mouthOpen, chew, 10);
  } else if (kind === 'cat') {
    const catG = ctx.createRadialGradient(-10, -28, 6, 0, -14, 44);
    catG.addColorStop(0, '#F5C49E');
    catG.addColorStop(0.65, '#E49B6B');
    catG.addColorStop(1, '#C5764A');

    ctx.fillStyle = POK_PALETTE.terracotta;
    ctx.beginPath();
    ctx.moveTo(-28, -28);
    ctx.lineTo(-34, -56);
    ctx.lineTo(-8, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(28, -28);
    ctx.lineTo(34, -56);
    ctx.lineTo(8, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner pink ears
    ctx.fillStyle = POK_PALETTE.feltRose;
    ctx.beginPath();
    ctx.moveTo(-26, -34);
    ctx.lineTo(-29, -49);
    ctx.lineTo(-14, -40);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(26, -34);
    ctx.lineTo(29, -49);
    ctx.lineTo(14, -40);
    ctx.closePath();
    ctx.fill();

    // Little paws
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 26, 20);
      ctx.rotate(dir * (-0.3 - armWave));
      ctx.fillStyle = '#E49B6B';
      ctx.beginPath();
      ctx.ellipse(dir * 9, 0, 11, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = catG;
    ctx.beginPath();
    ctx.ellipse(0, 28, 30, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = POK_PALETTE.slateBlue;
    roundRectPath(ctx, -22, 8, 44, 13, 6.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = catG;
    ctx.beginPath();
    ctx.ellipse(0, -14, 36 + cheekPuff * 0.5, 31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawPairEyes(ctx, -14, 14, -20, blink, happy);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -7);
    ctx.lineTo(-42, -10);
    ctx.moveTo(-22, -2);
    ctx.lineTo(-39, 2);
    ctx.moveTo(22, -7);
    ctx.lineTo(42, -10);
    ctx.moveTo(22, -2);
    ctx.lineTo(39, 2);
    ctx.stroke();
    ctx.lineWidth = 3;

    ctx.fillStyle = POK_PALETTE.rose;
    ctx.beginPath();
    ctx.arc(0, -8, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(217,114,120,0.36)';
    ctx.beginPath();
    ctx.ellipse(-20, -6, 6.2 + cheekPuff * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(20, -6, 6.2 + cheekPuff * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMouth(ctx, 0, 2, mouthOpen, chew, 9);
  } else {
    ctx.fillStyle = POK_PALETTE.slateBlue;
    ctx.beginPath();
    ctx.ellipse(0, 28, 28, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2C9A0';
    ctx.beginPath();
    ctx.arc(0, -16, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5B4030';
    ctx.beginPath();
    ctx.arc(0, -24, 30, Math.PI * 0.95, Math.PI * 2.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawPairEyes(ctx, -11, 11, -18, blink, happy);
    drawMouth(ctx, 0, -4, mouthOpen, chew, 8);
  }

  ctx.restore();
}

function drawPairEyes(
  ctx: CanvasRenderingContext2D,
  lx: number,
  rx: number,
  y: number,
  blink: boolean,
  happy: boolean
): void {
  if (blink || happy) {
    ctx.beginPath();
    ctx.arc(lx, y + 2, 5.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, y + 2, 5.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(lx, y, 4.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(rx, y, 4.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFDF7';
  for (const [ex, ey, er] of [
    [lx + 1.6, y - 1.6, 1.8],
    [rx + 1.6, y - 1.6, 1.8],
    [lx - 1.3, y + 1.4, 0.9],
    [rx - 1.3, y + 1.4, 0.9],
  ]) {
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMouth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  mouthOpen: number,
  chew: number,
  width: number
): void {
  if (mouthOpen > 0.12) {
    ctx.fillStyle = '#82343A';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, width * (0.58 + mouthOpen * 0.35), 4 + mouthOpen * 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E88B8F';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 5 + mouthOpen * 6, width * 0.36, 3 + mouthOpen * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (chew > 0) {
    const wob = Math.sin(chew * 14) * 3;
    ctx.beginPath();
    ctx.moveTo(cx - width * 0.6, cy + wob * 0.3);
    ctx.quadraticCurveTo(cx, cy + 4 - wob, cx + width * 0.6, cy - wob * 0.3);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy - 2, width * 0.72, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

export type FoodArtId =
  | 'carrot'
  | 'tomato'
  | 'avocado'
  | 'egg'
  | 'rice'
  | 'fish'
  | 'banana'
  | 'berry';

/**
 * Distinct 2.5D illustrated wooden-toy foods (both whole & chopped/cracked states).
 */
export function drawDetailedFood(
  ctx: CanvasRenderingContext2D,
  id: FoodArtId,
  cx: number,
  cy: number,
  scale = 1,
  cuts = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft contact shadow
  ctx.fillStyle = 'rgba(54, 38, 26, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 18, cuts > 0 ? 34 : 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (cuts > 0) {
    if (id === 'egg') {
      // Fried sunny-side-up egg!
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.moveTo(-28, 2);
      ctx.bezierCurveTo(-30, -18, -8, -22, 6, -16);
      ctx.bezierCurveTo(26, -18, 34, 4, 22, 16);
      ctx.bezierCurveTo(6, 26, -24, 22, -28, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGlossySphere(ctx, 2, 0, 11.5, '#F4B63A', 'rubber');
      ctx.restore();
      return;
    }
    const count = Math.min(3, cuts + 1);
    for (let i = 0; i < count; i++) {
      const px = (i - (count - 1) * 0.5) * 28;
      if (id === 'carrot') {
        ctx.fillStyle = '#E67A47';
        ctx.beginPath();
        ctx.ellipse(px, 2, 13, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F7B079';
        ctx.beginPath();
        ctx.ellipse(px, 1, 7, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'tomato') {
        ctx.fillStyle = '#DC554D';
        ctx.beginPath();
        ctx.ellipse(px, 2, 14, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F3948B';
        ctx.beginPath();
        ctx.arc(px - 4, 0, 4, 0, Math.PI * 2);
        ctx.arc(px + 4, 3, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FCE69B';
        ctx.beginPath();
        ctx.arc(px - 4, 0, 1.3, 0, Math.PI * 2);
        ctx.arc(px + 4, 3, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'avocado') {
        ctx.fillStyle = '#537E5D';
        ctx.beginPath();
        ctx.arc(px, 4, 14, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#C9DC95';
        ctx.beginPath();
        ctx.arc(px, 4, 10, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
      } else if (id === 'fish') {
        ctx.fillStyle = '#E39A8B';
        roundRectPath(ctx, px - 12, -10, 24, 22, 8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,253,247,0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - 8, -2);
        ctx.lineTo(px + 8, -2);
        ctx.moveTo(px - 8, 5);
        ctx.lineTo(px + 8, 5);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
      } else if (id === 'banana') {
        ctx.fillStyle = '#EFC851';
        ctx.beginPath();
        ctx.ellipse(px, 2, 13, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FAF0CB';
        ctx.beginPath();
        ctx.ellipse(px, 1, 9.5, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'berry') {
        ctx.fillStyle = '#DC5B6D';
        ctx.beginPath();
        ctx.ellipse(px, 2, 12, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F7BCC4';
        ctx.beginPath();
        ctx.ellipse(px, 3, 6, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.ellipse(px, 2, 12, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  // Whole foods with 2.5D shading & distinct silhouettes
  switch (id) {
    case 'carrot': {
      // Leafy green stems
      ctx.fillStyle = POK_PALETTE.sageDark;
      ctx.beginPath();
      ctx.ellipse(22, -16, 12, 5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(26, -8, 12, 5, 0.15, 0, Math.PI * 2);
      ctx.ellipse(16, -21, 10, 4.5, -1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const g = ctx.createLinearGradient(-22, 16, 20, -14);
      g.addColorStop(0, '#D46134');
      g.addColorStop(0.55, '#EC834B');
      g.addColorStop(1, '#F6A970');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-26, 16);
      ctx.quadraticCurveTo(8, -22, 22, -10);
      ctx.quadraticCurveTo(28, 6, -26, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Carrot horizontal ridges
      ctx.strokeStyle = 'rgba(130, 56, 24, 0.42)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.lineTo(-1, 10);
      ctx.moveTo(4, -5);
      ctx.lineTo(10, 2);
      ctx.stroke();
      break;
    }
    case 'tomato': {
      drawGlossySphere(ctx, 0, 2, 20, '#DC554D', 'rubber');
      // 5-point green calyx star
      ctx.fillStyle = POK_PALETTE.sageDark;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * 11, -14 + Math.sin(a) * 5);
        const b = a + Math.PI / 5;
        ctx.lineTo(Math.cos(b) * 4, -14 + Math.sin(b) * 2.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'avocado': {
      ctx.fillStyle = '#4B7254';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.bezierCurveTo(20, -20, 24, 18, 0, 22);
      ctx.bezierCurveTo(-24, 18, -20, -20, 0, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C8DC8F';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(15, -14, 18, 14, 0, 17);
      ctx.bezierCurveTo(-18, 14, -15, -14, 0, -18);
      ctx.closePath();
      ctx.fill();
      drawGlossySphere(ctx, 0, 6, 9, '#8D5B34', 'wood');
      break;
    }
    case 'egg': {
      const g = ctx.createRadialGradient(-5, -8, 3, 0, 0, 24);
      g.addColorStop(0, '#FFFDF7');
      g.addColorStop(0.65, '#F4E4C4');
      g.addColorStop(1, '#DBC39A');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.bezierCurveTo(16, -20, 19, 10, 0, 19);
      ctx.bezierCurveTo(-19, 10, -16, -20, 0, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(-6, -8, 4.5, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rice': {
      // Fluffy rice mound with sesame seeds inside a cobalt-rimmed ceramic bowl
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.ellipse(0, -2, 22, 13, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sesame seeds
      ctx.fillStyle = POK_PALETTE.walnutDeep;
      for (const [sx, sy] of [[-8, -6], [2, -9], [10, -4], [-2, -2]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Small wooden chopsticks leaning on top
      ctx.strokeStyle = POK_PALETTE.walnut;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, -4);
      ctx.lineTo(22, -16);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      // Ceramic bowl
      const bg = ctx.createLinearGradient(0, -2, 0, 19);
      bg.addColorStop(0, POK_PALETTE.slateBlue);
      bg.addColorStop(1, POK_PALETTE.slateBlueDark);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, -2, 22, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-18, 5);
      ctx.lineTo(18, 5);
      ctx.stroke();
      break;
    }
    case 'fish': {
      // Tail fin
      ctx.fillStyle = '#5386B0';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(32, -13);
      ctx.lineTo(30, 0);
      ctx.lineTo(32, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dorsal fin
      ctx.beginPath();
      ctx.moveTo(-6, -12);
      ctx.quadraticCurveTo(4, -22, 12, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Silver-blue shaded body
      const fg = ctx.createLinearGradient(0, -14, 0, 14);
      fg.addColorStop(0, '#5E93BE');
      fg.addColorStop(0.55, '#8EBAD9');
      fg.addColorStop(1, '#E7F1F7');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Gill curve & scales
      ctx.strokeStyle = 'rgba(60,49,43,0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-8, 0, 7, -0.7, 0.7);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-15, -3, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-14.2, -4, 1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'banana': {
      const bg = ctx.createLinearGradient(-22, -10, 22, 18);
      bg.addColorStop(0, '#FCE07A');
      bg.addColorStop(0.55, '#F2C14E');
      bg.addColorStop(1, '#DDA232');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.quadraticCurveTo(-2, 28, 27, -6);
      ctx.quadraticCurveTo(22, 2, 10, 4);
      ctx.quadraticCurveTo(-6, 5, -18, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Subtle curved inner highlight ridge
      ctx.strokeStyle = '#FFF0AF';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-18, -6);
      ctx.quadraticCurveTo(-1, 14, 19, -2);
      ctx.stroke();
      // Brown stem tip
      ctx.fillStyle = POK_PALETTE.walnutDeep;
      ctx.fillRect(-29, -15, 7, 6);
      ctx.fillRect(24, -9, 5, 5);
      break;
    }
    case 'berry': {
      const sg = ctx.createRadialGradient(-6, -6, 3, 0, 2, 24);
      sg.addColorStop(0, '#F08390');
      sg.addColorStop(0.55, '#D84E61');
      sg.addColorStop(1, '#A53445');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.bezierCurveTo(-22, 8, -22, -16, 0, -14);
      ctx.bezierCurveTo(22, -16, 22, 8, 0, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tiny golden seeds
      ctx.fillStyle = '#F8DF8A';
      for (const [sx, sy] of [[-7, -2], [0, 3], [7, -2], [-4, 9], [4, 9]]) {
        ctx.beginPath();
        ctx.ellipse(sx, sy, 1.6, 2.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Leafy green cap
      ctx.fillStyle = POK_PALETTE.sageDark;
      ctx.beginPath();
      ctx.ellipse(-7, -14, 7, 4, -0.35, 0, Math.PI * 2);
      ctx.ellipse(7, -14, 7, 4, 0.35, 0, Math.PI * 2);
      ctx.ellipse(0, -16, 5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

/**
 * Handcrafted wooden toy illustrations for all Vietnamese letters & word puzzles.
 */
export function drawVocabIllustration(
  ctx: CanvasRenderingContext2D,
  artKey: string,
  cx: number,
  cy: number,
  size: number,
  time = 0
): void {
  const s = size / 100;
  const bob = Math.sin(time * 2.2) * 2;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (artKey) {
    case 'boy':
    case 'baby':
    case 'dad':
    case 'mom':
    case 'grandpa':
    case 'grandma': {
      const shirt =
        artKey === 'dad'
          ? POK_PALETTE.slateBlue
          : artKey === 'mom'
            ? POK_PALETTE.rose
            : artKey === 'grandpa'
              ? POK_PALETTE.sageDark
              : artKey === 'grandma'
                ? POK_PALETTE.lavender
                : POK_PALETTE.ochre;
      const hair =
        artKey === 'grandpa' || artKey === 'grandma' ? '#DDD6CC' : '#5B4030';
      ctx.fillStyle = shirt;
      roundRectPath(ctx, -26, 6, 52, 34, 16);
      ctx.fill();
      ctx.stroke();
      const headR = artKey === 'baby' ? 22 : 24;
      ctx.fillStyle = '#F3CAA3';
      ctx.beginPath();
      ctx.arc(0, -10, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hair;
      const ha = Math.PI * 0.14;
      ctx.beginPath();
      ctx.arc(0, -10, headR, Math.PI + ha, Math.PI * 2 - ha);
      ctx.quadraticCurveTo(0, -13, -Math.cos(ha) * headR, -10 - Math.sin(ha) * headR);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawPairEyes(ctx, -9, 9, -7, false, false);
      drawMouth(ctx, 0, 2, 0, 0, 8);
      if (artKey === 'grandpa' || artKey === 'grandma') {
        ctx.strokeStyle = POK_PALETTE.brassDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-9, -7, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(9, -7, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'car':
    case 'firetruck': {
      const bodyColor = artKey === 'firetruck' ? POK_PALETTE.terracotta : POK_PALETTE.ochre;
      drawWoodPanel(ctx, -38, -2, 76, 26, 8, { fill: bodyColor, shadowOffset: 0, depth: 3 });
      drawWoodPanel(ctx, -20, -22, 42, 24, 8, { fill: adjustHex(bodyColor, 1.06), shadowOffset: 0, depth: 2 });
      ctx.fillStyle = POK_PALETTE.feltBlue;
      roundRectPath(ctx, -13, -16, 28, 13, 4);
      ctx.fill();
      ctx.stroke();
      for (const wx of [-22, 22]) {
        ctx.fillStyle = POK_PALETTE.ink;
        ctx.beginPath();
        ctx.arc(wx, 24, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = POK_PALETTE.woodLight;
        ctx.beginPath();
        ctx.arc(wx, 24, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (artKey === 'firetruck') {
        ctx.fillStyle = '#F7C957';
        ctx.beginPath();
        ctx.arc(0, -26, 6, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'train': {
      drawWoodPanel(ctx, -36, -6, 52, 28, 6, { fill: POK_PALETTE.slateBlue, shadowOffset: 0, depth: 2 });
      drawWoodPanel(ctx, 2, -26, 30, 48, 6, { fill: POK_PALETTE.terracotta, shadowOffset: 0, depth: 2 });
      ctx.fillStyle = POK_PALETTE.walnutDeep;
      roundRectPath(ctx, -26, -24, 12, 18, 3);
      ctx.fill();
      ctx.stroke();
      for (const wx of [-22, 2, 22]) {
        drawGlossySphere(ctx, wx, 24, 10, POK_PALETTE.ochre, 'wood');
      }
      break;
    }
    case 'rocket': {
      const rg = ctx.createLinearGradient(-16, 0, 16, 0);
      rg.addColorStop(0, '#FFFFFF');
      rg.addColorStop(0.6, '#F4EBDC');
      rg.addColorStop(1, '#DCD0BC');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(0, -4, 16, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(13, -18);
      ctx.lineTo(-13, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-14, 10);
      ctx.lineTo(-26, 26);
      ctx.lineTo(-10, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, 10);
      ctx.lineTo(26, 26);
      ctx.lineTo(10, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGlossySphere(ctx, 0, -6, 7.5, POK_PALETTE.slateBlue, 'glass');
      break;
    }
    case 'dino':
      drawMontessoriCharacter(ctx, 'bibo', 0, 2, 92, { time });
      break;
    case 'cat':
      drawMontessoriCharacter(ctx, 'cat', 0, 4, 92, { time });
      break;
    case 'teddy':
      drawMontessoriCharacter(ctx, 'bear', 0, 4, 92, { time });
      break;
    case 'puppy': {
      ctx.fillStyle = '#C9965E';
      ctx.beginPath();
      ctx.ellipse(-26, -6, 9, 18, 0.35, 0, Math.PI * 2);
      ctx.ellipse(26, -6, 9, 18, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const dg = ctx.createRadialGradient(-8, -14, 4, 0, -4, 30);
      dg.addColorStop(0, '#F5DEC0');
      dg.addColorStop(1, '#DDA872');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(0, -4, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawPairEyes(ctx, -9, 9, -8, false, false);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0, 3, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = POK_PALETTE.rose;
      ctx.beginPath();
      ctx.ellipse(0, 12, 5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'fish':
      drawDetailedFood(ctx, 'fish', 0, 0, 1.38, 0);
      break;
    case 'chicken': {
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.arc(-4, -28, 7, 0, Math.PI * 2);
      ctx.arc(5, -30, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawGlossySphere(ctx, 0, 0, 25, '#F5DD96', 'rubber');
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(22, -4);
      ctx.lineTo(38, 2);
      ctx.lineTo(22, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(10, -7, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'goat': {
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.ellipse(0, 6, 26, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, -12, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.woodDark;
      ctx.beginPath();
      ctx.moveTo(8, -26);
      ctx.lineTo(4, -38);
      ctx.lineTo(14, -27);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(18, -14, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'house': {
      drawWoodPanel(ctx, -28, -4, 56, 38, 4, { fill: POK_PALETTE.paper, shadowOffset: 0, depth: 2 });
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(-36, -2);
      ctx.lineTo(0, -34);
      ctx.lineTo(36, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawWoodPanel(ctx, -10, 10, 20, 24, 4, { fill: POK_PALETTE.woodDark, shadowOffset: 0, depth: 0 });
      break;
    }
    case 'tree': {
      drawWoodPanel(ctx, -9, 6, 18, 30, 5, { fill: POK_PALETTE.walnut, shadowOffset: 0, depth: 0 });
      drawGlossySphere(ctx, -14, -4, 18, POK_PALETTE.sageDark, 'rubber');
      drawGlossySphere(ctx, 14, -4, 18, POK_PALETTE.sageDark, 'rubber');
      drawGlossySphere(ctx, 0, -18, 20, POK_PALETTE.sage, 'rubber');
      break;
    }
    case 'flower': {
      ctx.strokeStyle = POK_PALETTE.sageDark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 36);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        ctx.fillStyle = i % 2 === 0 ? POK_PALETTE.rose : '#F1A6AA';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, -8 + Math.sin(a) * 16, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawGlossySphere(ctx, 0, -8, 10, POK_PALETTE.ochre, 'rubber');
      break;
    }
    case 'star':
    case 'star_lantern': {
      ctx.fillStyle = artKey === 'star_lantern' ? POK_PALETTE.terracotta : POK_PALETTE.ochre;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 34 : 15;
        const a = (Math.PI * i) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cloud': {
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(-18, 6, 16, 0, Math.PI * 2);
      ctx.arc(0, -6, 22, 0, Math.PI * 2);
      ctx.arc(20, 6, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'boat': {
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(24, 6);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(-34, 8);
      ctx.lineTo(34, 8);
      ctx.lineTo(24, 28);
      ctx.lineTo(-24, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'heart': {
      ctx.fillStyle = POK_PALETTE.rose;
      ctx.beginPath();
      ctx.moveTo(0, 28);
      ctx.bezierCurveTo(-40, 2, -38, -32, 0, -10);
      ctx.bezierCurveTo(38, -32, 40, 2, 0, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bee': {
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.ellipse(-8, -20, 12, 8, -0.5, 0, Math.PI * 2);
      ctx.ellipse(8, -20, 12, 8, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillRect(-8, -16, 6, 32);
      ctx.fillRect(4, -15, 6, 30);
      break;
    }
    case 'frog': {
      ctx.fillStyle = POK_PALETTE.sage;
      ctx.beginPath();
      ctx.ellipse(0, 4, 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-14, -16, 10, 0, Math.PI * 2);
      ctx.arc(14, -16, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawPairEyes(ctx, -14, 14, -16, false, false);
      drawMouth(ctx, 0, 6, 0, 0, 14);
      break;
    }
    case 'avocado':
      drawDetailedFood(ctx, 'avocado', 0, 0, 1.4, 0);
      break;
    case 'rice':
      drawDetailedFood(ctx, 'rice', 0, 2, 1.4, 0);
      break;
    case 'ball':
      drawGlossySphere(ctx, 0, 0, 28, POK_PALETTE.slateBlue, 'glass');
      break;
    case 'teapot': {
      drawGlossySphere(ctx, 0, 6, 22, POK_PALETTE.slateBlue, 'glass');
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(36, -12);
      ctx.lineTo(34, -2);
      ctx.lineTo(20, 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-22, 4, 10, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      drawGlossySphere(ctx, 0, -16, 6, POK_PALETTE.ochre, 'wood');
      break;
    }
    case 'elephant': {
      drawGlossySphere(ctx, -20, -4, 17, '#9EB3C8', 'rubber');
      drawGlossySphere(ctx, 4, -2, 22, '#9EB3C8', 'rubber');
      ctx.beginPath();
      ctx.moveTo(22, -2);
      ctx.quadraticCurveTo(38, 12, 28, 28);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(10, -8, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lion': {
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawPairEyes(ctx, -8, 8, -4, false, false);
      drawMouth(ctx, 0, 6, 0, 0, 8);
      break;
    }
    case 'turtle': {
      ctx.fillStyle = POK_PALETTE.sage;
      ctx.beginPath();
      ctx.ellipse(-6, 4, 24, 18, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#A8CBB7';
      ctx.beginPath();
      ctx.arc(24, 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -26, 4, 48, 10, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'crane': {
      drawWoodPanel(ctx, -30, 8, 52, 20, 6, { fill: POK_PALETTE.ochre, shadowOffset: 0, depth: 2 });
      ctx.lineWidth = 6;
      ctx.strokeStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.moveTo(-10, 8);
      ctx.lineTo(24, -26);
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(24, -26);
      ctx.lineTo(24, 2);
      ctx.stroke();
      break;
    }
    case 'campfire': {
      drawWoodPanel(ctx, -28, 14, 56, 12, 5, { fill: POK_PALETTE.walnut, shadowOffset: 0, depth: 0 });
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(-18, 14);
      ctx.quadraticCurveTo(0, -34, 18, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.moveTo(-10, 14);
      ctx.quadraticCurveTo(0, -14, 10, 14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'boots': {
      drawWoodPanel(ctx, -18, -28, 22, 48, 6, { fill: POK_PALETTE.ochre, shadowOffset: 0, depth: 2 });
      drawWoodPanel(ctx, -18, 10, 42, 18, 8, { fill: POK_PALETTE.ochre, shadowOffset: 0, depth: 2 });
      break;
    }
    case 'footprint': {
      ctx.fillStyle = POK_PALETTE.woodDark;
      ctx.beginPath();
      ctx.ellipse(0, 6, 16, 22, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [tx, ty] of [[-12, -22], [0, -26], [12, -20]]) {
        ctx.beginPath();
        ctx.arc(tx, ty, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'firework': {
      const colors = [POK_PALETTE.terracotta, POK_PALETTE.ochre, POK_PALETTE.slateBlue, POK_PALETTE.sage];
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.strokeStyle = colors[i % colors.length];
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32);
        ctx.stroke();
      }
      break;
    }
    default:
      drawWoodBlockShape(ctx, 'circle', 0, 0, 50, 50, POK_PALETTE.ochre);
      break;
  }

  ctx.restore();
}
