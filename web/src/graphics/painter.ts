export const INK = '#3B312B';
export const FONT_DISPLAY = "'Baloo 2', 'Nunito', sans-serif";
export const FONT_BODY = "'Nunito', 'Baloo 2', sans-serif";

const shadeCache = new Map<string, string>();

export function shadeHex(hex: string, amount: number): string {
  const key = `${hex}|${amount}`;
  const cached = shadeCache.get(key);
  if (cached !== undefined) return cached;
  const s = hex.trim();
  if (!s.startsWith('#')) return hex;
  let raw = s.slice(1);
  if (raw.length === 3) {
    raw = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
  }
  if (raw.length !== 6) return hex;
  const n = parseInt(raw, 16);
  if (!Number.isFinite(n)) return hex;
  const clamp = (c: number) => Math.max(0, Math.min(255, Math.round(c)));
  const r = clamp(((n >> 16) & 255) + amount);
  const g = clamp(((n >> 8) & 255) + amount);
  const b = clamp((n & 255) + amount);
  const out = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  if (shadeCache.size > 512) shadeCache.clear();
  shadeCache.set(key, out);
  return out;
}

export function verticalGrad(
  ctx: CanvasRenderingContext2D,
  y0: number,
  y1: number,
  baseHex: string,
  topBoost = 18,
  botShade = -16
): CanvasGradient | string {
  if (!baseHex.trim().startsWith('#')) return baseHex;
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shadeHex(baseHex, topBoost));
  g.addColorStop(0.55, baseHex);
  g.addColorStop(1, shadeHex(baseHex, botShade));
  return g;
}

export function radialShade(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  baseHex: string,
  lightBoost = 24,
  darkShade = -20
): CanvasGradient | string {
  if (!baseHex.trim().startsWith('#')) return baseHex;
  const g = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.08, cx, cy, Math.max(1, r));
  g.addColorStop(0, shadeHex(baseHex, lightBoost));
  g.addColorStop(0.62, baseHex);
  g.addColorStop(1, shadeHex(baseHex, darkShade));
  return g;
}

