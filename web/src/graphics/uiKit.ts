export const INK = '#3B2F27';
export const FONT_DISPLAY = "'Baloo 2', 'Nunito', system-ui, sans-serif";
export const FONT_BODY = "'Nunito', 'Baloo 2', system-ui, sans-serif";

export interface CrispTextOpts {
  size: number;
  weight?: number;
  font?: string;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  outlineColor?: string;
  outlineWidth?: number;
  shadowOffsetY?: number;
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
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
  shadowOffset = 5
): void {
  ctx.save();
  if (shadowOffset > 0) {
    ctx.fillStyle = 'rgba(59, 47, 39, 0.2)';
    roundRectPath(ctx, x, y + shadowOffset, w, h, r);
    ctx.fill();
  }
  ctx.fillStyle = fill;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  // Soft inner top highlight bevel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  roundRectPath(ctx, x + 4, y + 3, w - 8, Math.min(18, h * 0.28), Math.max(4, r - 4));
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.2;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.restore();
}

export function drawCrispText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: CrispTextOpts
): void {
  ctx.save();
  const weight = opts.weight ?? 800;
  const font = opts.font ?? FONT_DISPLAY;
  ctx.font = `${weight} ${opts.size}px ${font}`;
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = opts.baseline ?? 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (opts.shadowOffsetY) {
    ctx.fillStyle = 'rgba(59, 47, 39, 0.25)';
    ctx.fillText(text, x, y + opts.shadowOffsetY);
  }
  if (opts.outlineColor && opts.outlineWidth) {
    ctx.strokeStyle = opts.outlineColor;
    ctx.lineWidth = opts.outlineWidth;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = opts.color ?? INK;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawPillBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
  label: string,
  textColor = INK
): void {
  drawRoundedCard(ctx, cx - w * 0.5, cy - h * 0.5, w, h, h * 0.5, fill, INK, 3);
  drawCrispText(ctx, label, cx, cy + 1, {
    size: Math.max(12, Math.round(h * 0.44)),
    weight: 800,
    font: FONT_DISPLAY,
    color: textColor,
  });
}

export function drawSoftShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.24
): void {
  ctx.save();
  ctx.fillStyle = `rgba(43, 35, 29, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(4, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawIconPlay(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color = '#FFFDF7'): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.36, -size * 0.52);
  ctx.lineTo(size * 0.54, 0);
  ctx.lineTo(-size * 0.36, size * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawIconArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  dir: 'left' | 'right' | 'up',
  color = INK
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (dir === 'left') ctx.rotate(Math.PI);
  else if (dir === 'up') ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, size * 0.19);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.42, 0);
  ctx.lineTo(size * 0.42, 0);
  ctx.moveTo(size * 0.08, -size * 0.34);
  ctx.lineTo(size * 0.42, 0);
  ctx.lineTo(size * 0.08, size * 0.34);
  ctx.stroke();
  ctx.restore();
}

export function drawIconWrench(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color = INK): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.65);
  ctx.fillStyle = '#B8C4CC';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, -size * 0.14, -size * 0.44, size * 0.28, size * 0.88, size * 0.1);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(0, -size * 0.42, size * 0.25, 0.28 * Math.PI, 2.2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawIconSpeaker(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color = INK): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.42, -size * 0.18);
  ctx.lineTo(-size * 0.12, -size * 0.18);
  ctx.lineTo(size * 0.16, -size * 0.42);
  ctx.lineTo(size * 0.16, size * 0.42);
  ctx.lineTo(-size * 0.12, size * 0.18);
  ctx.lineTo(-size * 0.42, size * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(size * 0.22, 0, size * 0.24, -0.7, 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(size * 0.22, 0, size * 0.4, -0.62, 0.62);
  ctx.stroke();
  ctx.restore();
}

export function drawIconDice(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.12);
  const s = size * 0.88;
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundRectPath(ctx, -s * 0.5, -s * 0.5, s, s, s * 0.22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F25444';
  const pips: Array<[number, number]> = [
    [-0.22, -0.22],
    [0.22, -0.22],
    [0, 0],
    [-0.22, 0.22],
    [0.22, 0.22],
  ];
  for (const [px, py] of pips) {
    ctx.beginPath();
    ctx.arc(px * s, py * s, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawIconDrop(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#4CC9F0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.52);
  ctx.bezierCurveTo(size * 0.44, -size * 0.04, size * 0.42, size * 0.5, 0, size * 0.52);
  ctx.bezierCurveTo(-size * 0.42, size * 0.5, -size * 0.44, -size * 0.04, 0, -size * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(-size * 0.14, size * 0.12, size * 0.08, size * 0.16, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawIconFlame(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#FF595E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.54);
  ctx.quadraticCurveTo(size * 0.46, -size * 0.12, size * 0.34, size * 0.34);
  ctx.quadraticCurveTo(0, size * 0.56, -size * 0.34, size * 0.34);
  ctx.quadraticCurveTo(-size * 0.46, -size * 0.12, 0, -size * 0.54);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.22);
  ctx.quadraticCurveTo(size * 0.2, 0, size * 0.16, size * 0.26);
  ctx.quadraticCurveTo(0, size * 0.38, -size * 0.16, size * 0.26);
  ctx.quadraticCurveTo(-size * 0.2, 0, 0, -size * 0.22);
  ctx.fill();
  ctx.restore();
}
