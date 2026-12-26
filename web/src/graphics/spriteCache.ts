import type { ViewportTransform } from '../engine/physics';

export interface StaticLayerBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface StaticLayerOptions {
  pixelW: number;
  pixelH: number;
  dpr: number;
  viewport: ViewportTransform;
  stateKey: string;
  vignette?: HTMLCanvasElement | null;
  bounds: StaticLayerBounds;
}

function canUseOffscreenCanvas(): boolean {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

/**
 * Reusable single-canvas opaque backdrop cache baked at exact device-pixel resolution.
 * Eliminates redundant full-screen pattern/gradient overdraw and static vector tessellation.
 * Call `clear()` in scene `exit()` so only the active scene occupies VRAM.
 */
export class StaticLayerCache {
  private canvas: HTMLCanvasElement | null = null;
  private key = '';

  draw(
    targetCtx: CanvasRenderingContext2D,
    opts: StaticLayerOptions,
    painter: (offCtx: CanvasRenderingContext2D) => void
  ): void {
    const { pixelW, pixelH, dpr, viewport, stateKey, vignette, bounds } = opts;
    if (!canUseOffscreenCanvas() || pixelW <= 0 || pixelH <= 0) {
      painter(targetCtx);
      return;
    }

    const nextKey = `${pixelW}x${pixelH}_${dpr.toFixed(3)}_${Math.round(viewport.offsetX)}_${Math.round(viewport.offsetY)}_${viewport.scale.toFixed(4)}_${stateKey}`;
    if (!this.canvas || this.key !== nextKey) {
      if (!this.canvas) {
        this.canvas = document.createElement('canvas');
      }
      if (this.canvas.width !== pixelW || this.canvas.height !== pixelH) {
        this.canvas.width = pixelW;
        this.canvas.height = pixelH;
      }
      const octx = this.canvas.getContext('2d', { alpha: false });
      if (!octx) {
        painter(targetCtx);
        return;
      }
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      octx.save();
      octx.translate(viewport.offsetX, viewport.offsetY);
      octx.scale(viewport.scale, viewport.scale);
      painter(octx);
      if (vignette) {
        octx.drawImage(vignette, bounds.left, bounds.top, bounds.width, bounds.height);
      }
      octx.restore();
      this.key = nextKey;
    }

    targetCtx.save();
    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
    targetCtx.drawImage(this.canvas, 0, 0);
    targetCtx.restore();
  }

  clear(): void {
    if (this.canvas) {
      this.canvas.width = 0;
      this.canvas.height = 0;
      this.canvas = null;
    }
    this.key = '';
  }
}

/**
 * Bounded LRU sprite cache for small alpha-blended vector props (glossy spheres, screws, gears, chrome icons).
 * Evicts the single oldest canvas entry when full so VRAM stays bounded with zero frame-spike full clears.
 */
export class BoundedSpriteCache {
  private entries = new Map<string, HTMLCanvasElement>();
  private maxEntries: number;

  constructor(maxEntries = 110) {
    this.maxEntries = Math.max(8, maxEntries);
  }

  getOrBake(
    key: string,
    logicalW: number,
    logicalH: number,
    scale: number,
    drawFn: (octx: CanvasRenderingContext2D) => void
  ): HTMLCanvasElement | null {
    if (!canUseOffscreenCanvas()) return null;

    const existing = this.entries.get(key);
    if (existing) {
      // Touch for LRU ordering
      this.entries.delete(key);
      this.entries.set(key, existing);
      return existing;
    }

    const pxW = Math.max(1, Math.ceil(logicalW * scale));
    const pxH = Math.max(1, Math.ceil(logicalH * scale));
    const off = document.createElement('canvas');
    off.width = pxW;
    off.height = pxH;
    const octx = off.getContext('2d');
    if (!octx) return null;

    octx.setTransform(scale, 0, 0, scale, 0, 0);
    drawFn(octx);

    if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        const oldest = this.entries.get(oldestKey);
        this.entries.delete(oldestKey);
        if (oldest) {
          oldest.width = 0;
          oldest.height = 0;
        }
      }
    }
    this.entries.set(key, off);
    return off;
  }

  clear(): void {
    for (const c of this.entries.values()) {
      c.width = 0;
      c.height = 0;
    }
    this.entries.clear();
  }
}

export const sharedSpriteCache = new BoundedSpriteCache(110);