export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry = Math.max(4, rx * 0.2),
  alpha = 0.16
): void {
  ctx.save();
  ctx.fillStyle = `rgba(59, 49, 43, ${(alpha * 0.42).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 1.08, ry * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(59, 49, 43, ${(alpha * 0.72).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export interface CrispTextOpts {
  size: number;
  weight?: 700 | 800;
  font?: string;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  outlineColor?: string;
  outlineWidth?: number;
  shadowOffsetY?: number;
}

export function drawCrispText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: CrispTextOpts
): void {
  const weight = opts.weight ?? 800;
  const font = opts.font ?? FONT_BODY;
  ctx.save();
  ctx.font = `${weight} ${opts.size}px ${font}`;
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = opts.baseline ?? 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.miterLimit = 2;

  if (opts.shadowOffsetY) {
    ctx.fillStyle = 'rgba(59, 49, 43, 0.18)';
    ctx.fillText(text, x, y + opts.shadowOffsetY);
  }
  if (opts.outlineColor && (opts.outlineWidth ?? 0) > 0) {
    ctx.strokeStyle = opts.outlineColor;
    ctx.lineWidth = opts.outlineWidth!;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = opts.color ?? INK;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawRoundedCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  borderColor = INK,
  shadowOffset = 6
): void {
  if (shadowOffset > 0) {
    ctx.fillStyle = 'rgba(59, 49, 43, 0.17)';
    roundRectPath(ctx, x, y + shadowOffset, w, h, r);
    ctx.fill();
  }
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill.trim().startsWith('#') ? verticalGrad(ctx, y, y + h, fill, 16, -12) : fill;
  ctx.fill();

  // Warm bottom 3D tactile lip (inset rounded rect — NO ctx.clip!)
  const lipH = Math.min(9, h * 0.18);
  if (w > 12 && h > 16) {
    ctx.fillStyle = 'rgba(59, 49, 43, 0.11)';
    roundRectPath(ctx, x + 3, y + h - lipH, w - 6, lipH, Math.max(3, r - 3));
    ctx.fill();
    // Crisp top glossy bevel bar
    const glossH = Math.min(13, h * 0.17);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    roundRectPath(ctx, x + 7, y + 4, Math.max(8, w - 14), glossH, Math.max(3, r - 5));
    ctx.fill();
  }

  // Inner subtle cream hairline rim
  if (w > 10 && h > 10) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, x + 2.5, y + 2.5, Math.max(4, w - 5), Math.max(4, h - 5), Math.max(3, r - 2));
    ctx.stroke();
  }

  roundRectPath(ctx, x, y, w, h, r);
  ctx.lineWidth = 3.1;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

export function drawWoodBlock(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  label?: string,
  radius = 12
): void {
  ctx.save();
  roundRectPath(ctx, -w / 2, -h / 2, w, h, radius);
  ctx.fillStyle = verticalGrad(ctx, -h / 2, h / 2, color, 24, -22);
  ctx.fill();

  // Subtle inset wood-grain streaks (NO ctx.clip!)
  if (h >= 24 && w >= 24) {
    ctx.strokeStyle = 'rgba(59, 49, 43, 0.09)';
    ctx.lineWidth = 2;
    const gx0 = -w / 2 + 8;
    const gx1 = w / 2 - 8;
    const gMid = -h / 6;
    ctx.beginPath();
    ctx.moveTo(gx0, gMid);
    ctx.quadraticCurveTo(0, gMid - 2.5, gx1, gMid + 1);
    if (h >= 40) {
      const gMid2 = h / 6;
      ctx.moveTo(gx0, gMid2);
      ctx.quadraticCurveTo(0, gMid2 + 2.5, gx1, gMid2 - 1);
    }
    ctx.stroke();
  }
  // Top bevel sheen
  if (w > 14 && h > 14) {
    const sheenH = Math.min(11, h * 0.24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    roundRectPath(ctx, -w / 2 + 5, -h / 2 + 3, w - 10, sheenH, Math.max(3, radius - 4));
    ctx.fill();
    // Bottom darkened lip
    const lipH = Math.min(9, h * 0.2);
    ctx.fillStyle = 'rgba(59, 49, 43, 0.16)';
    roundRectPath(ctx, -w / 2 + 4, h / 2 - lipH, w - 8, lipH, Math.max(3, radius - 5));
    ctx.fill();
  }

  // Inner carved border
  if (w >= 34 && h >= 34) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, Math.max(4, radius - 5));
    ctx.stroke();
  }

  // Tiny corner brass pins for blocks large enough
  if (w >= 54 && h >= 54) {
    ctx.fillStyle = 'rgba(255, 232, 163, 0.72)';
    const px = w / 2 - 10;
    const py = h / 2 - 10;
    for (const [cx, cy] of [
      [-px, -py],
      [px, -py],
      [-px, py],
      [px, py],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  roundRectPath(ctx, -w / 2, -h / 2, w, h, radius);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  if (label) {
    drawCrispText(ctx, label, 0, 2, {
      size: Math.round(Math.min(w, h) * 0.54),
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
      outlineColor: 'rgba(255,255,255,0.52)',
      outlineWidth: 2.5,
      shadowOffsetY: 1,
    });
  }
  ctx.restore();
}

export function drawSmoothCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  opts?: { outlined?: boolean; withFace?: boolean; tint?: string }
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const traceSilhouette = () => {
    ctx.beginPath();
    ctx.moveTo(-42, 16);
    ctx.bezierCurveTo(-60, 16, -62, -10, -40, -14);
    ctx.bezierCurveTo(-36, -36, -4, -40, 8, -22);
    ctx.bezierCurveTo(22, -36, 52, -26, 48, -6);
    ctx.bezierCurveTo(64, -2, 62, 16, 42, 16);
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(0, 6);
  traceSilhouette();
  ctx.fillStyle = 'rgba(72, 148, 212, 0.14)';
  ctx.fill();
  ctx.restore();

  traceSilhouette();
  const base = opts?.tint ?? '#FFFFFF';
  const g = ctx.createLinearGradient(0, -34, 0, 18);
  g.addColorStop(0, base.startsWith('#') ? shadeHex(base, 8) : base);
  g.addColorStop(0.65, base);
  g.addColorStop(1, base.startsWith('#') ? shadeHex(base, -22) : '#E2F2FB');
  ctx.fillStyle = g;
  ctx.fill();

  // Internal fluffy puff arcs
  ctx.strokeStyle = 'rgba(130, 180, 218, 0.34)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-20, 2, 13, Math.PI * 0.2, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(16, 3, 14, Math.PI * 0.15, Math.PI * 0.78);
  ctx.stroke();

  if (opts?.outlined) {
    traceSilhouette();
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  if (opts?.withFace) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-11, -2, 2.9, 0, Math.PI * 2);
    ctx.arc(11, -2, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-12, -3.2, 1.1, 0, Math.PI * 2);
    ctx.arc(10, -3.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 1, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(242,107,91,0.38)';
    ctx.beginPath();
    ctx.ellipse(-19, 3, 5.2, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(19, 3, 5.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawEyes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spacing: number,
  radius: number,
  lookX = 0,
  lookY = 0,
  blink = false,
  happy = false
): void {
  const offsets = spacing === 0 ? [0] : [-spacing * 0.5, spacing * 0.5];
  for (const ox of offsets) {
    const ex = cx + ox;
    if (blink || happy) {
      ctx.beginPath();
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2.3, radius * 0.36);
      ctx.lineCap = 'round';
      if (happy) {
        ctx.arc(ex, cy + radius * 0.25, radius * 0.78, Math.PI * 1.12, Math.PI * 1.88);
      } else {
        ctx.moveTo(ex - radius * 0.76, cy);
        ctx.lineTo(ex + radius * 0.76, cy);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E5ECF0';
      ctx.lineWidth = Math.max(1.2, radius * 0.22);
      ctx.beginPath();
      ctx.arc(ex, cy, radius * 0.82, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.arc(ex, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      const px = ex + Math.max(-radius * 0.3, Math.min(radius * 0.3, lookX));
      const py = cy + Math.max(-radius * 0.3, Math.min(radius * 0.3, lookY));
      ctx.fillStyle = '#4B3A30';
      ctx.beginPath();
      ctx.arc(px, py, radius * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E1612';
      ctx.beginPath();
      ctx.arc(px, py, radius * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Dual glossy catchlights
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px - radius * 0.19, py - radius * 0.2, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + radius * 0.2, py + radius * 0.2, radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawBibo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  opts?: {
    lookX?: number;
    lookY?: number;
    speaking?: boolean;
    mood?: 'happy' | 'excited' | 'sleepy';
    time?: number;
  }
): void {
  const t = opts?.time ?? 0;
  const speaking = opts?.speaking ?? false;
  const mood = opts?.mood ?? 'happy';
  const blink = (t % 4.1) > 3.94 || mood === 'sleepy';
  const bounce = speaking ? Math.sin(t * 14) * 2.5 : Math.sin(t * 2.5) * 2;

  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.scale(scale, scale);

  // Animated tail wag
  ctx.save();
  ctx.translate(-18, 18);
  ctx.rotate(Math.sin(t * 4.5) * 0.14);
  ctx.fillStyle = radialShade(ctx, -16, -4, 24, '#5DBE6E', 18, -24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.quadraticCurveTo(-30, 10, -28, -10);
  ctx.quadraticCurveTo(-18, -6, -2, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Golden shaded dorsal spikes
  for (const [sx, sy] of [
    [-25, -8],
    [-29, 6],
    [-24, 18],
  ]) {
    ctx.fillStyle = radialShade(ctx, sx - 4, sy - 2, 10, '#FFB703', 28, -24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6);
    ctx.quadraticCurveTo(sx - 12, sy, sx, sy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Volumetric body
  ctx.fillStyle = radialShade(ctx, -6, 6, 34, '#6BCB77', 26, -26);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 14, 28, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft sunlit belly patch
  ctx.fillStyle = radialShade(ctx, 2, 12, 20, '#E8F8B8', 22, -18);
  ctx.beginPath();
  ctx.ellipse(4, 17, 16, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Waving tiny paw with claws
  ctx.save();
  ctx.translate(22, 8);
  ctx.rotate(speaking ? Math.sin(t * 10) * 0.45 : Math.sin(t * 3) * 0.18);
  ctx.fillStyle = radialShade(ctx, 6, -2, 12, '#6BCB77', 22, -22);
  ctx.beginPath();
  ctx.ellipse(8, 0, 10, 6.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF9EE';
  ctx.beginPath();
  ctx.arc(16, -2, 2.2, 0, Math.PI * 2);
  ctx.arc(16, 2.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head
  ctx.fillStyle = radialShade(ctx, -6, -24, 30, '#6BCB77', 28, -24);
  ctx.beginPath();
  ctx.ellipse(2, -16, 26, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head highlight crescent
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(-9, -24, 8, 4.5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Explorer cap with badge & shaded brim
  ctx.fillStyle = radialShade(ctx, -6, -38, 22, '#FFD166', 24, -22);
  ctx.beginPath();
  ctx.arc(0, -30, 19, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.arc(-4, -38, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = verticalGrad(ctx, -34, -24, '#F26B5B', 20, -24);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(12, -29, 13.5, 4.8, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(242, 107, 91, 0.44)';
  ctx.beginPath();
  ctx.ellipse(-11, -9, 5.5, 3.6, 0, 0, Math.PI * 2);
  ctx.ellipse(17, -9, 5.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 4, -17, 17, 6.2, opts?.lookX ?? 0, opts?.lookY ?? 0, blink, mood === 'excited');

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  if (speaking) {
    const openH = 3.5 + Math.abs(Math.sin(t * 15)) * 5.5;
    ctx.fillStyle = '#D9534F';
    ctx.beginPath();
    ctx.ellipse(4, -6, 7, openH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'sleepy') {
    ctx.beginPath();
    ctx.arc(4, -6, 4, 0, Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(4, -8, 7.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTreadWheel(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  r: number,
  hubColor: string,
  spinAngle: number
): void {
  ctx.save();
  ctx.translate(wx, wy);

  // Outer rubber tire with subtle 8 tread notches rotating with spinAngle
  ctx.save();
  ctx.rotate(spinAngle);
  ctx.fillStyle = '#332B26';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(-r * 0.16, -r - 1.4, r * 0.32, 3.2);
    ctx.restore();
  }
  ctx.restore();

  ctx.fillStyle = radialShade(ctx, -2, -2, r, '#4A3F38', 12, -24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner tire sidewall ring & curved rubber gloss highlight
  ctx.strokeStyle = 'rgba(20, 16, 13, 0.38)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, Math.PI * 1.15, Math.PI * 1.68);
  ctx.stroke();

  // Spinning alloy spoke marks + 5 lug bolts
  ctx.save();
  ctx.rotate(spinAngle);
  ctx.fillStyle = radialShade(ctx, -1, -1, r * 0.52, hubColor, 24, -18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(59, 49, 43, 0.28)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.18);
    ctx.lineTo(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44);
    ctx.stroke();
    ctx.fillStyle = '#524842';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.31, Math.sin(a) * r * 0.31, Math.max(1.1, r * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = '#3B312B';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.9, r * 0.15), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawDumpTruck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  headlightsOn = false,
  time = 0,
  bedTilt = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (headlightsOn) {
    const grad = ctx.createLinearGradient(58, 4, 185, 20);
    grad.addColorStop(0, 'rgba(255, 240, 145, 0.72)');
    grad.addColorStop(1, 'rgba(255, 240, 145, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(54, -2);
    ctx.lineTo(188, -30);
    ctx.lineTo(188, 36);
    ctx.lineTo(54, 12);
    ctx.closePath();
    ctx.fill();
  }

  drawContactShadow(ctx, 2, 34, 56, 9, 0.26);

  // Exhaust pipe behind cab with perforated heat shield
  ctx.fillStyle = '#8D99AE';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, 6, -37, 6.5, 33, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#64748B';
  for (const hy of [-31, -25, -19]) {
    ctx.fillRect(7.5, hy, 3.5, 2.2);
  }

  // 2-stage metallic hydraulic cylinder when bed tilts
  if (bedTilt > 0.02) {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(-6, 11);
    ctx.lineTo(-8, -4 - bedTilt * 16);
    ctx.stroke();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-8, -4 - bedTilt * 16);
    ctx.lineTo(-10, -16 - bedTilt * 32);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Tilting dump bed hinged at rear (-44, 10)
  ctx.save();
  ctx.translate(-44, 10);
  ctx.rotate(-bedTilt * 0.45);
  ctx.fillStyle = verticalGrad(ctx, -38, 2, '#FFB703', 28, -26);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(-14, -38);
  ctx.lineTo(54, -38);
  ctx.lineTo(54, 2);
  ctx.lineTo(-6, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top gloss rail, canopy lip & cross-ribbed steel panels
  ctx.fillStyle = '#FFE082';
  ctx.fillRect(42, -43, 14, 6);
  ctx.strokeRect(42, -43, 14, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(-8, -34, 56, 6);
  ctx.strokeStyle = 'rgba(139, 90, 20, 0.46)';
  ctx.lineWidth = 2.6;
  for (const rx of [6, 22, 38]) {
    ctx.beginPath();
    ctx.moveTo(rx, -29);
    ctx.lineTo(rx, -3);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-4, -15);
  ctx.lineTo(50, -15);
  ctx.stroke();
  // Diagonal hazard stripe near tailgate
  ctx.fillStyle = '#3B312B';
  ctx.fillRect(-5, -24, 5, 16);
  ctx.restore();

  // Metallic shaded cab with sloped hood nose
  ctx.fillStyle = verticalGrad(ctx, -26, 12, '#FB8500', 26, -24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(10, -18);
  ctx.quadraticCurveTo(10, -25, 18, -25);
  ctx.lineTo(39, -25);
  ctx.quadraticCurveTo(47, -25, 49, -15);
  ctx.lineTo(51, -6);
  ctx.lineTo(58, -4);
  ctx.quadraticCurveTo(60, -2, 60, 10);
  ctx.lineTo(10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chrome front grille slats
  ctx.fillStyle = '#DCE3EA';
  roundRectPath(ctx, 51, -2, 7.5, 11, 2);
  ctx.fill();
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.2;
  for (const gy of [1, 4, 7]) {
    ctx.beginPath();
    ctx.moveTo(52, gy);
    ctx.lineTo(57.5, gy);
    ctx.stroke();
  }

  // Gloss top stripe & tiny roof warning beacon
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  roundRectPath(ctx, 14, -22, 30, 5.5, 3);
  ctx.fill();
  ctx.fillStyle = Math.sin(time * 9) > 0 ? '#FFF3B0' : '#FFE066';
  roundRectPath(ctx, 22, -31, 11, 7, 3);
  ctx.fill();
  ctx.stroke();

  // Curved sky-reflected windshield + smiling driver in hard hat holding wheel
  ctx.fillStyle = verticalGrad(ctx, -19, -2, '#B8E8FC', 22, -18);
  roundRectPath(ctx, 17, -19, 26, 16, 4);
  ctx.fill();
  ctx.stroke();
  // Steering wheel
  ctx.strokeStyle = '#3B312B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(35, -4);
  ctx.lineTo(39, -9);
  ctx.stroke();
  // Driver face + safety hard hat
  ctx.fillStyle = '#FAD3B2';
  ctx.beginPath();
  ctx.arc(27, -8.5, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(27, -11, 5.2, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(36, -5);
  ctx.lineTo(41, -15);
  ctx.stroke();

  // Side door seam, silver handle & rearview mirror
  ctx.strokeStyle = 'rgba(59,49,43,0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(18, -2);
  ctx.lineTo(18, 10);
  ctx.stroke();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(20, 2, 7, 2.6);
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, 41, -15, 5, 9, 2);
  ctx.fill();
  ctx.stroke();

  // Heavy chassis & front steel bumper + orange turn blinker
  ctx.fillStyle = verticalGrad(ctx, 10, 22, '#524842', 12, -18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  roundRectPath(ctx, -50, 10, 110, 12, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  roundRectPath(ctx, 51, 10, 11, 10, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FF9F1C';
  ctx.beginPath();
  ctx.arc(52, 8, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Mudguard fender arches
  ctx.fillStyle = '#2B2420';
  for (const wx of [-30, 32]) {
    ctx.beginPath();
    ctx.arc(wx, 22, 17.5, Math.PI * 1.04, Math.PI * 1.96);
    ctx.fill();
  }

  // Headlight housing + glowing bulb
  ctx.fillStyle = headlightsOn ? '#FFF8B8' : '#FFE082';
  ctx.beginPath();
  ctx.arc(58.5, 3, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Treaded spinning wheels
  const spin = time * 4;
  drawTreadWheel(ctx, -30, 22, 14, '#E6D8C3', spin);
  drawTreadWheel(ctx, 32, 22, 14, '#E6D8C3', spin);

  ctx.restore();
}

export function drawFireTruck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  sirenOn = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  drawContactShadow(ctx, -2, 31, 58, 8.5, 0.26);

  // Glossy cherry-red body with realistic front nose
  ctx.fillStyle = verticalGrad(ctx, -24, 14, '#F25444', 28, -28);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.1;
  roundRectPath(ctx, -58, -24, 114, 38, 10);
  ctx.fill();
  ctx.stroke();

  // Reflective white safety stripe
  ctx.fillStyle = '#FFF9EE';
  ctx.fillRect(-56, -2, 110, 7);

  // Front chrome grille & bumper
  ctx.fillStyle = '#DCE3EA';
  roundRectPath(ctx, 50, -4, 7, 13, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  roundRectPath(ctx, 49, 9, 10, 8, 3);
  ctx.fill();
  ctx.stroke();

  // Chrome roll-up side locker panels + yellow hose coil peeking out
  ctx.fillStyle = verticalGrad(ctx, -18, -4, '#E2E8F0', 12, -16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const [idx, lx] of [
    [0, -49],
    [1, -21],
  ] as const) {
    roundRectPath(ctx, lx, -17, 23, 26, 3);
    ctx.fill();
    ctx.stroke();
    if (idx === 1) {
      ctx.strokeStyle = '#FFB703';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(lx + 11.5, -4, 5.5, 0, Math.PI * 1.7);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(59,49,43,0.28)';
    ctx.lineWidth = 1.4;
    for (let sy = -12; sy <= 4; sy += 5) {
      ctx.beginPath();
      ctx.moveTo(lx + 2, sy);
      ctx.lineTo(lx + 21, sy);
      ctx.stroke();
    }
    ctx.fillStyle = '#475569';
    ctx.fillRect(lx + 7, 5, 9, 2.5);
    ctx.fillStyle = verticalGrad(ctx, -18, -4, '#E2E8F0', 12, -16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
  }

  // Gold rescue shield emblem on cab door
  ctx.fillStyle = '#FFD166';
  ctx.strokeStyle = '#8D5B32';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(31, 0);
  ctx.lineTo(36, 2);
  ctx.lineTo(34.5, 9);
  ctx.lineTo(31, 11.5);
  ctx.lineTo(27.5, 9);
  ctx.lineTo(26, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rotating roof water nozzle turret
  ctx.save();
  ctx.translate(4, -27);
  ctx.rotate(sirenOn ? -0.35 + Math.sin(time * 8) * 0.14 : 0);
  ctx.fillStyle = '#94A3B8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  roundRectPath(ctx, -6, -6, 13, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.fillRect(6, -5, 9, 4.5);
  ctx.restore();

  // Silver extendable ladder with rail & brass rungs
  ctx.fillStyle = verticalGrad(ctx, -35, -24, '#D9DEE3', 18, -20);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundRectPath(ctx, -54, -34, 66, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#C9963B';
  ctx.lineWidth = 2.2;
  for (let rx = -46; rx <= 4; rx += 10) {
    ctx.beginPath();
    ctx.moveTo(rx, -33);
    ctx.lineTo(rx, -25);
    ctx.stroke();
  }

  // Cab window with glossy streak, wiper & firefighter helmet
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = verticalGrad(ctx, -18, -2, '#B8E8FC', 22, -16);
  roundRectPath(ctx, 20, -18, 28, 16, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FAD3B2';
  ctx.beginPath();
  ctx.arc(30, -8, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFB703';
  ctx.beginPath();
  ctx.arc(30, -11, 5.2, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(39, -5);
  ctx.lineTo(44, -15);
  ctx.stroke();
  // Windshield wiper & side mirror
  ctx.strokeStyle = '#3B312B';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(45, -3);
  ctx.lineTo(41, -12);
  ctx.stroke();
  ctx.fillStyle = '#475569';
  roundRectPath(ctx, 48, -14, 4, 8, 2);
  ctx.fill();

  // Rear bumper & wheel well arches
  ctx.fillStyle = '#2B2420';
  for (const wx of [-32, 30]) {
    ctx.beginPath();
    ctx.arc(wx, 18, 16.5, Math.PI * 1.04, Math.PI * 1.96);
    ctx.fill();
  }

  // Dual flashing strobe siren
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  const flash = sirenOn && Math.sin(time * 18) > 0;
  ctx.fillStyle = flash ? '#5AA9E6' : '#FF595E';
  roundRectPath(ctx, 20, -34, 10, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = flash ? '#FF595E' : '#5AA9E6';
  roundRectPath(ctx, 30, -34, 10, 10, 4);
  ctx.fill();
  ctx.stroke();
  if (sirenOn) {
    const sg = ctx.createRadialGradient(30, -30, 3, 30, -30, 34);
    sg.addColorStop(0, flash ? 'rgba(90,169,230,0.68)' : 'rgba(255,95,85,0.68)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(30, -30, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  const spin = time * (sirenOn ? 7 : 3);
  drawTreadWheel(ctx, -32, 18, 13.5, '#F7EFE0', spin);
  drawTreadWheel(ctx, 30, 18, 13.5, '#F7EFE0', spin);

  ctx.restore();
}

export function drawTrain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  drawContactShadow(ctx, 0, 29, 56, 8, 0.24);

  // Smokestack with brass flared rim & spark screen
  ctx.fillStyle = verticalGrad(ctx, -44, -18, '#524842', 16, -18);
  roundRectPath(ctx, 20, -40, 14, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  roundRectPath(ctx, 16, -45, 22, 6, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3B312B';
  ctx.fillRect(19, -48, 16, 3);

  // Brass steam dome, pressure valve & bell
  ctx.fillStyle = radialShade(ctx, 2, -26, 10, '#FFD166', 28, -22);
  ctx.beginPath();
  ctx.arc(4, -22, 9.5, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E09F3E';
  ctx.fillRect(2, -35, 4, 5);
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(-10, -23, 5, Math.PI, 0);
  ctx.fill();
  ctx.stroke();

  // Shaded turquoise boiler
  ctx.fillStyle = verticalGrad(ctx, -22, 12, '#4ECDC4', 28, -28);
  roundRectPath(ctx, -18, -22, 62, 34, 10);
  ctx.fill();
  ctx.stroke();

  // Brass boiler band with rivets
  ctx.fillStyle = verticalGrad(ctx, -22, 12, '#FFD166', 24, -24);
  ctx.fillRect(10, -22, 8, 34);
  ctx.strokeRect(10, -22, 8, 34);
  ctx.fillStyle = '#8D5B32';
  for (const ry of [-16, -6, 4]) {
    ctx.beginPath();
    ctx.arc(14, ry, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  roundRectPath(ctx, -14, -18, 52, 6, 3);
  ctx.fill();

  // Warm front headlamp
  ctx.fillStyle = '#FFF3B0';
  ctx.beginPath();
  ctx.arc(45, -10, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Red engineer cab & curved roof
  ctx.fillStyle = verticalGrad(ctx, -38, 12, '#FF6B6B', 26, -24);
  roundRectPath(ctx, -50, -38, 36, 50, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = verticalGrad(ctx, -45, -34, '#FFD166', 24, -22);
  roundRectPath(ctx, -55, -45, 46, 10, 5);
  ctx.fill();
  ctx.stroke();

  // Cab window with engineer cap waving
  ctx.fillStyle = verticalGrad(ctx, -29, -14, '#E8F7FF', 16, -12);
  roundRectPath(ctx, -42, -29, 18, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FAD3B2';
  ctx.beginPath();
  ctx.arc(-34, -20, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2A9D8F';
  ctx.beginPath();
  ctx.arc(-34, -22.5, 4.5, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-39, -17);
  ctx.lineTo(-31, -26);
  ctx.stroke();

  // Yellow-striped cowcatcher
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.moveTo(44, -6);
  ctx.lineTo(59, 12);
  ctx.lineTo(44, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#3B312B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(47, 1);
  ctx.lineTo(52, 12);
  ctx.moveTo(44, 6);
  ctx.lineTo(47, 12);
  ctx.stroke();

  // 3 spinning spoked wheels + animated piston connecting rod!
  const phase = time * 4.8;
  const rodOffX = Math.cos(phase) * 4.5;
  const rodOffY = Math.sin(phase) * 4.5;
  for (const wx of [-32, 0, 28]) {
    drawTreadWheel(ctx, wx, 17, 11.5, '#F26B5B', phase);
  }
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-32 + rodOffX, 17 + rodOffY);
  ctx.lineTo(28 + rodOffX, 17 + rodOffY);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (const wx of [-32, 0, 28]) {
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(wx + rodOffX, 17 + rodOffY, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawRocket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  launching = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  if (launching) {
    const fH = 38 + Math.sin(time * 42) * 12;
    const pg = ctx.createLinearGradient(0, 32, 0, 32 + fH + 22);
    pg.addColorStop(0, '#FFFFFF');
    pg.addColorStop(0.24, '#7BDFF2');
    pg.addColorStop(0.55, '#FFD166');
    pg.addColorStop(0.85, '#FF595E');
    pg.addColorStop(1, 'rgba(255,89,94,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(-17, 32);
    ctx.quadraticCurveTo(0, 32 + fH + 24, 17, 32);
    ctx.closePath();
    ctx.fill();
  }

  // Bell engine nozzle beneath fuselage
  ctx.fillStyle = '#524842';
  ctx.beginPath();
  ctx.moveTo(-11, 29);
  ctx.lineTo(11, 29);
  ctx.lineTo(15, 39);
  ctx.lineTo(-15, 39);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swept metallic ruby fins
  ctx.fillStyle = verticalGrad(ctx, 12, 36, '#F26B5B', 24, -26);
  ctx.beginPath();
  ctx.moveTo(-18, 14);
  ctx.quadraticCurveTo(-35, 24, -34, 39);
  ctx.lineTo(-14, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(18, 14);
  ctx.quadraticCurveTo(35, 24, 34, 39);
  ctx.lineTo(14, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3D cylindrical pearl-white fuselage
  const bodyGrad = ctx.createLinearGradient(-22, 0, 22, 0);
  bodyGrad.addColorStop(0, '#EAE0CC');
  bodyGrad.addColorStop(0.32, '#FFFFFF');
  bodyGrad.addColorStop(0.75, '#FFF8EA');
  bodyGrad.addColorStop(1, '#D5C7AD');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(25, -15, 20, 32);
  ctx.lineTo(-20, 32);
  ctx.quadraticCurveTo(-25, -15, 0, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hull panel seam & rivets
  ctx.strokeStyle = 'rgba(59,49,43,0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, 14);
  ctx.lineTo(18, 14);
  ctx.stroke();

  // Riveted accent band & mini star emblem
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(-19, 18, 38, 7);
  ctx.strokeRect(-19, 18, 38, 7);
  ctx.fillStyle = '#3B312B';
  for (const rx of [-12, 0, 12]) {
    ctx.beginPath();
    ctx.arc(rx, 21.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ruby nose cone
  ctx.fillStyle = radialShade(ctx, -4, -34, 18, '#F26B5B', 28, -28);
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(14, -30, 16, -20);
  ctx.lineTo(-16, -20);
  ctx.quadraticCurveTo(-14, -30, 0, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass-rimmed porthole window with tiny waving astronaut inside!
  ctx.fillStyle = '#D9A76A';
  ctx.beginPath();
  ctx.arc(0, -1, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = radialShade(ctx, -3, -4, 11, '#5AA9E6', 32, -26);
  ctx.beginPath();
  ctx.arc(0, -1, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Mini astronaut helmet inside porthole
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.arc(0, 1, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3B312B';
  ctx.beginPath();
  ctx.arc(0, 1, 3, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.ellipse(-4, -4.5, 2.8, 4.5, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawHelicopter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0,
  carryingCrate = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  // Landing skids with step bar
  ctx.strokeStyle = '#524842';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, 22);
  ctx.lineTo(-16, 12);
  ctx.moveTo(16, 22);
  ctx.lineTo(14, 12);
  ctx.moveTo(-34, 22);
  ctx.lineTo(28, 22);
  ctx.quadraticCurveTo(35, 22, 36, 17);
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(-10, 16, 18, 3);

  // Tail boom
  ctx.fillStyle = verticalGrad(ctx, -8, 6, '#FFD166', 22, -20);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-18, -4);
  ctx.lineTo(-62, -10);
  ctx.lineTo(-62, -1);
  ctx.lineTo(-18, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail fin
  ctx.fillStyle = '#F26B5B';
  ctx.beginPath();
  ctx.moveTo(-54, -8);
  ctx.lineTo(-68, -22);
  ctx.lineTo(-60, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail rotor protective ring & spin blur
  ctx.strokeStyle = '#524842';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(-64, -10, 11.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(-64, -10);
  ctx.rotate(time * 26);
  ctx.strokeStyle = '#3B312B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 10);
  ctx.stroke();
  ctx.restore();

  // Turbine engine hump on roof
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillStyle = '#475569';
  roundRectPath(ctx, -14, -22, 26, 9, 4);
  ctx.fill();
  ctx.stroke();

  // Main rounded cabin & radar nose cone
  ctx.fillStyle = verticalGrad(ctx, -18, 16, '#5AA9E6', 28, -24);
  ctx.beginPath();
  ctx.ellipse(2, 0, 32, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F26B5B';
  ctx.beginPath();
  ctx.arc(32, 3, 5.2, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.fill();

  // Sliding rescue door with cross emblem
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, -12, -4, 18, 14, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F25444';
  ctx.fillRect(-4.5, -1, 3, 8);
  ctx.fillRect(-7, 1.5, 8, 3);

  // Yellow rescue stripe
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.ellipse(-6, 12, 14, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Domed glass cockpit with pilot wearing headset
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillStyle = verticalGrad(ctx, -14, 4, '#CFEFFF', 18, -16);
  ctx.beginPath();
  ctx.arc(16, -2, 15, -Math.PI * 0.65, Math.PI * 0.35);
  ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FAD3B2';
  ctx.beginPath();
  ctx.arc(16, -2, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3B312B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(16, -3, 4.6, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();

  // Rotor mast + spinning main rotor blades
  ctx.fillStyle = '#524842';
  ctx.fillRect(-3, -28, 6, 10);
  const bladeSpan = 28 + Math.abs(Math.cos(time * 28)) * 34;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, -28, 58, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-bladeSpan, -28);
  ctx.lineTo(bladeSpan, -28);
  ctx.stroke();

  if (carryingCrate) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(0, 32);
    ctx.stroke();
    ctx.save();
    ctx.translate(0, 42);
    drawWoodBlock(ctx, 22, 22, '#FFB703', '★', 5);
    ctx.restore();
  }

  ctx.restore();
}

export function drawTRex(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  color = '#6BCB77',
  happy = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  drawContactShadow(ctx, -2, 41, 30, 6.5, 0.2);

  // Tail with gentle wag
  ctx.save();
  ctx.translate(-16, 10);
  ctx.rotate(Math.sin(time * 3.8) * 0.1);
  ctx.fillStyle = verticalGrad(ctx, -18, 12, color, 16, -24);
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.quadraticCurveTo(-36, 8, -32, -12);
  ctx.quadraticCurveTo(-14, -8, 0, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Golden back spikes
  for (const [sx, sy] of [
    [-26, -1],
    [-18, -10],
    [-10, -18],
  ]) {
    ctx.fillStyle = radialShade(ctx, sx - 2, sy - 4, 8, '#FFB703', 26, -22);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 6.5, sy - 7);
    ctx.lineTo(sx + 2.5, sy - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Shaded body
  ctx.fillStyle = radialShade(ctx, -8, 4, 30, color, 26, -26);
  ctx.beginPath();
  ctx.ellipse(-4, 12, 24, 22, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tiny waving T-Rex arms
  ctx.save();
  ctx.translate(12, 6);
  ctx.rotate(Math.sin(time * (happy ? 12 : 4)) * 0.25);
  ctx.fillStyle = verticalGrad(ctx, -2, 8, color, 16, -20);
  roundRectPath(ctx, 0, -2, 12, 6, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Belly patch with horizontal cream scale bands
  ctx.fillStyle = radialShade(ctx, 2, 10, 16, '#E8F8B8', 22, -14);
  ctx.beginPath();
  ctx.ellipse(2, 14, 12, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(139, 168, 70, 0.35)';
  ctx.lineWidth = 1.6;
  for (const by of [8, 14, 20]) {
    ctx.beginPath();
    ctx.moveTo(-6, by);
    ctx.quadraticCurveTo(2, by + 2.5, 10, by);
    ctx.stroke();
  }
  // Subtle dorsal tiger stripes on back
  ctx.fillStyle = 'rgba(34, 92, 54, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-12, 1, 7, 3, -0.35, 0, Math.PI * 2);
  ctx.ellipse(-18, 9, 6, 2.6, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Sturdy thigh + legs with 3 claws
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  for (const lx of [-14, 6]) {
    ctx.fillStyle = verticalGrad(ctx, 24, 40, color, 12, -22);
    roundRectPath(ctx, lx, 24, 13, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9EE';
    for (const cx of [7, 10, 13]) {
      ctx.beginPath();
      ctx.arc(lx + cx - 1, 39, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sculpted upper & lower jaw head with brow ridge
  ctx.fillStyle = radialShade(ctx, 8, -26, 26, color, 28, -24);
  roundRectPath(ctx, -6, -35, 43, 22, 10);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 2, -16, 30, 10, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = shadeHex(color, -26);
  ctx.beginPath();
  ctx.ellipse(18, -32, 9, 3.2, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Cute white tiny teeth peeking out
  ctx.fillStyle = '#FFFDF7';
  for (const tx of [22, 29]) {
    ctx.beginPath();
    ctx.moveTo(tx - 2.4, -13.5);
    ctx.lineTo(tx, -8.5);
    ctx.lineTo(tx + 2.4, -13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Rosy cheek & nostril
  ctx.fillStyle = 'rgba(242,107,91,0.38)';
  ctx.beginPath();
  ctx.arc(10, -14, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shadeHex(color, -45);
  ctx.beginPath();
  ctx.arc(31, -22, 1.8, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 18, -23, 0, 5.2, 1, 0, (time % 3.8) > 3.65, happy);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(24, -14, 7, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

export function drawLongNeckDino(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  color = '#5AA9E6',
  happy = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  drawContactShadow(ctx, -2, 42, 28, 6, 0.19);

  // Tail
  ctx.fillStyle = verticalGrad(ctx, 2, 20, color, 16, -24);
  ctx.beginPath();
  ctx.moveTo(-18, 16);
  ctx.quadraticCurveTo(-52, 22, -48, 8);
  ctx.quadraticCurveTo(-28, 8, -12, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body with volumetric shading & outlined dappled spots
  ctx.fillStyle = radialShade(ctx, -10, 10, 28, color, 26, -26);
  ctx.beginPath();
  ctx.ellipse(-4, 16, 26, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.strokeStyle = 'rgba(40,95,150,0.28)';
  ctx.lineWidth = 1.4;
  for (const [sx, sy, sr] of [
    [-12, 11, 5.5],
    [0, 8, 4],
    [-4, 20, 3.6],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Swaying long S-curve neck with cream belly stripe
  const sway = Math.sin(time * 2.2) * 3;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillStyle = verticalGrad(ctx, -38, 12, color, 24, -22);
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.quadraticCurveTo(16 + sway * 0.5, -18, 18 + sway, -36);
  ctx.lineTo(30 + sway, -34);
  ctx.quadraticCurveTo(26 + sway * 0.5, -12, 20, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 248, 220, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.quadraticCurveTo(24 + sway * 0.5, -12, 27 + sway, -31);
  ctx.stroke();

  // Brachiosaurus crest head
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.fillStyle = radialShade(ctx, 22 + sway, -42, 16, color, 28, -22);
  ctx.beginPath();
  ctx.ellipse(26 + sway, -38, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = shadeHex(color, 18);
  ctx.beginPath();
  ctx.arc(21 + sway, -45, 5.5, Math.PI * 0.85, Math.PI * 2.15);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(242,107,91,0.36)';
  ctx.beginPath();
  ctx.arc(24 + sway, -34, 3.2, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 29 + sway, -40, 0, 4.2, 1, 0, (time % 4.3) > 4.15, happy);

  for (const lx of [-18, 6]) {
    ctx.fillStyle = verticalGrad(ctx, 28, 42, color, 10, -24);
    roundRectPath(ctx, lx, 28, 11, 14, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTriceratops(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  color = '#FFB703',
  happy = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  drawContactShadow(ctx, -2, 39, 30, 6, 0.2);

  // Wagging tail behind body
  ctx.save();
  ctx.translate(-30, 14);
  ctx.rotate(Math.sin(time * 3.4) * 0.14);
  ctx.fillStyle = verticalGrad(ctx, -6, 8, color, 16, -24);
  ctx.beginPath();
  ctx.moveTo(2, -6);
  ctx.quadraticCurveTo(-18, -2, -20, 7);
  ctx.quadraticCurveTo(-6, 10, 4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = radialShade(ctx, -10, 4, 30, color, 26, -24);
  ctx.beginPath();
  ctx.ellipse(-6, 12, 28, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FB8500';
  ctx.beginPath();
  ctx.arc(-14, 6, 4.8, 0, Math.PI * 2);
  ctx.arc(-2, 4, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Scalloped ornate frill with dots
  ctx.fillStyle = radialShade(ctx, 14, -14, 22, '#FB8500', 22, -26);
  ctx.beginPath();
  ctx.arc(16, -8, 22, -Math.PI * 0.65, Math.PI * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFE599';
  for (const [fx, fy] of [
    [9, -22],
    [16, -26],
    [24, -23],
  ]) {
    ctx.beginPath();
    ctx.arc(fx, fy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head + parrot beak
  ctx.fillStyle = radialShade(ctx, 18, -8, 22, color, 26, -22);
  roundRectPath(ctx, 8, -14, 30, 22, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E09F3E';
  ctx.beginPath();
  ctx.moveTo(37, 0);
  ctx.lineTo(43, 4);
  ctx.lineTo(36, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3 ivory horns with subtle growth rings
  ctx.fillStyle = '#FFF9EE';
  ctx.beginPath();
  ctx.moveTo(26, -12);
  ctx.lineTo(40, -25);
  ctx.lineTo(32, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(35, -3);
  ctx.lineTo(44, -11);
  ctx.lineTo(38, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(242,107,91,0.34)';
  ctx.beginPath();
  ctx.arc(20, 2, 3.6, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 24, -5, 0, 4.2, 1, 0, (time % 3.9) > 3.75, happy);

  for (const lx of [-20, 4]) {
    ctx.fillStyle = verticalGrad(ctx, 26, 39, color, 10, -24);
    roundRectPath(ctx, lx, 26, 11, 13, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPuppy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  happy = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  drawContactShadow(ctx, 0, 32, 24, 5.5, 0.19);

  // Wagging tail
  ctx.save();
  ctx.translate(-22, 8);
  ctx.rotate(Math.sin(time * (happy ? 15 : 6)) * 0.42);
  ctx.fillStyle = verticalGrad(ctx, -4, 4, '#E09F5A', 18, -22);
  roundRectPath(ctx, -16, -4, 18, 8, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Soft fur body
  ctx.fillStyle = radialShade(ctx, -4, 8, 26, '#F4C07A', 26, -24);
  ctx.beginPath();
  ctx.ellipse(0, 14, 24, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute cream paws
  ctx.fillStyle = '#FFF3DF';
  ctx.beginPath();
  ctx.ellipse(-11, 29, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(11, 29, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Red collar + brass bell
  ctx.fillStyle = verticalGrad(ctx, -2, 5, '#F26B5B', 22, -24);
  roundRectPath(ctx, -12, -2, 26, 7, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = radialShade(ctx, 3, 6, 5, '#FFD166', 28, -24);
  ctx.beginPath();
  ctx.arc(4, 7, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head with fluffy fur tuft
  ctx.fillStyle = radialShade(ctx, -2, -22, 24, '#F4C07A', 28, -22);
  ctx.beginPath();
  ctx.arc(4, -14, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFE5B4';
  ctx.beginPath();
  ctx.moveTo(-2, -33);
  ctx.quadraticCurveTo(4, -42, 8, -33);
  ctx.quadraticCurveTo(13, -39, 14, -31);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Floppy ears
  const earBob = Math.sin(time * (happy ? 10 : 3)) * 0.08;
  ctx.save();
  ctx.translate(-16, -12);
  ctx.rotate(0.25 + earBob);
  ctx.fillStyle = verticalGrad(ctx, -14, 14, '#C97A3D', 18, -24);
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5, 14.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(24, -12);
  ctx.rotate(-0.25 - earBob);
  ctx.fillStyle = verticalGrad(ctx, -14, 14, '#C97A3D', 18, -24);
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5, 14.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Happy pink tongue
  if (happy) {
    ctx.fillStyle = '#FF758F';
    ctx.beginPath();
    ctx.ellipse(4, -2, 4.5, 6, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(242,107,91,0.36)';
  ctx.beginPath();
  ctx.arc(-8, -10, 4.2, 0, Math.PI * 2);
  ctx.arc(16, -10, 4.2, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 4, -17, 15, 4.5, 0, 0, (time % 3.5) > 3.35, happy);

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(4, -9, 5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(2.5, -10.2, 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawElephant(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  happy = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  drawContactShadow(ctx, -4, 41, 30, 6, 0.19);

  // Velvety body
  ctx.fillStyle = radialShade(ctx, -10, 4, 30, '#8FBCE6', 24, -26);
  ctx.beginPath();
  ctx.ellipse(-6, 12, 28, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Gently flapping shaded ear
  ctx.save();
  ctx.translate(4, -8);
  ctx.rotate(-0.15 + Math.sin(time * (happy ? 7 : 2)) * 0.09);
  ctx.fillStyle = radialShade(ctx, -2, -4, 20, '#73A6D6', 18, -22);
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F4B6C2';
  ctx.beginPath();
  ctx.ellipse(1, 1, 9.5, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 100, 120, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-3, -6);
  ctx.quadraticCurveTo(2, 0, 6, 4);
  ctx.stroke();
  ctx.restore();

  // Head
  ctx.fillStyle = radialShade(ctx, 12, -18, 22, '#8FBCE6', 28, -22);
  ctx.beginPath();
  ctx.arc(16, -12, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Curled trunk with wrinkle lines
  ctx.fillStyle = verticalGrad(ctx, -12, 16, '#8FBCE6', 18, -22);
  ctx.beginPath();
  ctx.moveTo(31, -12);
  ctx.quadraticCurveTo(49, -6, 44, 15);
  ctx.lineTo(34, 15);
  ctx.quadraticCurveTo(37, 0, 26, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(59,49,43,0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(33, -4);
  ctx.lineTo(40, -3);
  ctx.moveTo(36, 4);
  ctx.lineTo(43, 5);
  ctx.stroke();

  // Ivory tusk
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = '#FFF9EE';
  ctx.beginPath();
  ctx.moveTo(27, -2);
  ctx.quadraticCurveTo(35, 2, 34, 9);
  ctx.quadraticCurveTo(26, 6, 23, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawEyes(ctx, 21, -16, 0, 4.2, 1, 0, (time % 4.5) > 4.35, happy);

  for (const lx of [-20, 4]) {
    ctx.fillStyle = verticalGrad(ctx, 26, 40, '#8FBCE6', 12, -24);
    roundRectPath(ctx, lx, 26, 12, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9EE';
    ctx.beginPath();
    ctx.arc(lx + 9, 38, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDinoEgg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  crackStage = 0,
  color = '#FFF4D2'
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  drawContactShadow(ctx, 0, 34, 26, 6, 0.22);

  // Warm golden aura glowing out of cracks
  if (crackStage >= 1) {
    const aura = ctx.createRadialGradient(0, -2, 8, 0, -2, 46);
    aura.addColorStop(0, crackStage >= 2 ? 'rgba(255, 224, 102, 0.65)' : 'rgba(255, 224, 102, 0.35)');
    aura.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -2, 46, 0, Math.PI * 2);
    ctx.fill();
  }

  // Volumetric ovoid shell
  ctx.fillStyle = radialShade(ctx, -8, -12, 36, color, 18, -28);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dappled pastel dino spots
  ctx.fillStyle = radialShade(ctx, -11, -11, 7, '#75CC80', 22, -22);
  ctx.beginPath();
  ctx.arc(-10, -10, 6.2, 0, Math.PI * 2);
  ctx.arc(11, 6, 7.2, 0, Math.PI * 2);
  ctx.arc(-6, 16, 5.2, 0, Math.PI * 2);
  ctx.fill();

  // Glossy specular sheen
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.beginPath();
  ctx.ellipse(-9, -15, 6, 11, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Woven twig nest base
  ctx.fillStyle = verticalGrad(ctx, 22, 38, '#B57D40', 18, -24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 30, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#E0B475';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-20, 28);
  ctx.lineTo(14, 33);
  ctx.moveTo(-12, 33);
  ctx.lineTo(22, 28);
  ctx.stroke();

  if (crackStage >= 1) {
    ctx.strokeStyle = '#FFB703';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.lineTo(-6, 5);
    ctx.lineTo(2, -4);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  if (crackStage >= 2) {
    ctx.strokeStyle = '#FFB703';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(12, 6);
    ctx.lineTo(22, -2);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Cute peeking baby dino eyes inside the dark shell gap!
    ctx.fillStyle = '#2B2420';
    roundRectPath(ctx, -11, -7, 22, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(-4.5, -2.5, 3.1, 0, Math.PI * 2);
    ctx.arc(4.5, -2.5, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-4, -2.5, 1.5, 0, Math.PI * 2);
    ctx.arc(5, -2.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFamilyMember(
  ctx: CanvasRenderingContext2D,
  role: 'dad' | 'mom' | 'boy' | 'grandpa' | 'grandma',
  x: number,
  y: number,
  scale = 1,
  happy = false,
  time = 0
): void {
  const sway = Math.sin(time * 2.2 + x * 0.01) * 1.6;
  ctx.save();
  ctx.translate(x, y + sway);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  const shirtColors: Record<typeof role, string> = {
    dad: '#5AA9E6',
    mom: '#F28482',
    boy: '#FFB703',
    grandpa: '#84A59D',
    grandma: '#B5838D',
  };
  const hairColors: Record<typeof role, string> = {
    dad: '#3B312B',
    mom: '#3B312B',
    boy: '#4A3B32',
    grandpa: '#D8D8D8',
    grandma: '#E0E0E0',
  };

  drawContactShadow(ctx, 0, 46, 28, 6, 0.17);

  // Neck
  ctx.fillStyle = '#FAD3B2';
  ctx.fillRect(-6, 0, 12, 9);

  // Volumetric outfit torso
  ctx.fillStyle = verticalGrad(ctx, 6, 44, shirtColors[role], 22, -22);
  roundRectPath(ctx, -24, 6, 48, 38, 14);
  ctx.fill();
  ctx.stroke();

  // Collar / Outfit details
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.beginPath();
  ctx.arc(0, 6, 10, 0, Math.PI);
  ctx.fill();
  if (role === 'boy') {
    ctx.fillStyle = '#F26B5B';
    ctx.beginPath();
    ctx.arc(0, 23, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (role === 'mom' || role === 'grandma') {
    ctx.strokeStyle = '#FFF9EE';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 8, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
  } else if (role === 'dad' || role === 'grandpa') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(0, 16);
    ctx.lineTo(10, 6);
    ctx.closePath();
    ctx.fill();
  }

  // Ears
  ctx.fillStyle = radialShade(ctx, -22, -15, 5, '#FAD3B2', 14, -18);
  ctx.beginPath();
  ctx.arc(-22, -15, 4.5, 0, Math.PI * 2);
  ctx.arc(22, -15, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Volumetric peach face
  ctx.fillStyle = radialShade(ctx, -5, -22, 24, '#FAD3B2', 18, -22);
  ctx.beginPath();
  ctx.arc(0, -16, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair
  ctx.fillStyle = radialShade(ctx, -6, -32, 24, hairColors[role], 22, -16);
  if (role === 'mom' || role === 'grandma') {
    ctx.beginPath();
    ctx.arc(0, -20, 23, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.stroke();
    if (role === 'grandma') {
      ctx.beginPath();
      ctx.arc(0, -43, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Cute hairpin
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, 10, -32, 10, 5, 2.5);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, -21, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Soft hair shine arc
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -20, 14, Math.PI * 1.15, Math.PI * 1.55);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  if (role === 'grandpa' || role === 'grandma') {
    ctx.strokeStyle = '#524842';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-8, -16, 6, 0, Math.PI * 2);
    ctx.arc(8, -16, 6, 0, Math.PI * 2);
    ctx.moveTo(-2, -16);
    ctx.lineTo(2, -16);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(242, 107, 91, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-11, -9, 4.5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(11, -9, 4.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 0, -16, 15, 3.6, 0, 0, (time % 4.0) > 3.85, happy);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -9, 6.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

export function drawSoupPot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  bubbling = true,
  time = 0,
  stirAngle?: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;

  drawContactShadow(ctx, 0, 50, 56, 9, 0.22);

  // Rising volumetric curling steam ribbons
  if (bubbling) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const sx = i * 20;
      const lift = (time * 24 + (i + 1) * 14) % 36;
      ctx.globalAlpha = Math.max(0.12, 1 - lift / 38);
      ctx.beginPath();
      ctx.moveTo(sx, -28 - lift * 0.5);
      ctx.quadraticCurveTo(sx + Math.sin(time * 4 + i) * 10, -42 - lift * 0.7, sx - i * 5, -54 - lift);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Brass side handles
  ctx.fillStyle = verticalGrad(ctx, -14, 2, '#D9A76A', 28, -22);
  roundRectPath(ctx, -64, -12, 16, 14, 6);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 48, -12, 16, 14, 6);
  ctx.fill();
  ctx.stroke();

  // Enameled Dutch oven body with 3D cylindrical gradient
  const pg = ctx.createLinearGradient(-52, 0, 52, 0);
  pg.addColorStop(0, '#C84437');
  pg.addColorStop(0.28, '#FF8070');
  pg.addColorStop(0.6, '#F26B5B');
  pg.addColorStop(1, '#B33B30');
  ctx.fillStyle = pg;
  roundRectPath(ctx, -52, -18, 104, 64, 18);
  ctx.fill();
  ctx.stroke();

  // Specular vertical shine
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  roundRectPath(ctx, -38, -6, 12, 38, 6);
  ctx.fill();

  // Golden broth rim & surface
  ctx.fillStyle = radialShade(ctx, -10, -22, 48, '#FFD166', 24, -22);
  ctx.beginPath();
  ctx.ellipse(0, -18, 48, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (bubbling) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -18, 32, 7.5, 0, time * 2, time * 2 + Math.PI * 1.4);
    ctx.stroke();
    ctx.fillStyle = '#6BCB77';
    ctx.beginPath();
    ctx.arc(-14 + Math.cos(time * 2.5) * 8, -17, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FB8500';
    ctx.beginPath();
    ctx.arc(16 + Math.sin(time * 2.5) * 8, -15, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF9EE';
    for (let i = 0; i < 3; i++) {
      const bx = -22 + i * 22;
      const br = 3.8 + Math.abs(Math.sin(time * 4 + i)) * 2.8;
      ctx.beginPath();
      ctx.arc(bx, -18, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Optional wooden stirring ladle
  if (stirAngle !== undefined) {
    const lx = Math.cos(stirAngle) * 20;
    const ly = -18 + Math.sin(stirAngle) * 5;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx * 0.5 + 24, -68);
    ctx.stroke();
    ctx.strokeStyle = '#D9A76A';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawFoodVeggie(
  ctx: CanvasRenderingContext2D,
  kind: 'carrot' | 'tomato' | 'broccoli' | 'corn' | 'egg',
  x: number,
  y: number,
  angle = 0,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;

  if (kind === 'carrot') {
    ctx.fillStyle = radialShade(ctx, -4, -22, 12, '#6BCB77', 24, -22);
    ctx.beginPath();
    ctx.ellipse(-4, -22, 6, 11, -0.3, 0, Math.PI * 2);
    ctx.ellipse(4, -22, 6, 11, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = verticalGrad(ctx, -14, 26, '#FB8500', 26, -24);
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(14, -14);
    ctx.lineTo(0, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(181, 80, 0, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(2, -4);
    ctx.moveTo(-2, 7);
    ctx.lineTo(5, 7);
    ctx.stroke();
  } else if (kind === 'tomato') {
    ctx.fillStyle = radialShade(ctx, -7, -6, 22, '#F25444', 30, -28);
    ctx.beginPath();
    ctx.arc(0, 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.ellipse(-8, -5, 5, 8, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#52B788';
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.lineTo(0, -23);
    ctx.lineTo(8, -16);
    ctx.lineTo(0, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'broccoli') {
    ctx.fillStyle = verticalGrad(ctx, 4, 22, '#8CD790', 18, -22);
    roundRectPath(ctx, -7, 4, 14, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = radialShade(ctx, -4, -14, 20, '#40916C', 24, -22);
    ctx.beginPath();
    ctx.arc(-10, -4, 12, 0, Math.PI * 2);
    ctx.arc(10, -4, 12, 0, Math.PI * 2);
    ctx.arc(0, -14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#75D183';
    ctx.beginPath();
    ctx.arc(-4, -17, 4.5, 0, Math.PI * 2);
    ctx.arc(8, -6, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'corn') {
    ctx.fillStyle = radialShade(ctx, -4, -6, 22, '#FFD166', 24, -24);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(204,112,24,0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(10, -8);
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, 0);
    ctx.moveTo(-4, -18);
    ctx.lineTo(-4, 16);
    ctx.moveTo(4, -18);
    ctx.lineTo(4, 16);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.fillStyle = verticalGrad(ctx, -8, 22, '#6BCB77', 20, -24);
    ctx.beginPath();
    ctx.ellipse(-10, 8, 7, 16, -0.3, 0, Math.PI * 2);
    ctx.ellipse(10, 8, 7, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = radialShade(ctx, -6, -6, 24, '#FFFDF7', 6, -16);
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = radialShade(ctx, -1, -3, 10, '#FFB703', 30, -22);
    ctx.beginPath();
    ctx.arc(2, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.arc(-1, -4, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWateringCan(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  tilted = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilted ? -0.38 : 0);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.arc(-18, -4, 16, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  // Spout + brass sprinkler rose
  ctx.fillStyle = verticalGrad(ctx, -14, 14, '#5AA9E6', 20, -24);
  ctx.beginPath();
  ctx.moveTo(18, 4);
  ctx.lineTo(44, -14);
  ctx.lineTo(48, -6);
  ctx.lineTo(20, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = radialShade(ctx, 46, -12, 8, '#FFD166', 26, -24);
  ctx.beginPath();
  ctx.ellipse(47, -10, 5.5, 9.5, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Shaded enamel body
  ctx.fillStyle = verticalGrad(ctx, -14, 20, '#7BDFF2', 24, -26);
  roundRectPath(ctx, -20, -14, 42, 34, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  roundRectPath(ctx, -14, -9, 10, 22, 5);
  ctx.fill();
  ctx.restore();
}

export function drawTeddyBear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  mood: 'sad' | 'happy' = 'happy',
  extras?: { blanket?: boolean; music?: boolean }
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  drawContactShadow(ctx, 0, 40, 28, 6, 0.17);

  // Ears
  ctx.fillStyle = radialShade(ctx, -18, -32, 9, '#C98A5B', 20, -24);
  ctx.beginPath();
  ctx.arc(-18, -32, 9, 0, Math.PI * 2);
  ctx.arc(18, -32, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F3D5B5';
  ctx.beginPath();
  ctx.arc(-18, -32, 4.5, 0, Math.PI * 2);
  ctx.arc(18, -32, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Plush body
  ctx.fillStyle = radialShade(ctx, -8, 6, 26, '#C98A5B', 24, -26);
  ctx.beginPath();
  ctx.ellipse(0, 14, 24, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = radialShade(ctx, -2, 12, 14, '#F3D5B5', 14, -18);
  ctx.beginPath();
  ctx.ellipse(0, 16, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Optional cozy pastel quilt blanket draped over Teddy
  if (extras?.blanket) {
    ctx.fillStyle = verticalGrad(ctx, 4, 38, '#7BDFF2', 20, -22);
    roundRectPath(ctx, -28, 6, 56, 33, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE599';
    for (const qx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.arc(qx, 22, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFF9EE';
    roundRectPath(ctx, -28, 6, 56, 9, 5);
    ctx.fill();
    ctx.stroke();
  }

  // Satin red bow tie
  ctx.fillStyle = verticalGrad(ctx, -4, 8, '#F26B5B', 24, -26);
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(-10, -4);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.moveTo(0, 2);
  ctx.lineTo(10, -4);
  ctx.lineTo(10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = radialShade(ctx, -6, -24, 24, '#C98A5B', 24, -22);
  ctx.beginPath();
  ctx.arc(0, -16, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(242,107,91,0.36)';
  ctx.beginPath();
  ctx.arc(-12, -13, 4.5, 0, Math.PI * 2);
  ctx.arc(12, -13, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Snout
  ctx.fillStyle = radialShade(ctx, -2, -12, 10, '#F3D5B5', 14, -14);
  ctx.beginPath();
  ctx.ellipse(0, -10, 10, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, -13, 3.5, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 0, -21, 16, 3.4, 0, 0, false, mood === 'happy');

  ctx.beginPath();
  if (mood === 'happy') {
    ctx.arc(0, -8, 5, 0.1 * Math.PI, 0.9 * Math.PI);
  } else {
    ctx.arc(0, -3, 5, Math.PI * 1.15, Math.PI * 1.85);
  }
  ctx.stroke();

  if (extras?.music) {
    drawCrispText(ctx, '♪', -30, -34, { size: 18, color: '#2A9D8F', font: FONT_DISPLAY });
    drawCrispText(ctx, '♫', 30, -28, { size: 16, color: '#9B7EDE', font: FONT_DISPLAY });
  }

  ctx.restore();
}

export function drawCrocodile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  facing: 'left' | 'right' | 'center' = 'center',
  chomp = 0,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing === 'right' ? -scale : scale, scale);

  // Lily pad underneath
  ctx.fillStyle = radialShade(ctx, -8, 22, 48, '#6BCB77', 16, -24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 32, 54, 14, 0, 0.15, Math.PI * 1.9);
  ctx.lineTo(0, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swishing tail
  ctx.save();
  ctx.translate(22, 16);
  ctx.rotate(Math.sin(time * 4) * 0.12);
  ctx.fillStyle = verticalGrad(ctx, -10, 12, '#40916C', 22, -22);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(36, 10, 38, -8);
  ctx.quadraticCurveTo(18, -4, 0, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Plump green body with yellow belly
  ctx.fillStyle = radialShade(ctx, -4, 6, 28, '#52B788', 24, -26);
  ctx.beginPath();
  ctx.ellipse(4, 14, 28, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFE599';
  ctx.beginPath();
  ctx.ellipse(-4, 20, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ridged back scales
  ctx.fillStyle = '#FFD166';
  for (const [sx, sy] of [
    [12, -2],
    [22, 2],
    [28, 9],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 4.2, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  }

  // Articulated hinged jaw opening toward the LEFT when facing='left' (or flipped for 'right')
  const jawOpen = facing === 'center' ? 0.22 + Math.sin(time * 2) * 0.08 : 0.42 + chomp * 0.35;

  // Lower jaw
  ctx.save();
  ctx.translate(-12, 2);
  ctx.rotate(-jawOpen * 0.5);
  ctx.fillStyle = '#74C69D';
  roundRectPath(ctx, -38, -2, 42, 13, 6);
  ctx.fill();
  ctx.stroke();
  // Cute lower white teeth
  ctx.fillStyle = '#FFFDF7';
  for (const tx of [-28, -18]) {
    ctx.beginPath();
    ctx.moveTo(tx - 4, -2);
    ctx.lineTo(tx, -8);
    ctx.lineTo(tx + 4, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Upper jaw & round snout
  ctx.save();
  ctx.translate(-12, -2);
  ctx.rotate(jawOpen * 0.65);
  ctx.fillStyle = verticalGrad(ctx, -18, 4, '#52B788', 26, -24);
  roundRectPath(ctx, -40, -14, 46, 18, 8);
  ctx.fill();
  ctx.stroke();
  // Cute upper teeth
  ctx.fillStyle = '#FFFDF7';
  for (const tx of [-30, -20]) {
    ctx.beginPath();
    ctx.moveTo(tx - 4, 4);
    ctx.lineTo(tx, 10);
    ctx.lineTo(tx + 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Big glossy eye mound on top of head
  ctx.fillStyle = '#52B788';
  ctx.beginPath();
  ctx.arc(-6, -16, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawEyes(ctx, -8, -17, 0, 5.8, -1.2, 0, (time % 4.0) > 3.85, chomp > 0.3);

  ctx.restore();
}

export type MiniIconKey =
  | 'egg'
  | 'fossil'
  | 'xylophone'
  | 'dino_quiz'
  | 'abc_block'
  | 'bubble'
  | 'pencil'
  | 'word_puzzle'
  | 'abacus'
  | 'scale'
  | 'balloon_math'
  | 'croc_icon'
  | 'tangram'
  | 'tower'
  | 'pattern_train'
  | 'memory_cards'
  | 'sort_basket'
  | 'soup_pot'
  | 'watering_can'
  | 'teddy_heart'
  | 'family_card'
  | 'flower_pot'
  | 'toy_box'
  | 'water_glass'
  | 'crate'
  | 'chopper'
  | 'train_icon'
  | 'fire_hose'
  | 'rocket_icon'
  | 'block_box'
  | 'block_plank'
  | 'block_tri'
  | 'quake'
  | 'heart_icon'
  | 'blanket_icon'
  | 'music_note'
  | 'ice_cream'
  | 'fossil_card'
  | 'drive_car'
  | 'wrench_paint'
  | 'rail_switch'
  | 'dino_nest'
  | 'dino_run'
  | 'dino_clinic'
  | 'letter_monster'
  | 'letter_track'
  | 'letter_balloon'
  | 'letter_train';

export function drawMiniIcon(
  ctx: CanvasRenderingContext2D,
  key: MiniIconKey,
  cx: number,
  cy: number,
  size: number
): void {
  const s = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, size * 0.068);

  switch (key) {
    case 'egg': {
      ctx.fillStyle = '#FFF5D6';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.08, s * 0.68, s * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.arc(-s * 0.24, -s * 0.2, s * 0.16, 0, Math.PI * 2);
      ctx.arc(s * 0.24, s * 0.25, s * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, -s * 0.05);
      ctx.lineTo(-s * 0.16, s * 0.12);
      ctx.lineTo(s * 0.06, -s * 0.06);
      ctx.lineTo(s * 0.34, s * 0.1);
      ctx.stroke();
      break;
    }
    case 'fossil': {
      // Cute ivory bone + tiny brush handle
      ctx.save();
      ctx.rotate(-0.4);
      ctx.fillStyle = '#F4ECD8';
      roundRectPath(ctx, -s * 0.72, -s * 0.16, s * 1.44, s * 0.32, s * 0.14);
      ctx.fill();
      ctx.stroke();
      for (const [bx, by] of [
        [-s * 0.66, -s * 0.2],
        [-s * 0.66, s * 0.2],
        [s * 0.66, -s * 0.2],
        [s * 0.66, s * 0.2],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, s * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#F26B5B';
      roundRectPath(ctx, s * 0.1, s * 0.15, s * 0.56, s * 0.24, s * 0.08);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'xylophone': {
      const cols = ['#F26B5B', '#FFB703', '#6BCB77', '#5AA9E6'];
      cols.forEach((c, i) => {
        const x = -s * 0.74 + i * s * 0.4;
        const h = s * (1.35 - i * 0.16);
        ctx.fillStyle = c;
        roundRectPath(ctx, x, -h * 0.5, s * 0.32, h, s * 0.1);
        ctx.fill();
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, s * 0.62);
      ctx.lineTo(s * 0.5, -s * 0.3);
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(s * 0.5, -s * 0.32, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'dino_quiz': {
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(-s * 0.12, -s * 0.12, s * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#8D5B32';
      ctx.lineWidth = Math.max(2.6, size * 0.1);
      ctx.beginPath();
      ctx.moveTo(s * 0.28, s * 0.28);
      ctx.lineTo(s * 0.76, s * 0.76);
      ctx.stroke();
      drawCrispText(ctx, '?', -s * 0.12, -s * 0.08, {
        size: Math.round(size * 0.44),
        weight: 800,
        font: FONT_DISPLAY,
        color: '#E63946',
      });
      break;
    }
    case 'abc_block': {
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.72, -s * 0.72, s * 1.44, s * 1.44, s * 0.28);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, 'A', 0, s * 0.04, {
        size: Math.round(size * 0.56),
        weight: 800,
        font: FONT_DISPLAY,
        color: '#E63946',
      });
      break;
    }
    case 'bubble': {
      ctx.fillStyle = '#A0E7E5';
      ctx.beginPath();
      ctx.arc(-s * 0.12, s * 0.1, s * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFB3C6';
      ctx.beginPath();
      ctx.arc(s * 0.48, -s * 0.42, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-s * 0.34, -s * 0.14, s * 0.16, s * 0.09, -0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pencil': {
      ctx.save();
      ctx.rotate(-0.68);
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.72, -s * 0.24, s * 1.15, s * 0.48, s * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFADAD';
      roundRectPath(ctx, -s * 0.88, -s * 0.24, s * 0.24, s * 0.48, s * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF0D4';
      ctx.beginPath();
      ctx.moveTo(s * 0.43, -s * 0.24);
      ctx.lineTo(s * 0.88, 0);
      ctx.lineTo(s * 0.43, s * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(s * 0.8, 0, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'word_puzzle': {
      ctx.fillStyle = '#7BDFF2';
      roundRectPath(ctx, -s * 0.82, -s * 0.46, s * 0.76, s * 0.92, s * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      roundRectPath(ctx, s * 0.06, -s * 0.46, s * 0.76, s * 0.92, s * 0.18);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, 'B', -s * 0.44, 2, { size: Math.round(size * 0.34), color: INK, font: FONT_DISPLAY });
      drawCrispText(ctx, 'A', s * 0.44, 2, { size: Math.round(size * 0.34), color: INK, font: FONT_DISPLAY });
      break;
    }
    case 'abacus': {
      ctx.strokeStyle = '#8D5B32';
      ctx.lineWidth = Math.max(2.2, size * 0.08);
      for (const ry of [-s * 0.32, s * 0.32]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.78, ry);
        ctx.lineTo(s * 0.78, ry);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1.8, size * 0.06);
      for (const [bx, by, c] of [
        [-s * 0.38, -s * 0.32, '#F26B5B'],
        [s * 0.05, -s * 0.32, '#FFD166'],
        [s * 0.44, -s * 0.32, '#6BCB77'],
        [-s * 0.2, s * 0.32, '#5AA9E6'],
        [s * 0.26, s * 0.32, '#9B7EDE'],
      ] as const) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(bx, by, s * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'scale': {
      ctx.fillStyle = '#B57D40';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.16);
      ctx.lineTo(-s * 0.38, s * 0.68);
      ctx.lineTo(s * 0.38, s * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.84, -s * 0.28, s * 1.68, s * 0.24, s * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      roundRectPath(ctx, -s * 0.72, -s * 0.66, s * 0.36, s * 0.36, s * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ECDC4';
      roundRectPath(ctx, s * 0.36, -s * 0.66, s * 0.36, s * 0.36, s * 0.08);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'balloon_math': {
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.arc(-s * 0.34, -s * 0.14, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5AA9E6';
      ctx.beginPath();
      ctx.arc(s * 0.34, s * 0.14, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, '+', -s * 0.34, -s * 0.12, { size: Math.round(size * 0.34), color: '#FFFDF7', font: FONT_DISPLAY });
      drawCrispText(ctx, '−', s * 0.34, s * 0.16, { size: Math.round(size * 0.34), color: '#FFFDF7', font: FONT_DISPLAY });
      break;
    }
    case 'croc_icon': {
      ctx.fillStyle = '#52B788';
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, -s * 0.54);
      ctx.lineTo(s * 0.72, 0);
      ctx.lineTo(-s * 0.68, s * 0.54);
      ctx.lineTo(-s * 0.24, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.moveTo(-s * 0.44, -s * 0.34);
      ctx.lineTo(-s * 0.22, -s * 0.18);
      ctx.lineTo(-s * 0.16, -s * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(s * 0.22, -s * 0.22, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tangram': {
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(s * 0.56, -s * 0.18);
      ctx.lineTo(-s * 0.56, -s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.5, -s * 0.14, s * 0.48, s * 0.84, s * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ECDC4';
      ctx.beginPath();
      ctx.arc(s * 0.34, s * 0.32, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'tower': {
      ctx.fillStyle = '#5AA9E6';
      roundRectPath(ctx, -s * 0.68, s * 0.28, s * 1.36, s * 0.42, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.48, -s * 0.18, s * 0.96, s * 0.44, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.78);
      ctx.lineTo(s * 0.42, -s * 0.18);
      ctx.lineTo(-s * 0.42, -s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'pattern_train': {
      ctx.fillStyle = '#F26B5B';
      roundRectPath(ctx, -s * 0.78, -s * 0.28, s * 0.82, s * 0.7, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5AA9E6';
      roundRectPath(ctx, -s * 0.78, -s * 0.66, s * 0.36, s * 0.4, s * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, s * 0.1, -s * 0.18, s * 0.68, s * 0.6, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-s * 0.46, s * 0.5, s * 0.18, 0, Math.PI * 2);
      ctx.arc(s * 0.44, s * 0.5, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'memory_cards': {
      ctx.fillStyle = '#FFB703';
      roundRectPath(ctx, -s * 0.76, -s * 0.52, s * 0.88, s * 1.12, s * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7BDFF2';
      roundRectPath(ctx, -s * 0.08, -s * 0.66, s * 0.88, s * 1.12, s * 0.16);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, '★', s * 0.36, -s * 0.08, { size: Math.round(size * 0.36), color: '#FFFDF7', font: FONT_DISPLAY });
      break;
    }
    case 'sort_basket': {
      ctx.fillStyle = '#E6915E';
      ctx.beginPath();
      ctx.moveTo(-s * 0.74, -s * 0.12);
      ctx.lineTo(s * 0.74, -s * 0.12);
      ctx.lineTo(s * 0.52, s * 0.62);
      ctx.lineTo(-s * 0.52, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(-s * 0.24, -s * 0.32, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.arc(s * 0.26, -s * 0.32, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'soup_pot': {
      ctx.fillStyle = '#F26B5B';
      roundRectPath(ctx, -s * 0.66, -s * 0.16, s * 1.32, s * 0.84, s * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.78, -s * 0.32, s * 1.56, s * 0.22, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#9E9E9E';
      ctx.beginPath();
      ctx.moveTo(-s * 0.26, -s * 0.52);
      ctx.quadraticCurveTo(-s * 0.36, -s * 0.74, -s * 0.2, -s * 0.86);
      ctx.moveTo(s * 0.22, -s * 0.52);
      ctx.quadraticCurveTo(s * 0.12, -s * 0.74, s * 0.28, -s * 0.86);
      ctx.stroke();
      break;
    }
    case 'watering_can': {
      ctx.fillStyle = '#5AA9E6';
      roundRectPath(ctx, -s * 0.38, -s * 0.24, s * 0.88, s * 0.84, s * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.38, s * 0.1);
      ctx.lineTo(-s * 0.82, -s * 0.34);
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(-s * 0.84, -s * 0.36, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.52, s * 0.14, s * 0.24, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      break;
    }
    case 'teddy_heart': {
      ctx.fillStyle = '#C98A5B';
      ctx.beginPath();
      ctx.arc(-s * 0.44, -s * 0.48, s * 0.24, 0, Math.PI * 2);
      ctx.arc(s * 0.44, -s * 0.48, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, s * 0.04, s * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F3D5B5';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.22, s * 0.28, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-s * 0.22, -s * 0.06, s * 0.08, 0, Math.PI * 2);
      ctx.arc(s * 0.22, -s * 0.06, s * 0.08, 0, Math.PI * 2);
      ctx.arc(0, s * 0.14, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'family_card': {
      ctx.fillStyle = '#FFF3E6';
      roundRectPath(ctx, -s * 0.78, -s * 0.58, s * 1.56, s * 1.16, s * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.12);
      ctx.bezierCurveTo(-s * 0.48, -s * 0.52, -s * 0.56, s * 0.12, 0, s * 0.44);
      ctx.bezierCurveTo(s * 0.56, s * 0.12, s * 0.48, -s * 0.52, 0, -s * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'flower_pot': {
      ctx.fillStyle = '#D97B48';
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, s * 0.12);
      ctx.lineTo(s * 0.42, s * 0.12);
      ctx.lineTo(s * 0.3, s * 0.72);
      ctx.lineTo(-s * 0.3, s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#52B788';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.12);
      ctx.lineTo(0, -s * 0.26);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.fillStyle = '#FF758F';
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * s * 0.26, -s * 0.36 + Math.sin(a) * s * 0.26, s * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -s * 0.36, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'toy_box': {
      ctx.fillStyle = '#D9A76A';
      roundRectPath(ctx, -s * 0.72, -s * 0.12, s * 1.44, s * 0.8, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF6B6B';
      ctx.beginPath();
      ctx.arc(-s * 0.28, -s * 0.32, s * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5AA9E6';
      roundRectPath(ctx, s * 0.08, -s * 0.62, s * 0.44, s * 0.48, s * 0.1);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'water_glass': {
      ctx.fillStyle = '#FFFDF7';
      roundRectPath(ctx, -s * 0.46, -s * 0.64, s * 0.92, s * 1.28, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7BDFF2';
      roundRectPath(ctx, -s * 0.36, -s * 0.16, s * 0.72, s * 0.7, s * 0.1);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#FFB703';
      roundRectPath(ctx, -s * 0.66, -s * 0.66, s * 1.32, s * 1.32, s * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, -s * 0.42);
      ctx.lineTo(s * 0.42, s * 0.42);
      ctx.moveTo(s * 0.42, -s * 0.42);
      ctx.lineTo(-s * 0.42, s * 0.42);
      ctx.stroke();
      break;
    }
    case 'chopper': {
      ctx.beginPath();
      ctx.moveTo(-s * 0.78, -s * 0.46);
      ctx.lineTo(s * 0.78, -s * 0.46);
      ctx.moveTo(0, -s * 0.46);
      ctx.lineTo(0, -s * 0.22);
      ctx.stroke();
      ctx.fillStyle = '#5AA9E6';
      ctx.beginPath();
      ctx.ellipse(-s * 0.1, s * 0.08, s * 0.56, s * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#B8E8FC';
      ctx.beginPath();
      ctx.arc(-s * 0.28, s * 0.04, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, s * 0.38, -s * 0.06, s * 0.42, s * 0.18, s * 0.06);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'train_icon': {
      ctx.fillStyle = '#5AA9E6';
      roundRectPath(ctx, -s * 0.68, -s * 0.26, s * 1.36, s * 0.72, s * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      roundRectPath(ctx, -s * 0.58, -s * 0.68, s * 0.58, s * 0.46, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, s * 0.22, -s * 0.58, s * 0.28, s * 0.34, s * 0.06);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-s * 0.36, s * 0.5, s * 0.2, 0, Math.PI * 2);
      ctx.arc(s * 0.36, s * 0.5, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'fire_hose': {
      ctx.fillStyle = '#5AA9E6';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.78);
      ctx.quadraticCurveTo(s * 0.68, 0, s * 0.56, s * 0.3);
      ctx.arc(0, s * 0.24, s * 0.56, 0.1, Math.PI - 0.1);
      ctx.quadraticCurveTo(-s * 0.68, 0, 0, -s * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.2, s * 0.08, s * 0.14, s * 0.24, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rocket_icon': {
      ctx.save();
      ctx.rotate(0.5);
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.34, s * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.42);
      ctx.lineTo(0, -s * 0.88);
      ctx.lineTo(s * 0.24, -s * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, s * 0.58);
      ctx.lineTo(0, s * 0.94);
      ctx.lineTo(s * 0.2, s * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5AA9E6';
      ctx.beginPath();
      ctx.arc(0, -s * 0.08, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'block_box': {
      ctx.fillStyle = '#4ECDC4';
      roundRectPath(ctx, -s * 0.62, -s * 0.62, s * 1.24, s * 1.24, s * 0.2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'block_plank': {
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.84, -s * 0.26, s * 1.68, s * 0.52, s * 0.14);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'block_tri': {
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.68);
      ctx.lineTo(s * 0.72, s * 0.58);
      ctx.lineTo(-s * 0.72, s * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'quake': {
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = Math.max(2.6, size * 0.11);
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, 0);
      ctx.lineTo(-s * 0.42, -s * 0.5);
      ctx.lineTo(-s * 0.08, s * 0.54);
      ctx.lineTo(s * 0.28, -s * 0.52);
      ctx.lineTo(s * 0.58, s * 0.34);
      ctx.lineTo(s * 0.8, 0);
      ctx.stroke();
      break;
    }
    case 'heart_icon': {
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.22);
      ctx.bezierCurveTo(-s * 0.72, -s * 0.82, -s * 0.88, s * 0.18, 0, s * 0.72);
      ctx.bezierCurveTo(s * 0.88, s * 0.18, s * 0.72, -s * 0.82, 0, -s * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'blanket_icon': {
      ctx.fillStyle = '#7BDFF2';
      roundRectPath(ctx, -s * 0.7, -s * 0.5, s * 1.4, s * 1.05, s * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      roundRectPath(ctx, -s * 0.7, -s * 0.5, s * 1.4, s * 0.3, s * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(-s * 0.28, s * 0.16, s * 0.14, 0, Math.PI * 2);
      ctx.arc(s * 0.28, s * 0.16, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'music_note': {
      ctx.fillStyle = '#9B7EDE';
      ctx.beginPath();
      ctx.ellipse(-s * 0.3, s * 0.38, s * 0.28, s * 0.2, -0.3, 0, Math.PI * 2);
      ctx.ellipse(s * 0.42, s * 0.22, s * 0.28, s * 0.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.06, s * 0.34);
      ctx.lineTo(-s * 0.06, -s * 0.54);
      ctx.lineTo(s * 0.66, -s * 0.68);
      ctx.lineTo(s * 0.66, s * 0.18);
      ctx.stroke();
      break;
    }
    case 'ice_cream': {
      // Crisp waffle cone + double scoop + cherry
      ctx.fillStyle = '#E0A458';
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, s * 0.05);
      ctx.lineTo(s * 0.42, s * 0.05);
      ctx.lineTo(0, s * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.arc(-s * 0.18, -s * 0.14, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7BDFF2';
      ctx.beginPath();
      ctx.arc(s * 0.2, -s * 0.1, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath();
      ctx.arc(0, -s * 0.44, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F25444';
      ctx.beginPath();
      ctx.arc(0, -s * 0.78, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'fossil_card': {
      // Sand-colored stone card with flipped amber corner + 3-toe dino footprint!
      ctx.fillStyle = '#EBD3A2';
      roundRectPath(ctx, -s * 0.68, -s * 0.78, s * 1.36, s * 1.56, s * 0.24);
      ctx.fill();
      ctx.stroke();
      // Flipped amber corner fold
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.moveTo(s * 0.24, -s * 0.78);
      ctx.lineTo(s * 0.68, -s * 0.34);
      ctx.lineTo(s * 0.24, -s * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dino 3-toe footprint carved in center
      ctx.fillStyle = '#7D5A38';
      ctx.beginPath();
      ctx.ellipse(-s * 0.04, s * 0.22, s * 0.28, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-s * 0.34, -s * 0.14, s * 0.11, s * 0.18, -0.35, 0, Math.PI * 2);
      ctx.ellipse(-s * 0.02, -s * 0.24, s * 0.11, s * 0.2, 0, 0, Math.PI * 2);
      ctx.ellipse(s * 0.3, -s * 0.12, s * 0.11, s * 0.18, 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'drive_car': {
      // Sleek red racer with spoiler & wheels
      ctx.fillStyle = '#F25444';
      roundRectPath(ctx, -s * 0.78, -s * 0.05, s * 1.56, s * 0.48, s * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.05);
      ctx.lineTo(-s * 0.2, -s * 0.48);
      ctx.lineTo(s * 0.32, -s * 0.48);
      ctx.lineTo(s * 0.56, -s * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3B312B';
      ctx.fillRect(-s * 0.82, -s * 0.42, s * 0.16, s * 0.38);
      ctx.fillStyle = '#3B312B';
      ctx.beginPath();
      ctx.arc(-s * 0.42, s * 0.44, s * 0.24, 0, Math.PI * 2);
      ctx.arc(s * 0.44, s * 0.44, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE599';
      ctx.beginPath();
      ctx.arc(-s * 0.42, s * 0.44, s * 0.1, 0, Math.PI * 2);
      ctx.arc(s * 0.44, s * 0.44, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wrench_paint': {
      // Silver wrench crossed with bright rainbow paint drop
      ctx.save();
      ctx.rotate(-0.65);
      ctx.fillStyle = '#DCE3EA';
      roundRectPath(ctx, -s * 0.16, -s * 0.65, s * 0.32, s * 1.3, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(0, -s * 0.62, s * 0.32, 0.25 * Math.PI, 2.15 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#FF595E';
      ctx.beginPath();
      ctx.arc(s * 0.32, s * 0.28, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(s * 0.42, s * 0.16, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rail_switch': {
      // Y-shaped railway junction with green signal dot
      ctx.strokeStyle = '#7D5A38';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.25);
      ctx.lineTo(s * 0.72, s * 0.25);
      ctx.moveTo(-s * 0.1, s * 0.25);
      ctx.quadraticCurveTo(s * 0.22, -s * 0.1, s * 0.68, -s * 0.46);
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-s * 0.42, -s * 0.34, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'dino_nest': {
      // Braided nest holding a cute spotted dino egg with mini heart
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#FFF7DE';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.16, s * 0.36, s * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.arc(-s * 0.12, -s * 0.24, s * 0.1, 0, Math.PI * 2);
      ctx.arc(s * 0.14, -s * 0.08, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D99B52';
      ctx.beginPath();
      ctx.moveTo(-s * 0.66, s * 0.08);
      ctx.quadraticCurveTo(0, s * 0.72, s * 0.66, s * 0.08);
      ctx.quadraticCurveTo(0, s * 0.24, -s * 0.66, s * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF6B8A';
      ctx.beginPath();
      ctx.arc(s * 0.42, -s * 0.44, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'dino_run': {
      // Cute 3-toed dino footprint with speed lines
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillStyle = '#52B788';
      ctx.beginPath();
      ctx.ellipse(s * 0.06, s * 0.2, s * 0.36, s * 0.3, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [tx, ty, tr] of [
        [-s * 0.22, -s * 0.22, s * 0.15],
        [s * 0.12, -s * 0.34, s * 0.16],
        [s * 0.44, -s * 0.14, s * 0.14],
      ]) {
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.04);
      ctx.lineTo(-s * 0.42, s * 0.04);
      ctx.moveTo(-s * 0.64, s * 0.34);
      ctx.lineTo(-s * 0.38, s * 0.34);
      ctx.stroke();
      break;
    }
    case 'dino_clinic': {
      // Rounded medical badge with green cross & heart dot
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#FFFDF7';
      roundRectPath(ctx, -s * 0.64, -s * 0.64, s * 1.28, s * 1.28, s * 0.3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ECDC4';
      roundRectPath(ctx, -s * 0.18, -s * 0.46, s * 0.36, s * 0.92, s * 0.1);
      ctx.fill();
      roundRectPath(ctx, -s * 0.46, -s * 0.18, s * 0.92, s * 0.36, s * 0.1);
      ctx.fill();
      ctx.fillStyle = '#FF6B8A';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'letter_monster': {
      // Cute fluffy purple monster face with tiny horns & big smile
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-s * 0.44, -s * 0.32);
      ctx.lineTo(-s * 0.56, -s * 0.68);
      ctx.lineTo(-s * 0.18, -s * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.44, -s * 0.32);
      ctx.lineTo(s * 0.56, -s * 0.68);
      ctx.lineTo(s * 0.18, -s * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9B7EDE';
      ctx.beginPath();
      ctx.arc(0, s * 0.04, s * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(-s * 0.2, -s * 0.12, s * 0.16, 0, Math.PI * 2);
      ctx.arc(s * 0.2, -s * 0.12, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-s * 0.2, -s * 0.12, s * 0.08, 0, Math.PI * 2);
      ctx.arc(s * 0.2, -s * 0.12, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4A1F38';
      ctx.beginPath();
      ctx.arc(0, s * 0.2, s * 0.26, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FF758F';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.33, s * 0.12, s * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'letter_track': {
      // Winding S-curve tracing road with golden star at top
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.52, s * 0.52);
      ctx.bezierCurveTo(-s * 0.52, -s * 0.05, s * 0.52, s * 0.05, s * 0.52, -s * 0.42);
      ctx.stroke();
      ctx.strokeStyle = '#FFF5DC';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(s * 0.52, -s * 0.42, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F25444';
      ctx.beginPath();
      ctx.arc(-s * 0.52, s * 0.48, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'letter_balloon': {
      // Striped hot-air balloon
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillStyle = '#FF758F';
      ctx.beginPath();
      ctx.arc(0, -s * 0.18, s * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.18, s * 0.2, s * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C98E4B';
      roundRectPath(ctx, -s * 0.18, s * 0.36, s * 0.36, s * 0.26, s * 0.08);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'letter_train': {
      // Colorful mini train car with block A
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.42, -s * 0.58, s * 0.84, s * 0.64, s * 0.14);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, 'A', 0, -s * 0.24, {
        size: Math.round(s * 0.52),
        weight: 800,
        font: FONT_DISPLAY,
        color: '#D94848',
      });
      ctx.fillStyle = '#5AA9E6';
      roundRectPath(ctx, -s * 0.66, s * 0.04, s * 1.32, s * 0.32, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-s * 0.36, s * 0.44, s * 0.18, 0, Math.PI * 2);
      ctx.arc(s * 0.36, s * 0.44, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export function drawModeTab(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    icon: MiniIconKey;
    label: string;
    active: boolean;
    activeBg?: string;
    iconBg?: string;
    textColor?: string;
    fontSize?: number;
  }
): void {
  const dy = opts.active ? -2 : 0;
  const bg = opts.active ? (opts.activeBg ?? '#FFD166') : '#FFFDF8';
  drawRoundedCard(ctx, x, y + dy, w, h, Math.min(22, h * 0.36), bg, INK, opts.active ? 5 : 3);

  const badgeR = Math.min(22, h * 0.38);
  const icx = x + 10 + badgeR;
  const icy = y + dy + h * 0.5;
  ctx.save();
  ctx.fillStyle = opts.iconBg ?? (opts.active ? '#FFFDF9' : '#FFF4DC');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(icx, icy, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  drawMiniIcon(ctx, opts.icon, icx, icy, badgeR * 1.38);

  const textLeft = icx + badgeR + 6;
  const textAreaW = Math.max(40, x + w - 8 - textLeft);
  const baseFont = opts.fontSize ?? (h >= 54 ? 15.5 : 14);
  ctx.save();
  ctx.font = `800 ${baseFont}px ${FONT_DISPLAY}`;
  const measured = ctx.measureText(opts.label).width;
  const finalSize = measured > textAreaW ? Math.max(12, Math.floor((baseFont * textAreaW) / measured)) : baseFont;
  ctx.restore();

  drawCrispText(ctx, opts.label, textLeft + textAreaW * 0.5, y + dy + h * 0.5 + 1, {
    size: finalSize,
    weight: 800,
    font: FONT_DISPLAY,
    color: opts.textColor ?? INK,
  });
}

export function drawDinoSkeleton(
  ctx: CanvasRenderingContext2D,
  kind: 'trex' | 'longneck' | 'triceratops',
  x: number,
  y: number,
  scale = 1
): void {
  const bone = '#F4ECD8';
  const boneShade = '#DCD0B4';
  const stroke = '#5A4636';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.6;

  // Tail vertebrae curve (left side)
  ctx.fillStyle = bone;
  const tailCount = kind === 'longneck' ? 7 : 5;
  for (let i = 0; i < tailCount; i++) {
    const tx = -24 - i * 11;
    const ty = 2 + Math.sin(i * 0.55) * 8 - (kind === 'trex' ? i * 1.5 : 0);
    const r = Math.max(3, 7 - i * 0.7);
    ctx.beginPath();
    ctx.ellipse(tx, ty, r * 1.15, r * 0.85, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Spine vertebrae arch
  for (let i = 0; i < 6; i++) {
    const sx = -20 + i * 11;
    const sy = -10 - Math.sin((i / 5) * Math.PI) * 8;
    ctx.fillStyle = i % 2 === 0 ? bone : boneShade;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 6.2, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Curved ribcage (5 rib bones)
  ctx.strokeStyle = bone;
  ctx.lineWidth = 5.5;
  for (let i = 0; i < 5; i++) {
    const rx = -12 + i * 10;
    const ry = -11 - Math.sin((i / 4) * Math.PI) * 5;
    const rh = 24 + Math.sin((i / 4) * Math.PI) * 8;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(rx + 6, ry + rh * 0.55, rx - 1, ry + rh);
    ctx.stroke();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.9;
  for (let i = 0; i < 5; i++) {
    const rx = -12 + i * 10;
    const ry = -11 - Math.sin((i / 4) * Math.PI) * 5;
    const rh = 24 + Math.sin((i / 4) * Math.PI) * 8;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(rx + 6, ry + rh * 0.55, rx - 1, ry + rh);
    ctx.stroke();
  }

  // Pelvis & rear leg bones
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.4;
  ctx.fillStyle = bone;
  roundRectPath(ctx, -26, -6, 18, 13, 5);
  ctx.fill();
  ctx.stroke();

  const drawLeg = (lx: number, ly: number, len: number) => {
    ctx.fillStyle = bone;
    roundRectPath(ctx, lx - 4, ly, 8, len * 0.55, 4);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, lx - 3, ly + len * 0.5, 7, len * 0.5, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx - 6, ly + len);
    ctx.lineTo(lx + 10, ly + len);
    ctx.stroke();
  };
  drawLeg(-18, 6, 32);
  if (kind === 'trex') {
    // Tiny cute front arm bone
    ctx.fillStyle = bone;
    roundRectPath(ctx, 28, 2, 12, 5, 2.5);
    ctx.fill();
    ctx.stroke();
  } else {
    drawLeg(24, 4, 32);
  }

  // Neck & Species-specific Skull
  if (kind === 'longneck') {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? bone : boneShade;
      ctx.beginPath();
      ctx.ellipse(38 + i * 5, -14 - i * 8, 6, 4.8, -0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = bone;
    ctx.beginPath();
    ctx.ellipse(72, -56, 14, 9, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.arc(70, -58, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'triceratops') {
    // Dramatic bone frill shield + 3 horns
    ctx.fillStyle = boneShade;
    ctx.beginPath();
    ctx.arc(38, -22, 22, -Math.PI * 0.85, Math.PI * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bone;
    ctx.beginPath();
    ctx.ellipse(54, -14, 18, 12, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 3 fossil horns
    ctx.beginPath();
    ctx.moveTo(46, -24);
    ctx.lineTo(66, -38);
    ctx.lineTo(54, -20);
    ctx.moveTo(64, -20);
    ctx.lineTo(78, -26);
    ctx.lineTo(68, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.arc(50, -16, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic fierce-cute T-Rex skull with eye socket & toothy jaw
    ctx.fillStyle = bone;
    roundRectPath(ctx, 32, -38, 38, 22, 8);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 34, -14, 30, 9, 4);
    ctx.fill();
    ctx.stroke();
    // Eye socket & nostril
    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.arc(46, -28, 5, 0, Math.PI * 2);
    ctx.arc(62, -29, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Zigzag fossil teeth
    ctx.fillStyle = '#FFFDF7';
    for (const tx of [44, 52, 60]) {
      ctx.beginPath();
      ctx.moveTo(tx - 3, -16);
      ctx.lineTo(tx, -9);
      ctx.lineTo(tx + 3, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export type FunnyHatId = 'none' | 'crown' | 'cowboy' | 'party' | 'propeller' | 'chef';

export function drawFunnyHat(
  ctx: CanvasRenderingContext2D,
  hat: FunnyHatId,
  x: number,
  y: number,
  scale = 1,
  time = 0
): void {
  if (hat === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  if (hat === 'crown') {
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.moveTo(-20, 6);
    ctx.lineTo(-22, -16);
    ctx.lineTo(-9, -4);
    ctx.lineTo(0, -22);
    ctx.lineTo(9, -4);
    ctx.lineTo(22, -16);
    ctx.lineTo(20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Tiny royal jewels
    ctx.fillStyle = '#F26B5B';
    ctx.beginPath();
    ctx.arc(0, -3, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5AA9E6';
    ctx.beginPath();
    ctx.arc(-11, -1, 2.8, 0, Math.PI * 2);
    ctx.arc(11, -1, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'cowboy') {
    ctx.fillStyle = '#A46636';
    ctx.beginPath();
    ctx.ellipse(0, 4, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B97842';
    ctx.beginPath();
    ctx.moveTo(-15, 3);
    ctx.quadraticCurveTo(-16, -20, -4, -17);
    ctx.quadraticCurveTo(0, -13, 4, -17);
    ctx.quadraticCurveTo(16, -20, 15, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F26B5B';
    roundRectPath(ctx, -14, -4, 28, 6, 3);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'party') {
    ctx.fillStyle = '#FF758F';
    ctx.beginPath();
    ctx.moveTo(-17, 6);
    ctx.lineTo(0, -28);
    ctx.lineTo(17, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Polka dots
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(-5, -3, 3, 0, Math.PI * 2);
    ctx.arc(5, -6, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7BDFF2';
    ctx.beginPath();
    ctx.arc(0, -14, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Pom-pom
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, -29, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'propeller') {
    // Rainbow dome cap
    ctx.fillStyle = '#5AA9E6';
    ctx.beginPath();
    ctx.arc(0, 6, 18, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, 6, 18, Math.PI * 1.32, Math.PI * 1.68);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F26B5B';
    roundRectPath(ctx, -22, 2, 44, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    // Spinning propeller blade!
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, -21);
    ctx.stroke();
    const bladeW = 6 + Math.abs(Math.cos(time * 16)) * 18;
    ctx.fillStyle = '#6BCB77';
    roundRectPath(ctx, -bladeW, -25, bladeW * 2, 6, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, -22, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'chef') {
    ctx.fillStyle = '#FFFDF9';
    roundRectPath(ctx, -15, -4, 30, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-11, -11, 10, 0, Math.PI * 2);
    ctx.arc(0, -17, 12, 0, Math.PI * 2);
    ctx.arc(11, -11, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cover inner seams cleanly
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.ellipse(0, -9, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(59,49,43,0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(-6, -3);
    ctx.moveTo(6, -12);
    ctx.lineTo(6, -3);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRubberDuck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  squash = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  const sy = Math.max(0.58, 1 - squash * 0.34);
  const sx = 1 + squash * 0.28;
  ctx.scale(scale * sx, scale * sy);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  // Tail tuft
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.lineTo(-27, -6);
  ctx.lineTo(-14, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Plump body
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.ellipse(0, 6, 20, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wing
  ctx.fillStyle = '#FFC13B';
  ctx.beginPath();
  ctx.ellipse(-4, 7, 10, 6.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(8, -11, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Orange bill
  ctx.fillStyle = '#FB8500';
  ctx.beginPath();
  ctx.ellipse(21, -8, 8.5, 4.5, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute eye & cheek
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(12, -13, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(11.2, -14, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(242,107,91,0.42)';
  ctx.beginPath();
  ctx.arc(7, -7, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawSillyShades(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillStyle = '#1E242B';
  // Left & right cool lenses
  roundRectPath(ctx, -20, -6, 17, 12, 4);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 3, -6, 17, 12, 4);
  ctx.fill();
  ctx.stroke();
  // Bridge & temples
  ctx.beginPath();
  ctx.moveTo(-3, -1);
  ctx.lineTo(3, -1);
  ctx.moveTo(-20, -2);
  ctx.lineTo(-25, -4);
  ctx.moveTo(20, -2);
  ctx.lineTo(25, -4);
  ctx.stroke();
  // Diagonal white specular stripes
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, 2);
  ctx.lineTo(-10, -4);
  ctx.moveTo(7, 2);
  ctx.lineTo(13, -4);
  ctx.stroke();
  ctx.restore();
}

export function drawIceCreamTruck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0,
  serving = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  drawContactShadow(ctx, 0, 31, 56, 8.5, 0.24);

  // Giant wobbling triple-scoop ice cream cone sign mounted on roof!
  ctx.save();
  ctx.translate(-8, -32);
  ctx.rotate(Math.sin(time * (serving ? 10 : 2.5)) * (serving ? 0.18 : 0.06));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillStyle = '#E0A458';
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.lineTo(9, -2);
  ctx.lineTo(0, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7BDFF2';
  ctx.beginPath();
  ctx.arc(0, -5, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FF9EBB';
  ctx.beginPath();
  ctx.arc(-2, -13, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF3B0';
  ctx.beginPath();
  ctx.arc(2, -20, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F25444';
  ctx.beginPath();
  ctx.arc(2, -27, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Mint & vanilla cream rounded van body
  ctx.fillStyle = verticalGrad(ctx, -26, 14, '#FFF9EE', 14, -18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  roundRectPath(ctx, -56, -24, 110, 38, 12);
  ctx.fill();
  ctx.stroke();

  // Pastel mint lower waist stripe
  ctx.fillStyle = verticalGrad(ctx, -2, 14, '#72EFDD', 18, -18);
  roundRectPath(ctx, -55, -1, 108, 15, 7);
  ctx.fill();
  ctx.stroke();

  // Pink-and-white scalloped serving awning
  ctx.fillStyle = '#FFFDF7';
  roundRectPath(ctx, -46, -22, 54, 24, 5);
  ctx.fill();
  ctx.stroke();
  // Cute smiling penguin vendor inside window!
  ctx.fillStyle = '#3B312B';
  ctx.beginPath();
  ctx.arc(-19, -8, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.ellipse(-19, -6.5, 4.8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFB703';
  ctx.beginPath();
  ctx.moveTo(-21, -7);
  ctx.lineTo(-17, -7);
  ctx.lineTo(-19, -4.5);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#FF758F' : '#FFFDF7';
    roundRectPath(ctx, -48 + i * 9.5, -24, 9.5, 10, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Front cab windshield & headlight
  ctx.fillStyle = verticalGrad(ctx, -18, -2, '#CFEFFF', 22, -16);
  roundRectPath(ctx, 20, -18, 26, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFE082';
  ctx.beginPath();
  ctx.arc(52, 4, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tail light & chrome bumper
  ctx.fillStyle = '#FF595E';
  ctx.fillRect(-56, 2, 4, 8);
  ctx.fillStyle = '#94A3B8';
  roundRectPath(ctx, -58, 10, 12, 7, 3);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 46, 10, 11, 7, 3);
  ctx.fill();
  ctx.stroke();

  const spin = time * (serving ? 6 : 3);
  drawTreadWheel(ctx, -30, 18, 13.5, '#FF9EBB', spin);
  drawTreadWheel(ctx, 30, 18, 13.5, '#FF9EBB', spin);

  ctx.restore();
}

export function drawPterodactyl(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0,
  carryKind?: 'chili' | 'berry' | null
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';

  const flap = Math.sin(time * 7.5);
  // Far wing
  ctx.fillStyle = '#E76F51';
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.quadraticCurveTo(-22, -26 - flap * 20, -48, -10 - flap * 26);
  ctx.quadraticCurveTo(-26, 2 - flap * 8, -2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Optional dangling spicy chili or rainbow berry held in feet!
  if (carryKind) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, 10);
    ctx.lineTo(-2, 24);
    ctx.stroke();
    if (carryKind === 'chili') {
      ctx.fillStyle = '#E63946';
      ctx.beginPath();
      ctx.moveTo(-8, 26);
      ctx.quadraticCurveTo(0, 22, 8, 28);
      ctx.quadraticCurveTo(2, 39, -10, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      ctx.fillRect(-3, 21, 6, 4);
    } else {
      ctx.fillStyle = '#9B7EDE';
      ctx.beginPath();
      ctx.arc(-2, 30, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Soft body
  ctx.fillStyle = radialShade(ctx, -2, 0, 18, '#F4A261', 22, -20);
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 10, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Near flapping wing with membrane ribs
  ctx.fillStyle = '#F28482';
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.quadraticCurveTo(10, -24 + flap * 18, -32, -22 + flap * 26);
  ctx.quadraticCurveTo(-18, -2 + flap * 8, 2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head crest & long cheerful beak
  ctx.fillStyle = '#F4A261';
  ctx.beginPath();
  ctx.moveTo(8, -4);
  ctx.lineTo(-6, -18);
  ctx.lineTo(18, -10);
  ctx.lineTo(42, -2);
  ctx.lineTo(16, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.moveTo(20, -8);
  ctx.lineTo(42, -2);
  ctx.lineTo(18, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright eye
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.arc(17, -6, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(18, -6, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawSurpriseMole(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0,
  sneezing = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  // Cozy mound of dug earth
  ctx.fillStyle = '#8D5B32';
  ctx.beginPath();
  ctx.ellipse(0, 22, 34, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Plump popping mole head & body
  const bob = Math.sin(time * 6) * 2.5;
  ctx.save();
  ctx.translate(0, bob);
  ctx.fillStyle = radialShade(ctx, -6, -6, 26, '#7C5A46', 22, -20);
  ctx.beginPath();
  ctx.ellipse(0, 4, 21, 22, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(21, 20);
  ctx.lineTo(-21, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute rosy snout & nose
  ctx.fillStyle = '#F2C6B4';
  ctx.beginPath();
  ctx.ellipse(0, 6, 11, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E07A5F';
  ctx.beginPath();
  ctx.ellipse(0, 3, 5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes: cheeky round eyes or squinting > < when sneezing!
  if (sneezing) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-12, -2);
    ctx.moveTo(12, -8);
    ctx.lineTo(6, -5);
    ctx.lineTo(12, -2);
    ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-8, -6, 3.2, 0, Math.PI * 2);
    ctx.arc(8, -6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-9, -7, 1.2, 0, Math.PI * 2);
    ctx.arc(7, -7, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Little whiskers & paws gripping dirt rim
  ctx.strokeStyle = '#3B312B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10, 6);
  ctx.lineTo(-19, 4);
  ctx.moveTo(10, 6);
  ctx.lineTo(19, 4);
  ctx.stroke();

  // Miner hard hat with glowing headlamp
  ctx.fillStyle = '#FFD166';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -14, 17, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFB703';
  roundRectPath(ctx, -20, -15, 40, 5, 2.5);
  ctx.fill();
  ctx.stroke();
  // Headlamp glow
  ctx.fillStyle = '#FFF9C4';
  ctx.beginPath();
  ctx.arc(0, -21, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 245, 157, 0.45)';
  ctx.beginPath();
  ctx.arc(0, -21, 10 + Math.sin(time * 9) * 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

export function drawAmberXray(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;

  // Soft amber aura pulse
  const pulse = 32 + Math.sin(time * 6) * 4;
  ctx.fillStyle = 'rgba(255, 183, 3, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, pulse, 0, Math.PI * 2);
  ctx.fill();

  // Faceted golden amber gemstone
  ctx.fillStyle = verticalGrad(ctx, -28, 28, '#FFB703', 30, -22);
  ctx.beginPath();
  ctx.moveTo(0, -29);
  ctx.lineTo(22, -13);
  ctx.lineTo(18, 17);
  ctx.lineTo(0, 29);
  ctx.lineTo(-18, 17);
  ctx.lineTo(-22, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner trapped sparkling spiral / star fossil
  ctx.fillStyle = '#FFF3B0';
  ctx.beginPath();
  ctx.ellipse(0, -1, 13, 16, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E07A22';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2 + time * 1.2;
    const ox = Math.cos(a) * 9;
    const oy = Math.sin(a) * 9;
    const ia = a + Math.PI / 5;
    const ix = Math.cos(ia) * 4;
    const iy = Math.sin(ia) * 4;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();

  // Sweeping X-ray glint line
  const scanY = -18 + ((time * 36) % 36);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, scanY);
  ctx.lineTo(14, scanY);
  ctx.stroke();

  ctx.restore();
}

export function drawMagicBroom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(Math.sin(time * 8) * 0.18 - 0.35);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  // Rainbow wind swirl streaks behind bristles
  const cols = ['#7BDFF2', '#FFD166', '#FF9EBB'];
  cols.forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(4, 18 + i * 3, 18 + i * 5, 0.2 * Math.PI + time * 4, 0.9 * Math.PI + time * 4);
    ctx.stroke();
  });

  // Wooden handle
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillStyle = '#B57D40';
  roundRectPath(ctx, -4, -34, 8, 42, 4);
  ctx.fill();
  ctx.stroke();

  // Golden bristles flared wide
  ctx.fillStyle = verticalGrad(ctx, 2, 28, '#FFD166', 20, -24);
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.lineTo(8, 4);
  ctx.lineTo(19, 28);
  ctx.lineTo(-19, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Red binding ribbon
  ctx.fillStyle = '#F25444';
  roundRectPath(ctx, -10, 3, 20, 7, 3);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export interface CustomVehicleDrawOpts {
  wheelSpin?: number;
  headlights?: boolean;
  turbo?: boolean;
  muddy?: boolean;
  suspY?: number;
  chassisPitch?: number;
  shadowScale?: number;
}

export function drawCustomVehicle(
  ctx: CanvasRenderingContext2D,
  cfg: {
    body: 'racer' | 'dump' | 'fire' | 'ice_cream' | 'police';
    paint: string;
    wheel: 'normal' | 'monster' | 'candy' | 'gold';
    roof: 'none' | 'crown' | 'propeller' | 'siren' | 'ice_cream' | 'rocket';
    decal: 'none' | 'star' | 'bolt' | 'heart' | 'shades';
  },
  x: number,
  y: number,
  scale = 1,
  time = 0,
  opts?: CustomVehicleDrawOpts
): void {
  const spin = opts?.wheelSpin ?? time * 4;
  const isMonster = cfg.wheel === 'monster';
  const wheelY = isMonster ? 24 : 20;
  const wheelR = isMonster ? 19 : cfg.wheel === 'candy' ? 15 : 14.5;

  const resolvePaint = (y0: number, y1: number): string | CanvasGradient => {
    if (cfg.paint === 'rainbow') {
      const g = ctx.createLinearGradient(-56, y0, 56, y1);
      g.addColorStop(0, '#FF595E');
      g.addColorStop(0.25, '#FFD166');
      g.addColorStop(0.5, '#6BCB77');
      g.addColorStop(0.75, '#5AA9E6');
      g.addColorStop(1, '#9B7EDE');
      return g;
    }
    return verticalGrad(ctx, y0, y1, cfg.paint, 26, -24);
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Headlight glow beam
  if (opts?.headlights) {
    const hg = ctx.createLinearGradient(54, 4, 185, 16);
    hg.addColorStop(0, 'rgba(255, 240, 145, 0.72)');
    hg.addColorStop(1, 'rgba(255, 240, 145, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(52, -4);
    ctx.lineTo(192, -32);
    ctx.lineTo(192, 34);
    ctx.lineTo(52, 12);
    ctx.closePath();
    ctx.fill();
  }

  // Turbo exhaust flame behind rear bumper
  if (opts?.turbo || cfg.roof === 'rocket') {
    const active = Boolean(opts?.turbo);
    if (active) {
      const fl = 30 + Math.sin(time * 42) * 10;
      const fg = ctx.createLinearGradient(-56, 8, -56 - fl - 18, 8);
      fg.addColorStop(0, '#FFFFFF');
      fg.addColorStop(0.35, '#FFD166');
      fg.addColorStop(0.8, '#FF595E');
      fg.addColorStop(1, 'rgba(255,89,94,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-54, 2);
      ctx.quadraticCurveTo(-56 - fl - 22, 10, -54, 18);
      ctx.closePath();
      ctx.fill();
    }
  }

  const shScale = Math.max(0.28, Math.min(1, opts?.shadowScale ?? 1));
  drawContactShadow(ctx, 0, wheelY + wheelR - 1, (isMonster ? 58 : 54) * shScale, 8 * shScale, 0.24 * shScale);

  // Realistic coil shock-absorber suspension struts connecting chassis to wheels
  const suspOffset = Math.max(-14, Math.min(14, opts?.suspY ?? 0));
  const liftY = (isMonster ? -10 : 0) + suspOffset;
  ctx.save();
  ctx.strokeStyle = isMonster ? '#FFD166' : '#94A3B8';
  ctx.lineWidth = isMonster ? 5.5 : 4;
  ctx.lineCap = 'round';
  for (const wx of [-31, 31]) {
    const topY = liftY + 8;
    const botY = wheelY;
    ctx.beginPath();
    ctx.moveTo(wx, topY);
    ctx.lineTo(wx, botY);
    ctx.stroke();
    ctx.strokeStyle = isMonster ? '#EF476F' : '#CBD5E1';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const coils = 3;
    for (let c = 0; c <= coils; c++) {
      const cy = topY + ((botY - topY) * c) / coils;
      const cx = wx + (c % 2 === 0 ? -5 : 5);
      if (c === 0) ctx.moveTo(wx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    ctx.strokeStyle = isMonster ? '#FFD166' : '#94A3B8';
    ctx.lineWidth = isMonster ? 5.5 : 4;
  }
  ctx.restore();

  // Lift & pitch body independently of planted wheels!
  ctx.save();
  ctx.translate(0, liftY);
  if (opts?.chassisPitch) ctx.rotate(opts.chassisPitch);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  // Rear metallic exhaust pipe
  ctx.fillStyle = '#94A3B8';
  roundRectPath(ctx, -64, 5, 16, 7, 3);
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = 'round';

  // Suspension struts for monster wheels
  if (isMonster) {
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-30, 12);
    ctx.lineTo(-30, wheelY + 8);
    ctx.moveTo(30, 12);
    ctx.lineTo(30, wheelY + 8);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
  }

  // 5 Distinct Body Silhouettes!
  if (cfg.body === 'racer') {
    // Rear aero spoiler wing
    ctx.fillStyle = '#3B312B';
    ctx.fillRect(-52, -26, 6, 22);
    ctx.fillStyle = '#FFD166';
    roundRectPath(ctx, -60, -30, 22, 7, 3);
    ctx.fill();
    ctx.stroke();

    // Sleek low-slung racing chassis
    ctx.fillStyle = resolvePaint(-18, 16);
    ctx.beginPath();
    ctx.moveTo(-56, 12);
    ctx.lineTo(-54, -8);
    ctx.quadraticCurveTo(-30, -28, 6, -26);
    ctx.quadraticCurveTo(28, -24, 38, -8);
    ctx.lineTo(58, -1);
    ctx.quadraticCurveTo(62, 4, 58, 14);
    ctx.lineTo(-52, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Racing white stripe & glass canopy
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-46, 5, 96, 5);
    ctx.fillStyle = verticalGrad(ctx, -23, -6, '#B8E8FC', 22, -16);
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.quadraticCurveTo(-4, -23, 18, -20);
    ctx.lineTo(30, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cfg.body === 'dump') {
    // Dump truck bed + metallic cab
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.moveTo(-56, -28);
    ctx.lineTo(6, -28);
    ctx.lineTo(6, 10);
    ctx.lineTo(-48, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(139,90,20,0.45)';
    ctx.lineWidth = 2.4;
    for (const rx of [-36, -18, -2]) {
      ctx.beginPath();
      ctx.moveTo(rx, -25);
      ctx.lineTo(rx, 7);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillStyle = resolvePaint(-22, 14);
    roundRectPath(ctx, 8, -24, 46, 36, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = verticalGrad(ctx, -18, -2, '#B8E8FC', 22, -16);
    roundRectPath(ctx, 16, -18, 28, 15, 4);
    ctx.fill();
    ctx.stroke();
  } else if (cfg.body === 'fire') {
    ctx.fillStyle = resolvePaint(-24, 14);
    roundRectPath(ctx, -56, -24, 112, 38, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9EE';
    ctx.fillRect(-54, -1, 108, 6);
    // Silver ladder
    ctx.fillStyle = '#DCE3EA';
    roundRectPath(ctx, -50, -32, 62, 8, 3);
    ctx.fill();
    ctx.stroke();
    // Cab window
    ctx.fillStyle = verticalGrad(ctx, -18, -2, '#B8E8FC', 22, -16);
    roundRectPath(ctx, 20, -18, 26, 15, 4);
    ctx.fill();
    ctx.stroke();
  } else if (cfg.body === 'ice_cream') {
    ctx.fillStyle = '#FFF9EE';
    roundRectPath(ctx, -54, -26, 108, 40, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = resolvePaint(-1, 14);
    roundRectPath(ctx, -53, -1, 106, 15, 6);
    ctx.fill();
    ctx.stroke();
    // Striped serving awning
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#FF758F' : '#FFFDF7';
      roundRectPath(ctx, -46 + i * 9, -24, 9, 10, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#CFEFFF';
    roundRectPath(ctx, 20, -18, 26, 15, 4);
    ctx.fill();
    ctx.stroke();
  } else {
    // Police cruiser!
    ctx.fillStyle = resolvePaint(-16, 14);
    roundRectPath(ctx, -54, -8, 108, 23, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    roundRectPath(ctx, -30, -26, 62, 20, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B8E8FC';
    roundRectPath(ctx, -22, -21, 20, 13, 4);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 4, -21, 22, 13, 4);
    ctx.fill();
    ctx.stroke();
    // Gold badge star
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(-8, 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Front chrome bumper, headlight lens & rear ruby taillight
  ctx.fillStyle = '#E2E8F0';
  roundRectPath(ctx, 48, 8, 13, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#EF476F';
  roundRectPath(ctx, -58, 0, 7, 10, 2);
  ctx.fill();
  ctx.stroke();

  // Headlight bulb
  ctx.fillStyle = opts?.headlights ? '#FFF8B8' : '#FFE082';
  ctx.beginPath();
  ctx.arc(54, 3, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy specular reflection gleam along upper panel
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.lineTo(14, -10);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  // Decal or Silly Shades on windshield/door!
  if (cfg.decal === 'star') {
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(-18, 3, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (cfg.decal === 'bolt') {
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-22, 4);
    ctx.lineTo(-16, 4);
    ctx.lineTo(-20, 13);
    ctx.lineTo(-8, 2);
    ctx.lineTo(-15, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cfg.decal === 'heart') {
    ctx.fillStyle = '#FF5D8F';
    ctx.beginPath();
    ctx.arc(-22, 1, 4.5, 0, Math.PI * 2);
    ctx.arc(-14, 1, 4.5, 0, Math.PI * 2);
    ctx.moveTo(-26, 3);
    ctx.lineTo(-18, 12);
    ctx.lineTo(-10, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cfg.decal === 'shades') {
    drawSillyShades(ctx, 20, -11, 0.72);
  }

  // Mud splatters when dirty!
  if (opts?.muddy) {
    ctx.fillStyle = 'rgba(115, 72, 42, 0.85)';
    ctx.beginPath();
    ctx.arc(-28, 6, 7, 0, Math.PI * 2);
    ctx.arc(-6, 9, 5.5, 0, Math.PI * 2);
    ctx.arc(26, 6, 6, 0, Math.PI * 2);
    ctx.arc(4, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Roof Accessories!
  const roofY = cfg.body === 'racer' ? -27 : -29;
  if (cfg.roof === 'crown') {
    drawFunnyHat(ctx, 'crown', 4, roofY, 0.82, time);
  } else if (cfg.roof === 'propeller') {
    drawFunnyHat(ctx, 'propeller', 4, roofY, 0.85, time);
  } else if (cfg.roof === 'siren') {
    const flash = Math.sin(time * 16) > 0;
    ctx.fillStyle = flash ? '#5AA9E6' : '#FF595E';
    roundRectPath(ctx, -6, roofY - 10, 12, 10, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash ? '#FF595E' : '#5AA9E6';
    roundRectPath(ctx, 6, roofY - 10, 12, 10, 4);
    ctx.fill();
    ctx.stroke();
  } else if (cfg.roof === 'ice_cream') {
    ctx.save();
    ctx.translate(2, roofY - 6);
    ctx.rotate(Math.sin(time * 6) * 0.12);
    ctx.fillStyle = '#E0A458';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF9EBB';
    ctx.beginPath();
    ctx.arc(0, -5, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7BDFF2';
    ctx.beginPath();
    ctx.arc(0, -14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F25444';
    ctx.beginPath();
    ctx.arc(0, -21, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (cfg.roof === 'rocket') {
    ctx.save();
    ctx.translate(-8, roofY - 6);
    ctx.fillStyle = '#FFFDF7';
    roundRectPath(ctx, -18, -7, 36, 14, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F25444';
    ctx.beginPath();
    ctx.moveTo(16, -7);
    ctx.lineTo(28, 0);
    ctx.lineTo(16, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // end body liftY

  // 4 Distinct Wheel Styles!
  for (const wx of [-31, 31]) {
    if (cfg.wheel === 'candy') {
      ctx.save();
      ctx.translate(wx, wheelY);
      ctx.rotate(spin);
      ctx.fillStyle = '#FF9EBB';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, wheelR - 2, i * Math.PI * 0.5, i * Math.PI * 0.5 + 0.55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (cfg.wheel === 'gold') {
      drawTreadWheel(ctx, wx, wheelY, wheelR, '#FFD166', spin);
    } else {
      drawTreadWheel(ctx, wx, wheelY, wheelR, isMonster ? '#F26B5B' : '#E6D8C3', spin);
    }
  }

  ctx.restore();
}

export function drawStegosaurus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  color = '#2EC4B6',
  happy = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  drawContactShadow(ctx, -2, 41, 34, 6.5, 0.2);

  // Tail with 4 cute golden spikes
  const wag = Math.sin(time * 3.1) * 0.08;
  ctx.save();
  ctx.translate(-24, 14);
  ctx.rotate(wag);
  ctx.fillStyle = verticalGrad(ctx, -18, 12, color, 16, -24);
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(-28, -4, -38, 8);
  ctx.quadraticCurveTo(-20, 14, 2, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  for (const [sx, sy, ax, ay] of [
    [-28, 1, -35, -10],
    [-34, 6, -45, -2],
  ]) {
    ctx.beginPath();
    ctx.moveTo(sx - 3, sy + 2);
    ctx.lineTo(ax, ay);
    ctx.lineTo(sx + 4, sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Golden-coral diamond back plates
  const platePts: Array<[number, number, string, number]> = [
    [-22, -4, '#FF9F68', 0.8],
    [-12, -16, '#FFD166', 1.05],
    [0, -21, '#FF9F68', 1.18],
    [13, -15, '#FFD166', 1.0],
    [22, -4, '#FF9F68', 0.72],
  ];
  for (const [px, py, pc, ps] of platePts) {
    ctx.fillStyle = pc;
    ctx.beginPath();
    ctx.moveTo(px - 8 * ps, py + 7 * ps);
    ctx.lineTo(px, py - 15 * ps);
    ctx.lineTo(px + 8 * ps, py + 7 * ps);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Far legs
  for (const lx of [-18, 8]) {
    ctx.fillStyle = shadeHex(color, -18);
    roundRectPath(ctx, lx, 22, 12, 18, 5);
    ctx.fill();
    ctx.stroke();
  }

  // Plump arched body
  ctx.fillStyle = radialShade(ctx, -4, 4, 34, color, 28, -24);
  ctx.beginPath();
  ctx.ellipse(0, 8, 32, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream belly curve
  ctx.fillStyle = '#FFF5DC';
  ctx.beginPath();
  ctx.ellipse(2, 21, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Near legs
  for (const lx of [-12, 14]) {
    ctx.fillStyle = verticalGrad(ctx, 22, 41, color, 12, -20);
    roundRectPath(ctx, lx, 22, 12, 19, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9EE';
    ctx.beginPath();
    ctx.arc(lx + 4, 39, 2, 0, Math.PI * 2);
    ctx.arc(lx + 8.5, 39, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute small head
  ctx.fillStyle = radialShade(ctx, 32, 2, 18, color, 24, -22);
  ctx.beginPath();
  ctx.ellipse(36, 4, 15, 11, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(242,107,91,0.36)';
  ctx.beginPath();
  ctx.arc(34, 8, 3.6, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 39, 0, 0, 4.1, 1, 0, (time % 4.1) > 3.95, happy);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(41, 7, 5, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

export function drawAnkylosaurus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  color = '#E07A5F',
  happy = false,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  drawContactShadow(ctx, 0, 41, 36, 6.5, 0.21);

  // Armored tail with round club
  const swing = Math.sin(time * 3.5) * 0.12;
  ctx.save();
  ctx.translate(-26, 18);
  ctx.rotate(swing);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-18, 4, -30, -2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.fillStyle = '#F4D35E';
  ctx.beginPath();
  ctx.ellipse(-34, -3, 10, 7.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Far legs
  for (const lx of [-20, 8]) {
    ctx.fillStyle = shadeHex(color, -20);
    roundRectPath(ctx, lx, 24, 13, 16, 5);
    ctx.fill();
    ctx.stroke();
  }

  // Wide armored shell body
  ctx.fillStyle = radialShade(ctx, -4, 4, 38, color, 26, -24);
  ctx.beginPath();
  ctx.ellipse(0, 12, 34, 21, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(34, 26, 18, 28);
  ctx.lineTo(-20, 28);
  ctx.quadraticCurveTo(-34, 26, -34, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream armored studs & side spikes
  ctx.fillStyle = '#FFF5DC';
  for (const [sx, sy, sr] of [
    [-18, 6, 4.5],
    [-4, 1, 5.2],
    [10, 5, 4.6],
    [-12, 17, 4],
    [4, 16, 4.4],
    [18, 17, 3.8],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Near sturdy legs
  for (const lx of [-14, 14]) {
    ctx.fillStyle = verticalGrad(ctx, 24, 41, color, 10, -20);
    roundRectPath(ctx, lx, 24, 13, 17, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9EE';
    ctx.beginPath();
    ctx.arc(lx + 4.5, 39, 2, 0, Math.PI * 2);
    ctx.arc(lx + 9, 39, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Friendly wide horned head
  ctx.fillStyle = radialShade(ctx, 32, 12, 18, color, 24, -20);
  roundRectPath(ctx, 22, 2, 28, 20, 9);
  ctx.fill();
  ctx.stroke();
  // Cute ear horns
  ctx.fillStyle = '#FFF9EE';
  ctx.beginPath();
  ctx.moveTo(26, 4);
  ctx.lineTo(20, -4);
  ctx.lineTo(31, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(242,107,91,0.34)';
  ctx.beginPath();
  ctx.arc(33, 16, 3.6, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 37, 10, 0, 4.1, 1, 0, (time % 3.7) > 3.55, happy);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(40, 16, 5, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

export interface DrawDinoSpeciesOpts {
  hat?: FunnyHatId;
  shades?: boolean;
  facing?: 1 | -1;
  dirty?: boolean;
  happy?: boolean;
  spicy?: boolean;
  color?: string;
}

export function drawDinoSpecies(
  ctx: CanvasRenderingContext2D,
  species: 'trex' | 'longneck' | 'triceratops' | 'stego' | 'ankylo',
  x: number,
  y: number,
  scale = 1,
  time = 0,
  bounce = 0,
  opts: DrawDinoSpeciesOpts = {}
): void {
  const facing = opts.facing ?? 1;
  const happy = opts.happy ?? false;
  ctx.save();
  ctx.translate(x, y - bounce);
  ctx.scale(facing * scale, scale);

  if (species === 'trex') {
    drawTRex(ctx, 0, 0, 1, opts.color ?? '#52B788', happy, time);
  } else if (species === 'longneck') {
    drawLongNeckDino(ctx, 0, 0, 1, opts.color ?? '#5AA9E6', happy, time);
  } else if (species === 'triceratops') {
    drawTriceratops(ctx, 0, 0, 1, opts.color ?? '#F4A261', happy, time);
  } else if (species === 'stego') {
    drawStegosaurus(ctx, 0, 0, 1, opts.color ?? '#2EC4B6', happy, time);
  } else {
    drawAnkylosaurus(ctx, 0, 0, 1, opts.color ?? '#E07A5F', happy, time);
  }

  // Mud splotches (no clip needed!)
  if (opts.dirty) {
    ctx.fillStyle = 'rgba(116, 76, 48, 0.72)';
    const spots: Array<[number, number, number, number]> =
      species === 'longneck'
        ? [[-8, 12, 8, 5], [4, 20, 6, 4], [-18, 22, 6, 4]]
        : [[-10, 14, 9, 5], [4, 20, 7, 4], [-2, 6, 6, 3.8]];
    for (const [mx, my, rx, ry] of spots) {
      ctx.beginPath();
      ctx.ellipse(mx, my, rx, ry, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Calibrated hat & shades positions per species
  const neckSway = species === 'longneck' ? Math.sin(time * 2.2) * 3 : 0;
  let hatX = 14;
  let hatY = -36;
  let hatScale = 0.78;
  let shadeX = 18;
  let shadeY = -23;
  let shadeScale = 0.72;
  let fireX = 44;
  let fireY = -16;

  if (species === 'longneck') {
    hatX = 24 + neckSway;
    hatY = -49;
    hatScale = 0.56;
    shadeX = 29 + neckSway;
    shadeY = -40;
    shadeScale = 0.52;
    fireX = 46 + neckSway;
    fireY = -35;
  } else if (species === 'triceratops') {
    hatX = 18;
    hatY = -22;
    hatScale = 0.66;
    shadeX = 24;
    shadeY = -5;
    shadeScale = 0.6;
    fireX = 48;
    fireY = 2;
  } else if (species === 'stego') {
    hatX = 35;
    hatY = -8;
    hatScale = 0.54;
    shadeX = 39;
    shadeY = 0;
    shadeScale = 0.5;
    fireX = 56;
    fireY = 4;
  } else if (species === 'ankylo') {
    hatX = 35;
    hatY = -1;
    hatScale = 0.56;
    shadeX = 37;
    shadeY = 10;
    shadeScale = 0.52;
    fireX = 56;
    fireY = 12;
  }

  if (opts.shades) {
    drawSillyShades(ctx, shadeX, shadeY, shadeScale);
  }
  if (opts.hat && opts.hat !== 'none') {
    drawFunnyHat(ctx, opts.hat, hatX, hatY, hatScale, time);
  }
  if (opts.spicy) {
    const puff = 0.85 + Math.sin(time * 24) * 0.2;
    ctx.save();
    ctx.translate(fireX, fireY);
    ctx.scale(puff, puff);
    ctx.fillStyle = '#FF6B35';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.arc(11, -3, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(2, 1, 5.5, 0, Math.PI * 2);
    ctx.arc(10, -2, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export function drawDinoFoodItem(
  ctx: CanvasRenderingContext2D,
  foodId: string,
  x: number,
  y: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (foodId === 'fern') {
    ctx.fillStyle = '#52B788';
    ctx.beginPath();
    ctx.moveTo(-2, 18);
    ctx.quadraticCurveTo(-18, -2, 0, -20);
    ctx.quadraticCurveTo(18, -2, 2, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#D8F3DC';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(0, -14);
    ctx.moveTo(0, 4);
    ctx.lineTo(-8, -2);
    ctx.moveTo(0, 4);
    ctx.lineTo(8, -2);
    ctx.moveTo(0, -5);
    ctx.lineTo(-6, -10);
    ctx.moveTo(0, -5);
    ctx.lineTo(6, -10);
    ctx.stroke();
  } else if (foodId === 'apple') {
    ctx.fillStyle = '#F25444';
    ctx.beginPath();
    ctx.arc(-6, 2, 11, 0, Math.PI * 2);
    ctx.arc(6, 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#7D5A38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(2, -16);
    ctx.stroke();
    ctx.fillStyle = '#6BCB77';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(9, -12, 7, 4, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(-7, -2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (foodId === 'meat') {
    // Classic cartoon drumstick
    ctx.fillStyle = '#FFF7DE';
    roundRectPath(ctx, -20, -4, 20, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-20, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(-20, 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D97757';
    ctx.beginPath();
    ctx.ellipse(6, 0, 16, 12, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(9, -5, 6, 3, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (foodId === 'fish') {
    ctx.fillStyle = '#5AA9E6';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-22, -10);
    ctx.lineTo(-22, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(2, 0, 16, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D2E9FF';
    ctx.beginPath();
    ctx.ellipse(2, 4, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(10, -2, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (foodId === 'chili') {
    ctx.fillStyle = '#EF476F';
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.quadraticCurveTo(0, -14, 14, 2);
    ctx.quadraticCurveTo(18, 12, 8, 14);
    ctx.quadraticCurveTo(-4, 10, -14, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#52B788';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.quadraticCurveTo(-17, -15, -10, -19);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(-4, -3, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (foodId === 'rainbow_candy') {
    // Swirly lollipop
    ctx.strokeStyle = '#FFF9EE';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, 21);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = '#FF9EBB';
    ctx.beginPath();
    ctx.arc(0, -4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const cols = ['#FFD166', '#4ECDC4', '#9B7EDE'];
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = cols[i];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -4, 10 - i * 3, i * 1.4, i * 1.4 + Math.PI * 1.3);
      ctx.stroke();
    }
  } else {
    // Berry milk bottle
    ctx.fillStyle = '#FFFDF7';
    roundRectPath(ctx, -11, -10, 22, 28, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF9EBB';
    roundRectPath(ctx, -9, 2, 18, 14, 5);
    ctx.fill();
    ctx.fillStyle = '#EF476F';
    roundRectPath(ctx, -7, -18, 14, 9, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(0, 9, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawClinicTool(
  ctx: CanvasRenderingContext2D,
  toolId: string,
  x: number,
  y: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (toolId === 'toothbrush') {
    ctx.rotate(-0.45);
    ctx.fillStyle = '#4ECDC4';
    roundRectPath(ctx, -24, -4, 44, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    roundRectPath(ctx, 8, -14, 15, 11, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#90E0EF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, -12);
    ctx.lineTo(12, -5);
    ctx.moveTo(16, -12);
    ctx.lineTo(16, -5);
    ctx.moveTo(20, -12);
    ctx.lineTo(20, -5);
    ctx.stroke();
  } else if (toolId === 'icepack') {
    ctx.fillStyle = '#5AA9E6';
    roundRectPath(ctx, -16, -12, 32, 26, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DCEEFF';
    roundRectPath(ctx, -8, -18, 16, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-7, 1);
    ctx.lineTo(7, 1);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 8);
    ctx.moveTo(-5, -4);
    ctx.lineTo(5, 6);
    ctx.moveTo(5, -4);
    ctx.lineTo(-5, 6);
    ctx.stroke();
  } else if (toolId === 'bandage') {
    ctx.rotate(-0.3);
    ctx.fillStyle = '#FF9EBB';
    roundRectPath(ctx, -22, -9, 44, 18, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF3F7';
    roundRectPath(ctx, -8, -8, 16, 16, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (toolId === 'tweezers') {
    ctx.rotate(-0.55);
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.moveTo(-20, -2);
    ctx.lineTo(20, -9);
    ctx.lineTo(18, -3);
    ctx.lineTo(-10, 0);
    ctx.lineTo(18, 3);
    ctx.lineTo(20, 9);
    ctx.lineTo(-20, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Amber X-ray scanner
    ctx.fillStyle = '#8D5A2B';
    roundRectPath(ctx, 4, 4, 18, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 198, 70, 0.55)';
    ctx.strokeStyle = '#F4A261';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-4, -4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(-9, -9, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export interface MonsterDrawState {
  mouthOpen: number;
  mood: 'idle' | 'happy' | 'sour' | 'spicy';
  lookX?: number;
  lookY?: number;
}

export function drawAlphabetMonster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0,
  state: MonsterDrawState = { mouthOpen: 0.25, mood: 'idle' }
): void {
  const breathe = 1 + Math.sin(time * 3.1) * 0.025;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawContactShadow(ctx, 0, 96, 86, 15, 0.22);

  ctx.save();
  ctx.scale(1 / breathe, breathe);

  // Cute chubby feet
  for (const fx of [-42, 42]) {
    ctx.fillStyle = '#7D5BA6';
    ctx.beginPath();
    ctx.ellipse(fx, 86, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Waving little fluffy arms
  const wave = Math.sin(time * 4.5) * (state.mood === 'happy' ? 0.35 : 0.12);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 78, 12);
    ctx.rotate(side * (0.28 + wave));
    ctx.fillStyle = '#8F6AD4';
    ctx.beginPath();
    ctx.ellipse(side * 16, 0, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Striped playful horns
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 46, -68);
    ctx.rotate(side * 0.32);
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.moveTo(-14, 16);
    ctx.quadraticCurveTo(0, -34, 14, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FF9F1C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.lineTo(7, -2);
    ctx.moveTo(-4, -10);
    ctx.lineTo(5, -13);
    ctx.stroke();
    ctx.restore();
  }

  // Fluffy monster body (color shifts slightly on spicy!)
  const bodyHex = state.mood === 'spicy' ? '#FF758F' : '#9B7EDE';
  ctx.fillStyle = radialShade(ctx, -20, -28, 108, bodyHex, 24, -22);
  ctx.beginPath();
  ctx.ellipse(0, 6, 86, 82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Top tuft curls
  ctx.fillStyle = bodyHex;
  for (const [tx, ty, tr] of [
    [-16, -74, 14],
    [0, -82, 16],
    [16, -74, 14],
  ]) {
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Pastel spotted tummy patch
  ctx.fillStyle = '#E8DCFA';
  ctx.beginPath();
  ctx.ellipse(0, 48, 48, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#72EFDD';
  ctx.beginPath();
  ctx.arc(-20, 46, 7, 0, Math.PI * 2);
  ctx.arc(22, 50, 6, 0, Math.PI * 2);
  ctx.arc(0, 60, 5, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(255, 117, 143, 0.5)';
  ctx.beginPath();
  ctx.ellipse(-48, -6, 13, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(48, -6, 13, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes
  const lx = Math.max(-6, Math.min(6, (state.lookX ?? 0) * 6));
  const ly = Math.max(-5, Math.min(5, (state.lookY ?? 0) * 5));
  if (state.mood === 'sour') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-40, -38);
    ctx.lineTo(-22, -28);
    ctx.lineTo(-40, -18);
    ctx.moveTo(40, -38);
    ctx.lineTo(22, -28);
    ctx.lineTo(40, -18);
    ctx.stroke();
  } else {
    for (const ex of [-28, 28]) {
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex, -28, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + lx, -28 + ly, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(ex + lx - 3, -32 + ly, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dynamic mouth with cute teeth & tongue!
  const openH = state.mood === 'sour' ? 14 : 16 + Math.max(0, Math.min(1, state.mouthOpen)) * 34;
  ctx.fillStyle = '#4A1F38';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  if (state.mood === 'sour') {
    roundRectPath(ctx, -34, 6, 68, openH, 8);
  } else {
    ctx.ellipse(0, 14, 40, openH * 0.68, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  if (state.mood !== 'sour') {
    // Pink tongue
    ctx.fillStyle = '#FF758F';
    ctx.beginPath();
    ctx.ellipse(0, 14 + openH * 0.34, 21, Math.max(5, openH * 0.24), 0, 0, Math.PI * 2);
    ctx.fill();
    // 2 goofy white teeth
    ctx.fillStyle = '#FFFDF7';
    for (const tx of [-14, 14]) {
      roundRectPath(ctx, tx - 6, 14 - openH * 0.56, 12, 10, 3);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Spicy steam clouds!
  if (state.mood === 'spicy') {
    const puff = 1 + Math.sin(time * 18) * 0.18;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 96, -26 - Math.sin(time * 12) * 8);
      ctx.scale(puff, puff);
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.arc(side * 12, -8, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
  ctx.restore();
}

export function drawLetterCookie(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  letter: string,
  accentColor: string,
  highlight = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = highlight ? '#FF9F1C' : INK;
  ctx.lineWidth = highlight ? 4.2 : 3;

  // Soft shadow
  ctx.fillStyle = 'rgba(59,49,43,0.16)';
  ctx.beginPath();
  ctx.arc(0, 5, radius, 0, Math.PI * 2);
  ctx.fill();

  // Scalloped golden biscuit edge
  ctx.fillStyle = '#E6B26D';
  ctx.beginPath();
  const lobes = 10;
  for (let i = 0; i <= lobes * 2; i++) {
    const ang = (i * Math.PI) / lobes;
    const r = i % 2 === 0 ? radius : radius * 0.91;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream icing center disk
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.76, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tiny sprinkles around rim
  const sprinkleCols = ['#FF758F', '#FFD166', '#4ECDC4', '#9B7EDE'];
  for (let i = 0; i < 6; i++) {
    const ang = i * (Math.PI / 3) + 0.35;
    ctx.fillStyle = sprinkleCols[i % sprinkleCols.length];
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * radius * 0.84, Math.sin(ang) * radius * 0.84, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp Vietnamese letter
  drawCrispText(ctx, letter, 0, 3, {
    size: Math.round(radius * 0.96),
    weight: 800,
    font: FONT_DISPLAY,
    color: INK,
  });

  ctx.restore();
}

export function drawCloudAirship(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0,
  tilt = 0
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 2.8) * 5);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  // Rigging ropes
  ctx.strokeStyle = '#7D5A38';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-26, -18);
  ctx.lineTo(-18, 20);
  ctx.moveTo(26, -18);
  ctx.lineTo(18, 20);
  ctx.stroke();

  // Rear spinning propeller
  ctx.fillStyle = '#FFD166';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-66, -34, 6, 12 + Math.abs(Math.sin(time * 18)) * 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dirigible balloon hull
  ctx.fillStyle = verticalGrad(ctx, -68, -2, '#FF758F', 18, -14);
  ctx.beginPath();
  ctx.ellipse(0, -36, 62, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Decorative sunny cream stripe
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.ellipse(0, -36, 56, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wicker basket
  ctx.fillStyle = '#D99B52';
  roundRectPath(ctx, -28, 16, 56, 30, 10);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#9E611E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, 28);
  ctx.lineTo(26, 28);
  ctx.stroke();

  // Cute tiny pilot bear peeking out!
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillStyle = '#FFF5DC';
  ctx.beginPath();
  ctx.arc(0, 10, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-11, -1, 5, 0, Math.PI * 2);
  ctx.arc(11, -1, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-4.5, 9, 2.2, 0, Math.PI * 2);
  ctx.arc(4.5, 9, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#EF476F';
  ctx.beginPath();
  ctx.arc(0, 13, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawLetterParachute(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  letter: string,
  canopyColor: string,
  time = 0,
  bonusKind?: 'duck' | 'bubble'
): void {
  const sway = Math.sin(time * 2.6 + x * 0.02) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  // Rigging lines
  ctx.strokeStyle = '#7D5A38';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-36, -12);
  ctx.lineTo(-16, 26);
  ctx.moveTo(36, -12);
  ctx.lineTo(16, 26);
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 26);
  ctx.stroke();

  // Scalloped pastel canopy
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = bonusKind ? '#FFD166' : canopyColor;
  ctx.beginPath();
  ctx.arc(0, -12, 40, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(22, -4, 0, -14);
  ctx.quadraticCurveTo(-22, -4, -40, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(-12, -32, 12, 6, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Hanging basket or bonus toy!
  if (bonusKind === 'duck') {
    drawRubberDuck(ctx, 0, 42, 0.78, Math.sin(time * 8) * 0.08);
  } else if (bonusKind === 'bubble') {
    ctx.fillStyle = 'rgba(144, 224, 239, 0.78)';
    ctx.strokeStyle = '#48CAE4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 42, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(-8, 34, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, -28, 22, 56, 54, 15);
    ctx.fill();
    ctx.stroke();
    drawCrispText(ctx, letter, 0, 50, {
      size: 32,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
  }

  ctx.restore();
}

export function drawWordTrainLocomotive(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0,
  wheelSpin = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  // Smokestack & cute puff
  ctx.fillStyle = '#3B312B';
  roundRectPath(ctx, -56, -78, 22, 34, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  roundRectPath(ctx, -62, -84, 34, 10, 4);
  ctx.fill();
  ctx.stroke();

  const puffY = -104 - ((time * 36) % 24);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.beginPath();
  ctx.arc(-45, puffY, 12, 0, Math.PI * 2);
  ctx.arc(-32, puffY - 8, 9, 0, Math.PI * 2);
  ctx.fill();

  // Red boiler body
  ctx.fillStyle = verticalGrad(ctx, -52, 8, '#F25444', 18, -16);
  roundRectPath(ctx, -68, -48, 86, 56, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(-66, -12, 82, 8);

  // Driver cab
  ctx.fillStyle = verticalGrad(ctx, -78, 12, '#4ECDC4', 18, -14);
  roundRectPath(ctx, 10, -82, 62, 90, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  roundRectPath(ctx, 4, -90, 74, 12, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#DFF4FF';
  roundRectPath(ctx, 22, -68, 38, 34, 8);
  ctx.fill();
  ctx.stroke();

  // Front cowcatcher
  ctx.fillStyle = '#FFB703';
  ctx.beginPath();
  ctx.moveTo(-68, 8);
  ctx.lineTo(-92, 24);
  ctx.lineTo(-68, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Smiling headlamp on nose
  ctx.fillStyle = '#FFF6B8';
  ctx.beginPath();
  ctx.arc(-68, -28, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spinning coupled wheels
  for (const [wx, wr] of [
    [-42, 16],
    [-2, 16],
    [42, 21],
  ]) {
    drawTreadWheel(ctx, wx, 24 - wr + 18, wr, '#FFD166', wheelSpin);
  }

  ctx.restore();
}

export function drawWordTrainCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  letter: string | null,
  ghostLetter: string | null,
  wheelSpin = 0,
  glow = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  // Left coupling bar
  ctx.fillStyle = '#5C544E';
  ctx.fillRect(-18, 2, 20, 8);
  ctx.strokeRect(-18, 2, 20, 8);

  // Car flatbed
  ctx.fillStyle = verticalGrad(ctx, -10, 22, color, 16, -14);
  roundRectPath(ctx, 0, -4, w, 24, 9);
  ctx.fill();
  ctx.stroke();

  // Slot / Letter block sitting on car
  const bx = 10;
  const bw = w - 20;
  const bh = h;
  const by = -bh - 2;
  if (letter) {
    drawRoundedCard(ctx, bx, by, bw, bh, 18, '#FFF5D6', '#FF9F1C', 4);
    drawCrispText(ctx, letter, bx + bw * 0.5, by + bh * 0.52, {
      size: Math.round(bh * 0.56),
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });
  } else {
    ctx.fillStyle = glow ? '#FFF3B0' : 'rgba(255,253,247,0.78)';
    ctx.strokeStyle = glow ? '#FF9F1C' : '#9C8A76';
    ctx.lineWidth = glow ? 4 : 3;
    ctx.setLineDash([8, 6]);
    roundRectPath(ctx, bx, by, bw, bh, 18);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    if (ghostLetter) {
      ctx.globalAlpha = 0.34;
      drawCrispText(ctx, ghostLetter, bx + bw * 0.5, by + bh * 0.52, {
        size: Math.round(bh * 0.54),
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
      ctx.globalAlpha = 1;
    }
  }

  // Spinning wheels
  drawTreadWheel(ctx, 28, 28, 15, '#FFD166', wheelSpin);
  drawTreadWheel(ctx, w - 28, 28, 15, '#FFD166', wheelSpin);

  ctx.restore();
}

export function drawGarageOptionIcon(
  ctx: CanvasRenderingContext2D,
  kind: 'body' | 'wheel' | 'roof' | 'decal',
  id: string,
  x: number,
  y: number,
  scale = 1,
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (kind === 'body') {
    const paintMap: Record<string, string> = {
      racer: '#FF595E',
      dump: '#FFB703',
      fire: '#EF476F',
      ice_cream: '#FF9EBB',
      police: '#5AA9E6',
    };
    drawCustomVehicle(
      ctx,
      {
        body: id as 'racer' | 'dump' | 'fire' | 'ice_cream' | 'police',
        paint: paintMap[id] ?? '#FF595E',
        wheel: 'normal',
        roof: 'none',
        decal: 'none',
      },
      0,
      2,
      0.38,
      time,
      { wheelSpin: 0, shadowScale: 0.45 }
    );
  } else if (kind === 'wheel') {
    if (id === 'candy') {
      ctx.fillStyle = '#FF9EBB';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 12, i * Math.PI * 0.5, i * Math.PI * 0.5 + 0.6);
        ctx.closePath();
        ctx.fill();
      }
    } else if (id === 'gold') {
      drawTreadWheel(ctx, 0, 0, 14, '#FFD166', time * 1.4);
    } else if (id === 'monster') {
      drawTreadWheel(ctx, 0, 0, 17, '#F25444', time * 1.1);
    } else {
      drawTreadWheel(ctx, 0, 0, 13, '#E6D8C3', time * 1.2);
    }
  } else if (kind === 'roof') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    if (id === 'none') {
      ctx.strokeStyle = '#B8AFA5';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (id === 'crown') {
      drawFunnyHat(ctx, 'crown', 0, 6, 0.72, time);
    } else if (id === 'propeller') {
      drawFunnyHat(ctx, 'propeller', 0, 7, 0.68, time);
    } else if (id === 'siren') {
      ctx.fillStyle = '#5AA9E6';
      roundRectPath(ctx, -12, -8, 12, 14, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF595E';
      roundRectPath(ctx, 0, -8, 12, 14, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, -15, 5, 30, 5, 2);
      ctx.fill();
      ctx.stroke();
    } else if (id === 'ice_cream') {
      ctx.fillStyle = '#E0A458';
      ctx.beginPath();
      ctx.moveTo(-8, -1);
      ctx.lineTo(8, -1);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.arc(0, -6, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(0, -13, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Mini rocket
      ctx.rotate(Math.PI * 0.5);
      ctx.fillStyle = '#FFFDF7';
      roundRectPath(ctx, -6, -12, 12, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F25444';
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(0, -18);
      ctx.lineTo(6, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    if (id === 'none') {
      ctx.strokeStyle = '#B8AFA5';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (id === 'star') {
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 12 : 5.5;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'bolt') {
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.moveTo(2, -13);
      ctx.lineTo(-8, 1);
      ctx.lineTo(-1, 1);
      ctx.lineTo(-4, 13);
      ctx.lineTo(8, -2);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'heart') {
      ctx.fillStyle = '#FF5D8F';
      ctx.beginPath();
      ctx.arc(-5, -3, 6, 0, Math.PI * 2);
      ctx.arc(5, -3, 6, 0, Math.PI * 2);
      ctx.moveTo(-10.5, -1);
      ctx.lineTo(0, 11);
      ctx.lineTo(10.5, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      drawSillyShades(ctx, 0, 0, 0.56);
    }
  }

  ctx.restore();
}

export type TownActionIconKey =
  | 'lift_up'
  | 'lift_down'
  | 'horn'
  | 'dice'
  | 'flag'
  | 'drive_go'
  | 'reverse'
  | 'gas'
  | 'jump_boost'
  | 'biome_sunny'
  | 'biome_beach'
  | 'biome_candy'
  | 'biome_night'
  | 'sponge'
  | 'gate_open'
  | 'gate_closed'
  | 'turbo_train'
  | 'station_dino'
  | 'station_space'
  | 'station_ice'
  | 'station_beach'
  | 'arrow_left'
  | 'arrow_right';

export function drawTownActionIcon(
  ctx: CanvasRenderingContext2D,
  icon: TownActionIconKey,
  x: number,
  y: number,
  size = 32,
  time = 0
): void {
  const s = size * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (icon) {
    case 'lift_up':
    case 'lift_down': {
      const dir = icon === 'lift_up' ? -1 : 1;
      ctx.fillStyle = '#FFB703';
      roundRectPath(ctx, -s * 0.72, dir < 0 ? s * 0.25 : -s * 0.55, s * 1.44, s * 0.3, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5AA9E6';
      ctx.beginPath();
      ctx.moveTo(0, dir * s * 0.72);
      ctx.lineTo(-s * 0.44, 0);
      ctx.lineTo(s * 0.44, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'horn': {
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, -s * 0.22);
      ctx.lineTo(s * 0.28, -s * 0.58);
      ctx.lineTo(s * 0.28, s * 0.58);
      ctx.lineTo(-s * 0.65, s * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF595E';
      ctx.beginPath();
      ctx.arc(-s * 0.72, 0, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.arc(s * 0.45, 0, s * 0.28, -0.7, 0.7);
      ctx.stroke();
      break;
    }
    case 'dice': {
      ctx.rotate(-0.18);
      ctx.fillStyle = '#FFFDF7';
      roundRectPath(ctx, -s * 0.68, -s * 0.68, s * 1.36, s * 1.36, s * 0.28);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF595E';
      for (const [px, py] of [
        [-s * 0.3, -s * 0.3],
        [s * 0.3, s * 0.3],
        [0, 0],
        [-s * 0.3, s * 0.3],
        [s * 0.3, -s * 0.3],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, s * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'flag': {
      ctx.fillStyle = '#5C544E';
      ctx.fillRect(-s * 0.55, -s * 0.72, s * 0.18, s * 1.44);
      ctx.strokeRect(-s * 0.55, -s * 0.72, s * 0.18, s * 1.44);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFDF7' : INK;
          ctx.fillRect(-s * 0.37 + c * s * 0.36, -s * 0.72 + r * s * 0.36, s * 0.36, s * 0.36);
        }
      }
      ctx.strokeRect(-s * 0.37, -s * 0.72, s * 1.08, s * 0.72);
      break;
    }
    case 'drive_go':
    case 'gas':
    case 'arrow_right': {
      ctx.fillStyle = icon === 'gas' ? '#FFFDF7' : '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.6);
      ctx.lineTo(s * 0.68, 0);
      ctx.lineTo(-s * 0.55, s * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'reverse':
    case 'arrow_left': {
      ctx.fillStyle = icon === 'reverse' ? '#FFFDF7' : '#FFD166';
      ctx.beginPath();
      ctx.moveTo(s * 0.55, -s * 0.6);
      ctx.lineTo(-s * 0.68, 0);
      ctx.lineTo(s * 0.55, s * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'jump_boost': {
      ctx.fillStyle = '#FF595E';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.78);
      ctx.lineTo(s * 0.58, -s * 0.08);
      ctx.lineTo(s * 0.22, -s * 0.08);
      ctx.lineTo(s * 0.22, s * 0.68);
      ctx.lineTo(-s * 0.22, s * 0.68);
      ctx.lineTo(-s * 0.22, -s * 0.08);
      ctx.lineTo(-s * 0.58, -s * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'biome_sunny': {
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FF9F1C';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + time * 0.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.64, Math.sin(a) * s * 0.64);
        ctx.lineTo(Math.cos(a) * s * 0.86, Math.sin(a) * s * 0.86);
        ctx.stroke();
      }
      break;
    }
    case 'biome_beach': {
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -s * 0.22, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ECDC4';
      ctx.beginPath();
      ctx.moveTo(-s * 0.78, s * 0.28);
      ctx.quadraticCurveTo(-s * 0.35, -s * 0.02, 0, s * 0.28);
      ctx.quadraticCurveTo(s * 0.35, s * 0.56, s * 0.78, s * 0.22);
      ctx.lineTo(s * 0.78, s * 0.72);
      ctx.lineTo(-s * 0.78, s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'biome_candy': {
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.arc(0, -s * 0.14, s * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -s * 0.14, s * 0.28, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.38);
      ctx.lineTo(0, s * 0.82);
      ctx.stroke();
      break;
    }
    case 'biome_night': {
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(-s * 0.08, 0, s * 0.58, 0.4, Math.PI * 1.82);
      ctx.quadraticCurveTo(s * 0.06, -s * 0.08, -s * 0.08 + Math.cos(0.4) * s * 0.58, Math.sin(0.4) * s * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'sponge': {
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -s * 0.7, -s * 0.44, s * 1.4, s * 0.88, s * 0.24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E09F3E';
      for (const [px, py] of [
        [-s * 0.3, -s * 0.12],
        [s * 0.24, s * 0.12],
        [s * 0.04, -s * 0.18],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, s * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#90E0EF';
      ctx.beginPath();
      ctx.arc(s * 0.52, -s * 0.48, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'gate_open':
    case 'gate_closed': {
      ctx.fillStyle = '#5C544E';
      ctx.fillRect(-s * 0.72, -s * 0.25, s * 0.22, s * 0.9);
      ctx.strokeRect(-s * 0.72, -s * 0.25, s * 0.22, s * 0.9);
      ctx.save();
      ctx.translate(-s * 0.58, -s * 0.08);
      ctx.rotate(icon === 'gate_open' ? -0.82 : 0);
      ctx.fillStyle = '#FF595E';
      roundRectPath(ctx, 0, -s * 0.14, s * 1.32, s * 0.28, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(s * 0.3, -s * 0.11, s * 0.26, s * 0.22);
      ctx.fillRect(s * 0.84, -s * 0.11, s * 0.26, s * 0.22);
      ctx.restore();
      break;
    }
    case 'turbo_train': {
      ctx.fillStyle = '#FF595E';
      ctx.beginPath();
      ctx.moveTo(s * 0.15, -s * 0.74);
      ctx.lineTo(-s * 0.48, s * 0.08);
      ctx.lineTo(0, s * 0.08);
      ctx.lineTo(-s * 0.18, s * 0.74);
      ctx.lineTo(s * 0.52, -s * 0.1);
      ctx.lineTo(0, -s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'station_dino': {
      drawDinoEgg(ctx, 0, s * 0.04, size / 72, 1, '#D8F3DC');
      break;
    }
    case 'station_space': {
      ctx.rotate(-0.45);
      ctx.fillStyle = '#FFFDF7';
      roundRectPath(ctx, -s * 0.28, -s * 0.48, s * 0.56, s * 0.9, s * 0.24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF595E';
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, -s * 0.26);
      ctx.lineTo(0, -s * 0.78);
      ctx.lineTo(s * 0.28, -s * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5AA9E6';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'station_ice': {
      ctx.fillStyle = '#E0A458';
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, 0);
      ctx.lineTo(s * 0.36, 0);
      ctx.lineTo(0, s * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.arc(0, -s * 0.2, s * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#72EFDD';
      ctx.beginPath();
      ctx.arc(0, -s * 0.52, s * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'station_beach': {
      drawRubberDuck(ctx, 0, s * 0.08, size / 56, 0);
      break;
    }
  }

  ctx.restore();
}
