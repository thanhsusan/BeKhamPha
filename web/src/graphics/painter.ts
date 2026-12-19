export const INK = '#3B312B';
export const FONT_DISPLAY = "'Baloo 2', 'Nunito', sans-serif";
export const FONT_BODY = "'Nunito', 'Baloo 2', sans-serif";

export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry = Math.max(4, rx * 0.2),
  alpha = 0.16
): void {
  ctx.save();
  ctx.fillStyle = `rgba(59, 49, 43, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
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
    ctx.fillStyle = 'rgba(59, 49, 43, 0.16)';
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
    ctx.save();
    ctx.fillStyle = 'rgba(59, 49, 43, 0.16)';
    roundRectPath(ctx, x, y + shadowOffset, w, h, r);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();

  // Subtle top gloss highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  roundRectPath(ctx, x + 5, y + 4, w - 10, Math.min(14, h * 0.16), Math.max(4, r - 4));
  ctx.fill();

  roundRectPath(ctx, x, y, w, h, r);
  ctx.lineWidth = 3.2;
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
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  roundRectPath(ctx, -w / 2 + 4, -h / 2 + 3, w - 8, Math.min(12, h * 0.25), Math.max(4, radius - 4));
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  roundRectPath(ctx, -w / 2 + 4, h / 2 - Math.min(10, h * 0.2), w - 8, Math.min(8, h * 0.16), 4);
  ctx.fill();
  // Subtle wooden inner bevel line
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, Math.max(4, radius - 5));
  ctx.stroke();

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
      outlineColor: 'rgba(255,255,255,0.45)',
      outlineWidth: 2,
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

  // Soft drop shadow
  ctx.save();
  ctx.translate(0, 5);
  traceSilhouette();
  ctx.fillStyle = 'rgba(90, 169, 230, 0.16)';
  ctx.fill();
  ctx.restore();

  traceSilhouette();
  ctx.fillStyle = opts?.tint ?? '#FFFFFF';
  ctx.fill();
  if (opts?.outlined) {
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  if (opts?.withFace) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-11, -2, 2.8, 0, Math.PI * 2);
    ctx.arc(11, -2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 1, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(242,107,91,0.35)';
    ctx.beginPath();
    ctx.arc(-18, 2, 4, 0, Math.PI * 2);
    ctx.arc(18, 2, 4, 0, Math.PI * 2);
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
      ctx.lineWidth = Math.max(2.2, radius * 0.35);
      ctx.lineCap = 'round';
      if (happy) {
        ctx.arc(ex, cy + radius * 0.2, radius * 0.75, Math.PI * 1.15, Math.PI * 1.85);
      } else {
        ctx.moveTo(ex - radius * 0.75, cy);
        ctx.lineTo(ex + radius * 0.75, cy);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();

      const px = ex + Math.max(-radius * 0.32, Math.min(radius * 0.32, lookX));
      const py = cy + Math.max(-radius * 0.32, Math.min(radius * 0.32, lookY));
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(px, py, radius * 0.52, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px - radius * 0.16, py - radius * 0.18, radius * 0.19, 0, Math.PI * 2);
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

  // Tail
  ctx.fillStyle = '#5DBE6E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, 22);
  ctx.quadraticCurveTo(-48, 28, -46, 8);
  ctx.quadraticCurveTo(-36, 12, -22, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back spikes
  ctx.fillStyle = '#FFB703';
  for (const [sx, sy] of [
    [-26, -8],
    [-29, 6],
    [-25, 18],
  ]) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6);
    ctx.lineTo(sx - 10, sy);
    ctx.lineTo(sx, sy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Body
  ctx.fillStyle = '#6BCB77';
  ctx.beginPath();
  ctx.ellipse(0, 14, 28, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch
  ctx.fillStyle = '#E8F8B8';
  ctx.beginPath();
  ctx.ellipse(4, 17, 16, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Waving tiny arm
  ctx.save();
  ctx.translate(22, 8);
  ctx.rotate(speaking ? Math.sin(t * 10) * 0.45 : Math.sin(t * 3) * 0.15);
  ctx.fillStyle = '#6BCB77';
  ctx.beginPath();
  ctx.ellipse(8, 0, 10, 6, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Head
  ctx.fillStyle = '#6BCB77';
  ctx.beginPath();
  ctx.ellipse(2, -16, 26, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Explorer cap
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(0, -30, 19, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F26B5B';
  ctx.beginPath();
  ctx.ellipse(12, -29, 13, 4.5, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(242, 107, 91, 0.42)';
  ctx.beginPath();
  ctx.arc(-11, -9, 5, 0, Math.PI * 2);
  ctx.arc(17, -9, 5, 0, Math.PI * 2);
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

export function drawDumpTruck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  headlightsOn = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (headlightsOn) {
    const grad = ctx.createLinearGradient(54, 4, 170, 20);
    grad.addColorStop(0, 'rgba(255, 234, 133, 0.65)');
    grad.addColorStop(1, 'rgba(255, 234, 133, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(52, -2);
    ctx.lineTo(175, -26);
    ctx.lineTo(175, 34);
    ctx.lineTo(52, 12);
    ctx.closePath();
    ctx.fill();
  }

  // Grounded contact shadow
  drawContactShadow(ctx, 2, 34, 52, 8, 0.2);

  // Dump bed
  ctx.fillStyle = '#FFB703';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-54, -28);
  ctx.lineTo(8, -28);
  ctx.lineTo(8, 12);
  ctx.lineTo(-48, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bed highlight stripe & structural ribs
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.fillRect(-46, -24, 48, 6);
  ctx.strokeStyle = 'rgba(181,125,64,0.45)';
  ctx.lineWidth = 2.4;
  for (const rx of [-32, -16, -2]) {
    ctx.beginPath();
    ctx.moveTo(rx, -20);
    ctx.lineTo(rx, 8);
    ctx.stroke();
  }

  // Cab
  ctx.fillStyle = '#FB8500';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  roundRectPath(ctx, 10, -24, 42, 36, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRectPath(ctx, 14, -21, 34, 7, 4);
  ctx.fill();

  // Window with diagonal glass gloss
  ctx.fillStyle = '#B8E8FC';
  roundRectPath(ctx, 18, -18, 24, 16, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(22, -5);
  ctx.lineTo(29, -15);
  ctx.moveTo(28, -5);
  ctx.lineTo(35, -15);
  ctx.stroke();

  // Chassis
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.fillStyle = '#524842';
  roundRectPath(ctx, -50, 10, 104, 12, 5);
  ctx.fill();
  ctx.stroke();

  // Headlight
  ctx.fillStyle = headlightsOn ? '#FFF59D' : '#FFE082';
  ctx.beginPath();
  ctx.arc(51, 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wheels with hub bolt
  for (const wx of [-30, 32]) {
    ctx.fillStyle = '#3B312B';
    ctx.beginPath();
    ctx.arc(wx, 22, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E6D8C3';
    ctx.beginPath();
    ctx.arc(wx, 22, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8A7B6D';
    ctx.beginPath();
    ctx.arc(wx, 22, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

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

  drawContactShadow(ctx, -2, 30, 52, 7, 0.2);

  ctx.fillStyle = '#F25444';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  roundRectPath(ctx, -56, -24, 108, 38, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRectPath(ctx, -50, -21, 96, 7, 4);
  ctx.fill();

  ctx.fillStyle = '#FFF9EE';
  ctx.fillRect(-54, -2, 104, 8);

  // Ladder with rungs on top
  ctx.fillStyle = '#D9DEE3';
  roundRectPath(ctx, -52, -34, 66, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#6C757D';
  ctx.lineWidth = 2;
  for (let rx = -44; rx <= 6; rx += 10) {
    ctx.beginPath();
    ctx.moveTo(rx, -33);
    ctx.lineTo(rx, -25);
    ctx.stroke();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillStyle = '#B8E8FC';
  roundRectPath(ctx, 20, -18, 25, 16, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(24, -5);
  ctx.lineTo(31, -15);
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  const flash = sirenOn && Math.sin(time * 18) > 0;
  ctx.fillStyle = flash ? '#5AA9E6' : '#FFD166';
  roundRectPath(ctx, 22, -34, 14, 10, 4);
  ctx.fill();
  ctx.stroke();
  if (sirenOn) {
    ctx.fillStyle = flash ? 'rgba(90,169,230,0.42)' : 'rgba(255,100,90,0.42)';
    ctx.beginPath();
    ctx.arc(29, -30, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const wx of [-32, 30]) {
    ctx.fillStyle = '#3B312B';
    ctx.beginPath();
    ctx.arc(wx, 18, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F7EFE0';
    ctx.beginPath();
    ctx.arc(wx, 18, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F25444';
    ctx.beginPath();
    ctx.arc(wx, 18, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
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

  drawContactShadow(ctx, 0, 28, 54, 7, 0.2);

  ctx.fillStyle = '#524842';
  roundRectPath(ctx, 20, -40, 14, 22, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4ECDC4';
  roundRectPath(ctx, -18, -22, 62, 34, 10);
  ctx.fill();
  ctx.stroke();
  // Boiler brass band & glossy highlight
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(6, -22, 8, 34);
  ctx.strokeRect(6, -22, 8, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  roundRectPath(ctx, -14, -18, 52, 6, 3);
  ctx.fill();

  ctx.fillStyle = '#FF6B6B';
  roundRectPath(ctx, -50, -38, 36, 50, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFD166';
  roundRectPath(ctx, -54, -44, 44, 10, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFF9EE';
  roundRectPath(ctx, -42, -29, 18, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,169,230,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-39, -17);
  ctx.lineTo(-31, -26);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.moveTo(44, -6);
  ctx.lineTo(56, 12);
  ctx.lineTo(44, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const wx of [-32, 0, 28]) {
    ctx.fillStyle = '#3B312B';
    ctx.beginPath();
    ctx.arc(wx, 17, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(wx + Math.cos(time * 4) * 3, 17 + Math.sin(time * 4) * 3, 3.5, 0, Math.PI * 2);
    ctx.fill();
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
    const fH = 28 + Math.sin(time * 40) * 9;
    ctx.fillStyle = '#FF595E';
    ctx.beginPath();
    ctx.moveTo(-14, 34);
    ctx.lineTo(0, 34 + fH + 8);
    ctx.lineTo(14, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.moveTo(-7, 34);
    ctx.lineTo(0, 34 + fH * 0.65);
    ctx.lineTo(7, 34);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#F26B5B';
  ctx.beginPath();
  ctx.moveTo(-18, 14);
  ctx.lineTo(-32, 36);
  ctx.lineTo(-14, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(18, 14);
  ctx.lineTo(32, 36);
  ctx.lineTo(14, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFF9EE';
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(25, -15, 20, 32);
  ctx.lineTo(-20, 32);
  ctx.quadraticCurveTo(-25, -15, 0, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F26B5B';
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(14, -30, 16, -20);
  ctx.lineTo(-16, -20);
  ctx.quadraticCurveTo(-14, -30, 0, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5AA9E6';
  ctx.beginPath();
  ctx.arc(0, 2, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(-4, -2, 3.5, 5, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.ellipse(-9, 8, 4.5, 16, 0.08, 0, Math.PI * 2);
  ctx.fill();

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

  drawContactShadow(ctx, -2, 41, 28, 6, 0.18);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-18, 10);
  ctx.quadraticCurveTo(-50, 18, -48, -2);
  ctx.quadraticCurveTo(-30, 2, -16, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute tiny back spikes on T-Rex
  ctx.fillStyle = '#FFB703';
  for (const [sx, sy] of [[-26, -1], [-18, -10], [-10, -18]]) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 6, sy - 6);
    ctx.lineTo(sx + 2, sy - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = color;

  ctx.beginPath();
  ctx.ellipse(-4, 12, 24, 22, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#E8F8B8';
  ctx.beginPath();
  ctx.ellipse(2, 14, 12, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const lx of [-14, 6]) {
    ctx.fillStyle = color;
    roundRectPath(ctx, lx, 26, 11, 14, 5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = color;
  roundRectPath(ctx, -6, -34, 42, 28, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(242,107,91,0.35)';
  ctx.beginPath();
  ctx.arc(10, -14, 4.5, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 18, -23, 0, 5, 1, 0, (time % 3.8) > 3.65, happy);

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

  drawContactShadow(ctx, -2, 42, 26, 5.5, 0.17);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-18, 16);
  ctx.quadraticCurveTo(-52, 22, -48, 8);
  ctx.quadraticCurveTo(-28, 8, -12, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-4, 16, 26, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.beginPath();
  ctx.arc(-12, 11, 5.5, 0, Math.PI * 2);
  ctx.arc(0, 8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;

  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.quadraticCurveTo(16, -18, 18, -36);
  ctx.lineTo(30, -34);
  ctx.quadraticCurveTo(26, -12, 20, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(26, -38, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawEyes(ctx, 29, -40, 0, 4, 1, 0, (time % 4.3) > 4.15, happy);

  for (const lx of [-18, 6]) {
    roundRectPath(ctx, lx, 28, 10, 14, 4);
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

  drawContactShadow(ctx, -2, 39, 28, 5.5, 0.17);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-6, 12, 28, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FB8500';
  ctx.beginPath();
  ctx.arc(-14, 6, 4.5, 0, Math.PI * 2);
  ctx.arc(-2, 4, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FB8500';
  ctx.beginPath();
  ctx.arc(16, -8, 20, -Math.PI * 0.6, Math.PI * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  roundRectPath(ctx, 8, -14, 30, 22, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFF9EE';
  ctx.beginPath();
  ctx.moveTo(26, -12);
  ctx.lineTo(38, -24);
  ctx.lineTo(32, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawEyes(ctx, 24, -5, 0, 4.2, 1, 0, (time % 3.9) > 3.75, happy);

  for (const lx of [-20, 4]) {
    ctx.fillStyle = color;
    roundRectPath(ctx, lx, 26, 10, 13, 4);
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

  drawContactShadow(ctx, 0, 32, 22, 5, 0.16);

  ctx.save();
  ctx.translate(-22, 8);
  ctx.rotate(Math.sin(time * (happy ? 14 : 6)) * 0.4);
  ctx.fillStyle = '#E09F5A';
  roundRectPath(ctx, -16, -4, 18, 8, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#F4C07A';
  ctx.beginPath();
  ctx.ellipse(0, 14, 24, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F26B5B';
  roundRectPath(ctx, -12, -2, 26, 7, 3);
  ctx.fill();
  ctx.stroke();
  // Cute golden collar bell tag
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(4, 7, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F4C07A';
  ctx.beginPath();
  ctx.arc(4, -14, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#C97A3D';
  ctx.beginPath();
  ctx.ellipse(-16, -12, 7, 14, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(24, -12, 7, 14, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawEyes(ctx, 4, -17, 15, 4.4, 0, 0, (time % 3.5) > 3.35, happy);

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(4, -9, 5, 3.5, 0, 0, Math.PI * 2);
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

  drawContactShadow(ctx, -4, 41, 28, 5.5, 0.17);

  ctx.fillStyle = '#8FBCE6';
  ctx.beginPath();
  ctx.ellipse(-6, 12, 28, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#73A6D6';
  ctx.beginPath();
  ctx.ellipse(4, -8, 16, 20, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Soft inner pink ear
  ctx.fillStyle = '#F4B6C2';
  ctx.beginPath();
  ctx.ellipse(5, -7, 9, 13, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#8FBCE6';
  ctx.beginPath();
  ctx.arc(16, -12, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(31, -12);
  ctx.quadraticCurveTo(48, -6, 44, 14);
  ctx.lineTo(34, 14);
  ctx.quadraticCurveTo(37, 0, 26, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Tiny cute ivory tusk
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
    roundRectPath(ctx, lx, 26, 11, 14, 4);
    ctx.fill();
    ctx.stroke();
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
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;

  drawContactShadow(ctx, 0, 34, 24, 5, 0.18);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy curved highlight & lower crescent shade
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-9, -15, 6, 11, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(181,125,64,0.12)';
  ctx.beginPath();
  ctx.arc(0, 12, 22, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.fill();

  ctx.fillStyle = '#8CD790';
  ctx.beginPath();
  ctx.arc(-10, -10, 6, 0, Math.PI * 2);
  ctx.arc(11, 6, 7, 0, Math.PI * 2);
  ctx.arc(-6, 16, 5, 0, Math.PI * 2);
  ctx.fill();

  // Cozy warm twig nest base
  ctx.fillStyle = '#B57D40';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 30, 28, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (crackStage >= 1) {
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.lineTo(-6, 5);
    ctx.lineTo(2, -4);
    ctx.stroke();
  }
  if (crackStage >= 2) {
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(12, 6);
    ctx.lineTo(22, -2);
    ctx.stroke();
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
  ctx.save();
  ctx.translate(x, y);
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

  drawContactShadow(ctx, 0, 46, 26, 5.5, 0.14);

  // Subtle neck & shirt collar
  ctx.fillStyle = '#FAD3B2';
  ctx.fillRect(-6, 0, 12, 9);
  ctx.fillStyle = shirtColors[role];
  roundRectPath(ctx, -24, 6, 48, 38, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.arc(0, 6, 10, 0, Math.PI);
  ctx.fill();
  if (role === 'boy') {
    ctx.fillStyle = '#F26B5B';
    ctx.beginPath();
    ctx.arc(0, 23, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute tiny ears
  ctx.fillStyle = '#FAD3B2';
  ctx.beginPath();
  ctx.arc(-22, -15, 4.5, 0, Math.PI * 2);
  ctx.arc(22, -15, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FAD3B2';
  ctx.beginPath();
  ctx.arc(0, -16, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = hairColors[role];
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
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, -21, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Soft hair shine arc
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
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

  ctx.fillStyle = 'rgba(242, 107, 91, 0.35)';
  ctx.beginPath();
  ctx.arc(-11, -9, 4, 0, Math.PI * 2);
  ctx.arc(11, -9, 4, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 0, -16, 15, 3.5, 0, 0, (time % 4.0) > 3.85, happy);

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
  time = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;

  drawContactShadow(ctx, 0, 50, 54, 9, 0.18);

  // Rising warm curling steam ribbons
  if (bubbling) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const sx = i * 20;
      const lift = (time * 24 + (i + 1) * 14) % 34;
      ctx.globalAlpha = Math.max(0.15, 1 - lift / 36);
      ctx.beginPath();
      ctx.moveTo(sx, -28 - lift * 0.5);
      ctx.quadraticCurveTo(sx + Math.sin(time * 4 + i) * 9, -40 - lift * 0.7, sx - i * 4, -52 - lift);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.fillStyle = '#D9534F';
  roundRectPath(ctx, -64, -12, 16, 14, 6);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 48, -12, 16, 14, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F26B5B';
  roundRectPath(ctx, -52, -18, 104, 64, 18);
  ctx.fill();
  ctx.stroke();
  // Specular ceramic pot shine
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRectPath(ctx, -40, -6, 14, 38, 7);
  ctx.fill();

  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.ellipse(0, -18, 48, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (bubbling) {
    ctx.fillStyle = '#6BCB77';
    ctx.beginPath();
    ctx.arc(-14, -17, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FB8500';
    ctx.beginPath();
    ctx.arc(16, -15, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF9EE';
    for (let i = 0; i < 3; i++) {
      const bx = -22 + i * 22;
      const br = 4 + Math.abs(Math.sin(time * 4 + i)) * 3;
      ctx.beginPath();
      ctx.arc(bx, -18, br, 0, Math.PI * 2);
      ctx.fill();
    }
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
    ctx.fillStyle = '#6BCB77';
    ctx.beginPath();
    ctx.ellipse(-4, -22, 6, 11, -0.3, 0, Math.PI * 2);
    ctx.ellipse(4, -22, 6, 11, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FB8500';
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(14, -14);
    ctx.lineTo(0, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Carrot ridge marks & highlight
    ctx.strokeStyle = 'rgba(181, 80, 0, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(2, -4);
    ctx.moveTo(-2, 7);
    ctx.lineTo(5, 7);
    ctx.stroke();
  } else if (kind === 'tomato') {
    ctx.fillStyle = '#F25444';
    ctx.beginPath();
    ctx.arc(0, 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.46)';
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
    ctx.fillStyle = '#8CD790';
    roundRectPath(ctx, -7, 4, 14, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#40916C';
    ctx.beginPath();
    ctx.arc(-10, -4, 12, 0, Math.PI * 2);
    ctx.arc(10, -4, 12, 0, Math.PI * 2);
    ctx.arc(0, -14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6BCB77';
    ctx.beginPath();
    ctx.arc(-4, -17, 4, 0, Math.PI * 2);
    ctx.arc(8, -6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'corn') {
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224,122,34,0.42)';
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
    ctx.fillStyle = '#6BCB77';
    ctx.beginPath();
    ctx.ellipse(-10, 8, 7, 16, -0.3, 0, Math.PI * 2);
    ctx.ellipse(10, 8, 7, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFB703';
    ctx.beginPath();
    ctx.arc(2, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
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
  ctx.rotate(tilted ? -0.35 : 0);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  // Handle
  ctx.beginPath();
  ctx.arc(-18, -4, 16, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  // Spout + rose sprinkler head
  ctx.fillStyle = '#5AA9E6';
  ctx.beginPath();
  ctx.moveTo(18, 4);
  ctx.lineTo(44, -14);
  ctx.lineTo(48, -6);
  ctx.lineTo(20, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.ellipse(47, -10, 5, 9, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Body with specular stripe
  ctx.fillStyle = '#7BDFF2';
  roundRectPath(ctx, -20, -14, 42, 34, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  roundRectPath(ctx, -14, -9, 10, 22, 5);
  ctx.fill();
  ctx.restore();
}

export function drawTeddyBear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  mood: 'sad' | 'happy' = 'happy'
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  drawContactShadow(ctx, 0, 40, 26, 6, 0.14);

  ctx.fillStyle = '#C98A5B';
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

  ctx.fillStyle = '#C98A5B';
  ctx.beginPath();
  ctx.ellipse(0, 14, 24, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cozy cream belly patch
  ctx.fillStyle = '#F3D5B5';
  ctx.beginPath();
  ctx.ellipse(0, 16, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Satin red bow tie
  ctx.fillStyle = '#F26B5B';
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

  ctx.fillStyle = '#C98A5B';
  ctx.beginPath();
  ctx.arc(0, -16, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(242,107,91,0.34)';
  ctx.beginPath();
  ctx.arc(-12, -13, 4.5, 0, Math.PI * 2);
  ctx.arc(12, -13, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F3D5B5';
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

  ctx.restore();
}
