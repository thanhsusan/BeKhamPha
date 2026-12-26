import { INK, roundRectPath } from './uiKit';

export const POK_PALETTE = {
  linen: '#F6EFE2',
  paper: '#FBF7F0',
  cream: '#FFFDF7',
  woodLight: '#E8C69B',
  woodMid: '#DEB482',
  woodDark: '#C6955E',
  walnut: '#9E6E42',
  walnutDeep: '#764E2C',
  ink: '#3C312B',
  inkSoft: '#6E5E53',
  terracotta: '#E07A5F',
  ochre: '#F2C14E',
  sage: '#81B29A',
  sageDark: '#5A8D76',
  slateBlue: '#6D9DC5',
  slateBlueDark: '#4D7AA0',
  rose: '#D97278',
  lavender: '#9F8DC3',
  brass: '#D8A94A',
  brassDark: '#A97C28',
  feltCream: '#EFE6D5',
  feltSage: '#B7D3C4',
  feltRose: '#EBC2C4',
  feltBlue: '#BDD4E7',
  feltYellow: '#F7E1A4',
} as const;

export type RoomMood = 'morning' | 'sunset' | 'night';

const patternCache = new Map<string, CanvasPattern | null>();
const gradientCache = new Map<string, CanvasGradient>();

function canUseOffscreenCanvas(): boolean {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function getLinenPattern(ctx: CanvasRenderingContext2D, mood: RoomMood): CanvasPattern | null {
  const key = `linen_${mood}`;
  if (patternCache.has(key)) return patternCache.get(key) ?? null;
  if (!canUseOffscreenCanvas()) return null;

  const off = document.createElement('canvas');
  off.width = 64;
  off.height = 64;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const base =
    mood === 'night' ? '#2A3348' : mood === 'sunset' ? '#F3DFC8' : POK_PALETTE.linen;
  const weaveA =
    mood === 'night' ? 'rgba(255,244,214,0.035)' : 'rgba(130,98,66,0.045)';
  const weaveB =
    mood === 'night' ? 'rgba(16,22,36,0.08)' : 'rgba(255,253,247,0.08)';

  octx.fillStyle = base;
  octx.fillRect(0, 0, 64, 64);

  octx.fillStyle = weaveA;
  for (let y = 0; y < 64; y += 8) {
    octx.fillRect(0, y, 64, 1);
  }
  for (let x = 0; x < 64; x += 12) {
    octx.fillRect(x, 0, 1, 64);
  }
  octx.fillStyle = weaveB;
  for (let i = 0; i < 40; i++) {
    const px = (i * 29) % 64;
    const py = (i * 17) % 64;
    octx.fillRect(px, py, 2, 1);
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
      mood === 'night' ? '#2A3348' : mood === 'sunset' ? '#F3DFC8' : POK_PALETTE.linen;
    ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
  }

  const gradKey = `wash_${mood}_${Math.round(bounds.top)}_${Math.round(bounds.height)}`;
  let g = gradientCache.get(gradKey);
  if (!g) {
    if (gradientCache.size > 32) gradientCache.clear();
    g = ctx.createLinearGradient(0, bounds.top, 0, bounds.top + bounds.height);
    if (mood === 'night') {
      g.addColorStop(0, 'rgba(20, 28, 48, 0.35)');
      g.addColorStop(0.6, 'rgba(42, 51, 72, 0.05)');
      g.addColorStop(1, 'rgba(18, 22, 34, 0.42)');
    } else if (mood === 'sunset') {
      g.addColorStop(0, 'rgba(242, 193, 78, 0.16)');
      g.addColorStop(0.55, 'rgba(224, 122, 95, 0.08)');
      g.addColorStop(1, 'rgba(158, 110, 66, 0.14)');
    } else {
      g.addColorStop(0, 'rgba(255, 253, 245, 0.42)');
      g.addColorStop(0.55, 'rgba(246, 239, 226, 0.02)');
      g.addColorStop(1, 'rgba(198, 149, 94, 0.16)');
    }
    gradientCache.set(gradKey, g);
  }
  ctx.fillStyle = g;
  ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
}

export interface WoodPanelOpts {
  fill?: string;
  grainColor?: string;
  borderColor?: string;
  borderWidth?: number;
  shadowOffset?: number;
  verticalGrain?: boolean;
  screws?: boolean;
  grainSeed?: number;
}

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
  const grainColor = opts?.grainColor ?? 'rgba(118, 78, 44, 0.13)';
  const borderColor = opts?.borderColor ?? POK_PALETTE.ink;
  const borderWidth = opts?.borderWidth ?? 2.8;
  const shadowOffset = opts?.shadowOffset ?? 5;
  const seed = opts?.grainSeed ?? 1;

  ctx.save();
  if (shadowOffset > 0) {
    ctx.fillStyle = 'rgba(60, 49, 43, 0.18)';
    roundRectPath(ctx, x, y + shadowOffset, w, h, r);
    ctx.fill();
  }

  ctx.fillStyle = fill;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  // Gentle hand-drawn wood grain lines kept strictly inside panel margins (NO ctx.clip!)
  ctx.strokeStyle = grainColor;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  const padX = Math.min(r * 0.5 + 4, w * 0.12);
  const padY = Math.min(r * 0.5 + 4, h * 0.12);
  if (opts?.verticalGrain) {
    const count = Math.max(2, Math.min(10, Math.floor(w / 28)));
    for (let i = 1; i <= count; i++) {
      const gx = x + padX + ((w - padX * 2) * i) / (count + 1);
      const wave = Math.sin(i * 1.9 + seed) * Math.min(4, w * 0.04);
      ctx.beginPath();
      ctx.moveTo(gx, y + padY);
      ctx.bezierCurveTo(
        gx + wave,
        y + h * 0.35,
        gx - wave,
        y + h * 0.65,
        gx,
        y + h - padY
      );
      ctx.stroke();
    }
  } else {
    const count = Math.max(2, Math.min(9, Math.floor(h / 24)));
    for (let i = 1; i <= count; i++) {
      const gy = y + padY + ((h - padY * 2) * i) / (count + 1);
      const wave = Math.sin(i * 2.1 + seed) * Math.min(4, h * 0.05);
      ctx.beginPath();
      ctx.moveTo(x + padX, gy);
      ctx.bezierCurveTo(
        x + w * 0.34,
        gy + wave,
        x + w * 0.66,
        gy - wave,
        x + w - padX,
        gy
      );
      ctx.stroke();
    }
  }

  // Soft top bevel highlight
  ctx.fillStyle = 'rgba(255, 250, 238, 0.28)';
  roundRectPath(ctx, x + 4, y + 3, Math.max(4, w - 8), Math.min(14, h * 0.2), Math.max(3, r - 4));
  ctx.fill();

  // Warm bottom inner shade
  ctx.fillStyle = 'rgba(92, 58, 30, 0.14)';
  roundRectPath(
    ctx,
    x + 4,
    y + h - Math.min(12, h * 0.16),
    Math.max(4, w - 8),
    Math.min(10, h * 0.13),
    Math.max(3, r - 4)
  );
  ctx.fill();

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
  ctx.lineWidth = 2.8;

  if (shape === 'circle') {
    const rad = Math.min(w, h) * 0.5;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,253,245,0.28)';
    ctx.beginPath();
    ctx.arc(-rad * 0.2, -rad * 0.25, rad * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape === 'triangle') {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.5);
    ctx.lineTo(w * 0.5, h * 0.5);
    ctx.lineTo(-w * 0.5, h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,253,245,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, h * 0.38);
    ctx.lineTo(0, -h * 0.34);
    ctx.stroke();
    ctx.strokeStyle = POK_PALETTE.ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.5);
    ctx.lineTo(w * 0.5, h * 0.5);
    ctx.lineTo(-w * 0.5, h * 0.5);
    ctx.closePath();
    ctx.stroke();
  } else if (shape === 'arch') {
    const hw = w * 0.5;
    const hh = h * 0.5;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-hw, hh);
    ctx.lineTo(-hw, -hh * 0.05);
    ctx.arc(0, -hh * 0.05, hw, Math.PI, 0, false);
    ctx.lineTo(hw, hh);
    ctx.lineTo(hw * 0.42, hh);
    ctx.lineTo(hw * 0.42, hh * 0.08);
    ctx.arc(0, hh * 0.08, hw * 0.42, 0, Math.PI, true);
    ctx.lineTo(-hw * 0.42, hh);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    drawWoodPanel(ctx, -w * 0.5, -h * 0.5, w, h, shape === 'pillar' ? Math.min(w, h) * 0.35 : 9, {
      fill,
      shadowOffset: 0,
      borderWidth: 2.8,
      verticalGrain: h > w,
    });
  }
  ctx.restore();
}

