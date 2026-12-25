import { SPRITE_ASSETS, SPRITE_SIZES, type SpriteId } from './sprites.generated';
import { drawFallbackSprite } from '../graphics/fallbackSprites';

export type { SpriteId };

const cache = new Map<SpriteId, HTMLImageElement>();
let preloadPromise: Promise<void> | null = null;

export function preloadSprites(): Promise<void> {
  if (preloadPromise) return preloadPromise;
  if (typeof Image === 'undefined') {
    preloadPromise = Promise.resolve();
    return preloadPromise;
  }
  const entries = (Object.entries(SPRITE_ASSETS) as Array<[SpriteId, string | undefined]>).filter(
    (entry): entry is [SpriteId, string] => typeof entry[1] === 'string' && entry[1].length > 0
  );
  preloadPromise = Promise.all(
    entries.map(
      ([id, src]) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            cache.set(id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = src;
        })
    )
  ).then(() => undefined);
  return preloadPromise;
}

export function getSprite(id: SpriteId): HTMLImageElement | null {
  return cache.get(id) ?? null;
}

export function getSpriteAspect(id: SpriteId): number {
  const s = SPRITE_SIZES[id];
  if (!s || s.h <= 0) return 1;
  return s.w / s.h;
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  id: SpriteId,
  cx: number,
  cy: number,
  targetW: number,
  targetH?: number,
  opts?: {
    rotation?: number;
    flipX?: boolean;
    alpha?: number;
    scaleX?: number;
    scaleY?: number;
  }
): void {
  const img = cache.get(id);
  const sz = SPRITE_SIZES[id] ?? { w: targetW, h: targetH ?? targetW };
  const aspect = sz.h > 0 ? sz.w / sz.h : 1;
  const drawW = targetW;
  const drawH = targetH ?? drawW / aspect;

  ctx.save();
  if (opts?.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  ctx.translate(cx, cy);
  if (opts?.rotation) ctx.rotate(opts.rotation);
  const sx = (opts?.flipX ? -1 : 1) * (opts?.scaleX ?? 1);
  const sy = opts?.scaleY ?? 1;
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);

  if (img) {
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
    return;
  }

  if (drawFallbackSprite(ctx, id, drawW, drawH)) {
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(217,167,106,0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(drawW, drawH) * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a full-bleed hand-painted 16:9 background with gentle horizontal parallax looping.
 */
export function drawBgCover(
  ctx: CanvasRenderingContext2D,
  id: SpriteId,
  bounds: { left: number; top: number; width: number; height: number },
  parallaxOffsetX = 0
): void {
  const img = cache.get(id);
  if (!img) {
    ctx.fillStyle = '#FAF3E3';
    ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
    return;
  }
  const tileW = Math.max(bounds.width, bounds.height * (16 / 9));
  const tileH = tileW * (9 / 16);
  const drawY = bounds.top + (bounds.height - tileH) * 0.5;
  const shift = ((parallaxOffsetX % tileW) + tileW) % tileW;
  const startX = bounds.left - shift;
  for (let x = startX; x < bounds.left + bounds.width; x += tileW - 2) {
    ctx.drawImage(img, x, drawY, tileW, tileH);
  }
}