export function drawBrassScrew(ctx: CanvasRenderingContext2D, x: number, y: number, r = 6): void {
  ctx.save();
  ctx.fillStyle = POK_PALETTE.brass;
  ctx.strokeStyle = POK_PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,252,235,0.45)';
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = POK_PALETTE.walnutDeep;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.52, y - r * 0.3);
  ctx.lineTo(x + r * 0.52, y + r * 0.3);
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
  stitchColor = 'rgba(60, 49, 43, 0.28)'
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(60, 49, 43, 0.14)';
  roundRectPath(ctx, x, y + 3, w, h, r);
  ctx.fill();

  ctx.fillStyle = fill;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  ctx.strokeStyle = POK_PALETTE.ink;
  ctx.lineWidth = 2.6;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();

  ctx.strokeStyle = stitchColor;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 5]);
  roundRectPath(ctx, x + 6, y + 6, Math.max(4, w - 12), Math.max(4, h - 12), Math.max(3, r - 5));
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
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cheekPuff = chew > 0 ? Math.abs(Math.sin(chew * 12)) * 5 : 0;

  if (kind === 'bibo') {
    // Gentle wooden dinosaur friend with warm sage & cream belly
    ctx.fillStyle = POK_PALETTE.sageDark;
    ctx.beginPath();
    ctx.moveTo(-22, 18);
    ctx.quadraticCurveTo(-56, 12, -58, -6);
    ctx.quadraticCurveTo(-40, 32, -12, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft back crests
    ctx.fillStyle = POK_PALETTE.ochre;
    for (const [bx, by] of [[-12, -46], [-26, -34], [-34, -14]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Body
    ctx.fillStyle = POK_PALETTE.sage;
    ctx.beginPath();
    ctx.ellipse(-2, 24, 30, 30, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E8F2EC';
    ctx.beginPath();
    ctx.ellipse(8, 28, 16, 20, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = POK_PALETTE.sage;
    ctx.beginPath();
    ctx.ellipse(6, -16, 36 + cheekPuff * 0.4, 29, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eye
    if (blink || happy) {
      ctx.beginPath();
      ctx.arc(14, -22, 6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(14, -22, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(15.6, -23.6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rosy cheek
    ctx.fillStyle = 'rgba(224,122,95,0.42)';
    ctx.beginPath();
    ctx.ellipse(0 - cheekPuff * 0.2, -10, 7 + cheekPuff * 0.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMouth(ctx, 20, -6, mouthOpen, chew, 11);
  } else if (kind === 'bear') {
    // Round wooden bear buddy
    ctx.fillStyle = '#A67247';
    ctx.beginPath();
    ctx.arc(-28, -40, 13, 0, Math.PI * 2);
    ctx.arc(28, -40, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DFBA94';
    ctx.beginPath();
    ctx.arc(-28, -40, 6.5, 0, Math.PI * 2);
    ctx.arc(28, -40, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Shoulders
    ctx.fillStyle = '#A67247';
    ctx.beginPath();
    ctx.ellipse(0, 28, 34, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = POK_PALETTE.feltCream;
    roundRectPath(ctx, -20, 10, 40, 38, 12);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#B88459';
    ctx.beginPath();
    ctx.ellipse(0, -14, 38 + cheekPuff * 0.5, 33, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Muzzle
    ctx.fillStyle = '#F2DCC0';
    ctx.beginPath();
    ctx.ellipse(0, -2, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    drawPairEyes(ctx, -14, 14, -20, blink, happy);
    // Nose
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, -7, 6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(217,114,120,0.38)';
    ctx.beginPath();
    ctx.ellipse(-22, -6, 6.5 + cheekPuff * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(22, -6, 6.5 + cheekPuff * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMouth(ctx, 0, 4, mouthOpen, chew, 10);
  } else if (kind === 'cat') {
    // Cozy orange calico cat
    ctx.fillStyle = POK_PALETTE.terracotta;
    ctx.beginPath();
    ctx.moveTo(-28, -28);
    ctx.lineTo(-33, -55);
    ctx.lineTo(-8, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(28, -28);
    ctx.lineTo(33, -55);
    ctx.lineTo(8, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Body + slate scarf
    ctx.fillStyle = '#E8A87C';
    ctx.beginPath();
    ctx.ellipse(0, 28, 30, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = POK_PALETTE.slateBlue;
    roundRectPath(ctx, -20, 8, 40, 12, 6);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#E8A87C';
    ctx.beginPath();
    ctx.ellipse(0, -14, 36 + cheekPuff * 0.5, 31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawPairEyes(ctx, -14, 14, -20, blink, happy);
    // Whiskers
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -7);
    ctx.lineTo(-40, -10);
    ctx.moveTo(-22, -2);
    ctx.lineTo(-38, 1);
    ctx.moveTo(22, -7);
    ctx.lineTo(40, -10);
    ctx.moveTo(22, -2);
    ctx.lineTo(38, 1);
    ctx.stroke();
    ctx.lineWidth = 3.2;

    ctx.fillStyle = POK_PALETTE.rose;
    ctx.beginPath();
    ctx.arc(0, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(217,114,120,0.34)';
    ctx.beginPath();
    ctx.ellipse(-20, -6, 6 + cheekPuff * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(20, -6, 6 + cheekPuff * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMouth(ctx, 0, 2, mouthOpen, chew, 9);
  } else {
    // Little wooden peg child figure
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
  ctx.arc(lx, y, 4.6, 0, Math.PI * 2);
  ctx.arc(rx, y, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.arc(lx + 1.5, y - 1.5, 1.6, 0, Math.PI * 2);
  ctx.arc(rx + 1.5, y - 1.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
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
    ctx.fillStyle = '#8F3F43';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, width * (0.55 + mouthOpen * 0.35), 4 + mouthOpen * 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E88B8F';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 5 + mouthOpen * 6, width * 0.35, 3 + mouthOpen * 3, 0, 0, Math.PI * 2);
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
  ctx.lineWidth = 3;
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
      ctx.fillStyle = '#F3CAA3';
      ctx.beginPath();
      ctx.arc(0, -10, artKey === 'baby' ? 22 : 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(0, -16, 24, Math.PI * 0.96, Math.PI * 2.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawPairEyes(ctx, -9, 9, -11, false, false);
      drawMouth(ctx, 0, -2, 0, 0, 8);
      if (artKey === 'grandpa' || artKey === 'grandma') {
        ctx.strokeStyle = POK_PALETTE.brassDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-9, -11, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(9, -11, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'car':
    case 'firetruck': {
      const bodyColor = artKey === 'firetruck' ? POK_PALETTE.terracotta : POK_PALETTE.ochre;
      ctx.fillStyle = bodyColor;
      roundRectPath(ctx, -38, -2, 76, 26, 8);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -20, -22, 42, 24, 8);
      ctx.fill();
      ctx.stroke();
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
      ctx.fillStyle = POK_PALETTE.slateBlue;
      roundRectPath(ctx, -36, -6, 52, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.terracotta;
      roundRectPath(ctx, 2, -26, 30, 48, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.walnutDeep;
      roundRectPath(ctx, -26, -24, 12, 18, 3);
      ctx.fill();
      ctx.stroke();
      for (const wx of [-22, 2, 22]) {
        ctx.fillStyle = POK_PALETTE.ochre;
        ctx.beginPath();
        ctx.arc(wx, 24, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'rocket': {
      ctx.fillStyle = POK_PALETTE.cream;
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
      ctx.fillStyle = POK_PALETTE.slateBlue;
      ctx.beginPath();
      ctx.arc(0, -6, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
      ctx.fillStyle = '#D9A76A';
      ctx.beginPath();
      ctx.ellipse(-26, -6, 9, 18, 0.35, 0, Math.PI * 2);
      ctx.ellipse(26, -6, 9, 18, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E8C69B';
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
    case 'fish': {
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(38, -16);
      ctx.lineTo(38, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.ellipse(-4, 0, 28, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-18, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'chicken': {
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.arc(-4, -28, 7, 0, Math.PI * 2);
      ctx.arc(5, -30, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F7E1A4';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(24, -4);
      ctx.lineTo(38, 2);
      ctx.lineTo(24, 8);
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
      ctx.fillStyle = POK_PALETTE.paper;
      roundRectPath(ctx, -28, -4, 56, 38, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(-36, -2);
      ctx.lineTo(0, -34);
      ctx.lineTo(36, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.woodDark;
      roundRectPath(ctx, -10, 10, 20, 24, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'tree': {
      ctx.fillStyle = POK_PALETTE.walnut;
      roundRectPath(ctx, -9, 6, 18, 30, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.sage;
      ctx.beginPath();
      ctx.arc(-14, -4, 18, 0, Math.PI * 2);
      ctx.arc(14, -4, 18, 0, Math.PI * 2);
      ctx.arc(0, -18, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        ctx.fillStyle = i % 2 === 0 ? POK_PALETTE.rose : '#F1A6AA';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, -8 + Math.sin(a) * 16, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.arc(0, -8, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
    case 'avocado': {
      ctx.fillStyle = POK_PALETTE.sageDark;
      ctx.beginPath();
      ctx.ellipse(0, 2, 24, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C9DC98';
      ctx.beginPath();
      ctx.ellipse(0, 3, 18, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = POK_PALETTE.walnut;
      ctx.beginPath();
      ctx.arc(0, 10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'ball': {
      ctx.fillStyle = POK_PALETTE.slateBlue;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.arc(-8, -8, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'rice': {
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.arc(0, 4, 28, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.ellipse(0, 2, 26, 12, 0, Math.PI, 0, false);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'teapot': {
      ctx.fillStyle = POK_PALETTE.slateBlue;
      ctx.beginPath();
      ctx.ellipse(0, 6, 24, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(36, -12);
      ctx.lineTo(34, -2);
      ctx.lineTo(22, 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-24, 4, 10, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.arc(0, -16, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'elephant': {
      ctx.fillStyle = '#9EB3C8';
      ctx.beginPath();
      ctx.arc(-20, -4, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4, -2, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
      ctx.fillStyle = POK_PALETTE.ochre;
      roundRectPath(ctx, -30, 8, 52, 20, 6);
      ctx.fill();
      ctx.stroke();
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
      ctx.fillStyle = POK_PALETTE.walnut;
      roundRectPath(ctx, -28, 14, 56, 12, 5);
      ctx.fill();
      ctx.stroke();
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
      ctx.fillStyle = POK_PALETTE.ochre;
      roundRectPath(ctx, -18, -28, 22, 48, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -18, 10, 42, 18, 8);
      ctx.fill();
      ctx.stroke();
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
