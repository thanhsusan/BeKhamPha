import { DifficultyLevel, store, WorldId } from '../state/store';
import { resumeSharedAudio, soundEngine, suspendSharedAudio } from '../audio/soundEngine';
import { musicEngine } from '../audio/musicEngine';
import { narration, SpeakState } from '../audio/narration';
import { updateManager } from '../update/updateManager';
import { ParticleSystem } from './particles';
import {
  LOGICAL_H,
  LOGICAL_W,
  ViewportTransform,
  computeViewport,
  screenToWorld,
} from './physics';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  roundRectPath,
} from '../graphics/uiKit';
import { POK_PALETTE, drawMontessoriCharacter, drawWoodPanel } from '../graphics/pokArt';
import { StaticLayerCache, sharedSpriteCache } from '../graphics/spriteCache';

export type SceneId =
  | 'shelf'
  | 'marble'
  | 'dinoisland'
  | 'busyboard'
  | 'blobs'
  | 'tangram'
  | 'blocks'
  | 'home';

export interface PointerEventData {
  id: number;
  x: number;
  y: number;
}

export interface Scene {
  id: SceneId;
  title: string;
  hideBackButton?: boolean;
  levelWorldId?: WorldId;
  onBack?: () => boolean;
  enter(app: GameApp): void;
  exit(): void;
  update(dt: number, time: number): void;
  render(ctx: CanvasRenderingContext2D, time: number): void;
  onPointerDown(ev: PointerEventData): void;
  onPointerMove(ev: PointerEventData): void;
  onPointerUp(ev: PointerEventData): void;
  onWheel?: (deltaY: number, x: number, y: number) => void;
  onLevelChange?: (level: DifficultyLevel) => void;
  getRepeatInstruction(): string;
  getRepeatClipId?: () => string | undefined;
}

export interface VisibleWorldBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

let visibleBounds: VisibleWorldBounds = {
  left: -120,
  top: -80,
  right: LOGICAL_W + 120,
  bottom: LOGICAL_H + 80,
  width: LOGICAL_W + 240,
  height: LOGICAL_H + 160,
};

export function getVisibleWorldBounds(): VisibleWorldBounds {
  return visibleBounds;
}

export function computeRenderDpr(cssWidth: number, cssHeight: number, rawDpr = 1): number {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  let dpr = Math.min(1.45, Math.max(1, rawDpr || 1));
  const pixelBudget = 1_380_000;
  const maxByBudget = Math.sqrt(pixelBudget / (safeW * safeH));
  if (maxByBudget < dpr) {
    dpr = Math.max(1.0, maxByBudget);
  }
  return dpr;
}

const backdropGradCache = new Map<string, CanvasGradient>();

export function fillFullBackdrop(
  ctx: CanvasRenderingContext2D,
  topColor: string,
  bottomColor: string,
  midColor?: string
): void {
  const b = visibleBounds;
  const key = `${topColor}|${midColor ?? ''}|${bottomColor}|${Math.round(b.top)}|${Math.round(b.height)}`;
  let g = backdropGradCache.get(key);
  if (!g) {
    if (backdropGradCache.size > 24) backdropGradCache.clear();
    g = ctx.createLinearGradient(0, b.top, 0, b.bottom);
    g.addColorStop(0, topColor);
    if (midColor) g.addColorStop(0.55, midColor);
    g.addColorStop(1, bottomColor);
    backdropGradCache.set(key, g);
  }
  ctx.fillStyle = g;
  ctx.fillRect(b.left, b.top, b.width, b.height);
}

export function fillFullGround(
  ctx: CanvasRenderingContext2D,
  topY: number,
  color: string,
  borderColor?: string
): void {
  const b = visibleBounds;
  ctx.fillStyle = color;
  ctx.fillRect(b.left, topY, b.width, Math.max(0, b.bottom - topY));
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.left, topY);
    ctx.lineTo(b.right, topY);
    ctx.stroke();
  }
}

export class GameApp {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  particles = new ParticleSystem();
  viewport: ViewportTransform = computeViewport(1280, 720);
  time = 0;
  pointerX = LOGICAL_W * 0.5;
  pointerY = LOGICAL_H * 0.5;

  private scenes = new Map<SceneId, Scene>();
  private currentScene: Scene | null = null;
  private rafId = 0;
  private lastTimestamp = 0;
  private speakState: SpeakState = { speaking: false, text: '' };
  private gearHoldStart: number | null = null;
  private gearHoldPointerId: number | null = null;
  private gearHoldProgress = 0;
  private onOpenParentGate: () => void;
  private isModalOpen: () => boolean;
  private closeModal: () => void;
  private playTimerId = 0;
  private biboBounce = 0;
  private sceneFade = 0;
  private dpr = 1;
  private qualityScale = 1;
  private emaFrameMs = 16.6;
  private slowFrames = 0;
  private canvasLeft = 0;
  private canvasTop = 0;
  private vignetteCanvas: HTMLCanvasElement | null = null;
  private subtitleCache = { rawText: '', display: '', width: 0 };
  private seenScenes = new Set<SceneId>();

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: {
      onOpenParentGate: () => void;
      isModalOpen: () => boolean;
      closeModal: () => void;
    }
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Không thể khởi tạo Canvas 2D');
    }
    this.ctx = context;
    this.onOpenParentGate = callbacks.onOpenParentGate;
    this.isModalOpen = callbacks.isModalOpen;
    this.closeModal = callbacks.closeModal;

    narration.subscribe((st) => {
      this.speakState = st;
    });

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindPointers();

    (window as unknown as { __handleAndroidBack?: () => string }).__handleAndroidBack = () => {
      if (this.isModalOpen()) {
        this.closeModal();
        return 'handled';
      }
      if (this.currentScene?.onBack?.()) {
        return 'handled';
      }
      if (this.currentScene && !this.currentScene.hideBackButton && this.currentScene.id !== 'shelf') {
        this.switchScene('shelf');
        return 'handled';
      }
      return 'home';
    };

    (window as unknown as { __onAppPause?: () => void }).__onAppPause = () => {
      narration.stopSpeak();
      suspendSharedAudio();
    };
    (window as unknown as { __onAppResume?: () => void }).__onAppResume = () => {
      const st = store.getState();
      if (st.musicEnabled || st.soundEnabled) {
        resumeSharedAudio();
      }
    };
  }

  registerScene(scene: Scene): void {
    this.scenes.set(scene.id, scene);
  }

  hasSeenScene(id: SceneId): boolean {
    return this.seenScenes.has(id);
  }

  markSceneSeen(id: SceneId): void {
    this.seenScenes.add(id);
  }

  getCurrentSceneId(): SceneId {
    return this.currentScene?.id ?? 'shelf';
  }

  switchScene(id: SceneId): void {
    const resolvedId: SceneId = id === 'home' ? 'shelf' : id;
    const next = this.scenes.get(resolvedId);
    if (!next) return;
    if (this.currentScene) {
      this.currentScene.exit();
    }
    this.particles.clear();
    narration.stopSpeak();
    this.currentScene = next;
    this.sceneFade = 1;
    next.enter(this);
  }

  start(): void {
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDeltaMs = now - this.lastTimestamp;
      this.lastTimestamp = now;
      if (typeof document !== 'undefined' && document.hidden) {
        this.rafId = requestAnimationFrame(loop);
        return;
      }
      if (this.isModalOpen() && this.sceneFade <= 0) {
        this.rafId = requestAnimationFrame(loop);
        return;
      }
      // Adaptive DPR governor for weaker tablet GPUs
      if (rawDeltaMs >= 5 && rawDeltaMs <= 110) {
        this.emaFrameMs = this.emaFrameMs * 0.92 + rawDeltaMs * 0.08;
        if (this.emaFrameMs > 23) {
          this.slowFrames++;
          if (this.slowFrames >= 45 && this.qualityScale > 0.82) {
            this.qualityScale = 0.8;
            this.slowFrames = 0;
            this.resize();
          }
        } else {
          this.slowFrames = 0;
        }
      }
      const dt = Math.min(0.05, Math.max(0.001, rawDeltaMs / 1000));
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);

    this.playTimerId = window.setInterval(() => {
      if (!document.hidden && !this.isModalOpen()) {
        store.tickPlaySecond();
      }
    }, 1000);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
    window.clearInterval(this.playTimerId);
  }

  drawStaticLayer(
    ctx: CanvasRenderingContext2D,
    cache: StaticLayerCache,
    stateKey: string,
    painter: (offCtx: CanvasRenderingContext2D) => void
  ): void {
    cache.draw(
      ctx,
      {
        pixelW: this.canvas.width,
        pixelH: this.canvas.height,
        dpr: this.dpr,
        viewport: this.viewport,
        stateKey,
        vignette: this.getVignetteCanvas(),
        bounds: visibleBounds,
      },
      painter
    );
  }

  private resize(): void {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.dpr = Math.max(0.85, computeRenderDpr(w, h, window.devicePixelRatio || 1) * this.qualityScale);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    const rect = this.canvas.getBoundingClientRect();
    this.canvasLeft = rect.left;
    this.canvasTop = rect.top;
    this.viewport = computeViewport(w, h);
    const pad = 24;
    const left = -this.viewport.offsetX / this.viewport.scale - pad;
    const top = -this.viewport.offsetY / this.viewport.scale - pad;
    const right = (w - this.viewport.offsetX) / this.viewport.scale + pad;
    const bottom = (h - this.viewport.offsetY) / this.viewport.scale + pad;
    visibleBounds = {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
    };
  }

  private getVignetteCanvas(): HTMLCanvasElement | null {
    if (this.vignetteCanvas) return this.vignetteCanvas;
    if (typeof document === 'undefined') return null;
    const off = document.createElement('canvas');
    off.width = 160;
    off.height = 90;
    const octx = off.getContext('2d');
    if (!octx) return null;
    const g = octx.createRadialGradient(80, 42, 42, 80, 45, 96);
    g.addColorStop(0, 'rgba(60, 49, 43, 0)');
    g.addColorStop(1, 'rgba(60, 49, 43, 0.08)');
    octx.fillStyle = g;
    octx.fillRect(0, 0, 160, 90);
    this.vignetteCanvas = off;
    return off;
  }

  private bindPointers(): void {
    const toWorld = (e: PointerEvent): PointerEventData => {
      const pt = screenToWorld(this.viewport, e.clientX - this.canvasLeft, e.clientY - this.canvasTop);
      return { id: e.pointerId, x: pt.x, y: pt.y };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.canvasLeft = rect.left;
      this.canvasTop = rect.top;
      soundEngine.unlock();
      musicEngine.unlockAndStart();
      if (this.isModalOpen()) return;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const ev = toWorld(e);
      this.pointerX = ev.x;
      this.pointerY = ev.y;
      this.particles.emitRipple(ev.x, ev.y, 'rgba(222, 180, 130, 0.65)');

      // 1. Top-Left Shelf Back button (when inside a toy)
      if (this.currentScene && !this.currentScene.hideBackButton && this.currentScene.id !== 'shelf') {
        if (ev.x >= 16 && ev.x <= 84 && ev.y >= 16 && ev.y <= 78) {
          soundEngine.playWoodClack(0.65, 1.15);
          narration.triggerHaptic(10);
          if (!this.currentScene.onBack?.()) {
            this.switchScene('shelf');
          }
          return;
        }
      }

      // 2. Top-Right Music Toggle Button (cx = LOGICAL_W - 108, cy = 44)
      if (Math.hypot(ev.x - (LOGICAL_W - 108), ev.y - 44) <= 26) {
        const nextMusic = !store.getState().musicEnabled;
        store.update({ musicEnabled: nextMusic });
        soundEngine.playPop(nextMusic ? 1.18 : 0.85);
        narration.triggerHaptic(8);
        return;
      }

      // 3. Top-Right Parent Gear (hold 1.5s) (cx = LOGICAL_W - 46, cy = 44)
      if (Math.hypot(ev.x - (LOGICAL_W - 46), ev.y - 44) <= 32) {
        this.gearHoldStart = performance.now();
        this.gearHoldPointerId = ev.id;
        this.gearHoldProgress = 0;
        soundEngine.playPop(0.92);
        return;
      }

      // 4. Bottom-Left Bibo Wooden Companion (repeat gentle hint on tap)
      if (Math.hypot(ev.x - 52, ev.y - (LOGICAL_H - 50)) <= 40) {
        this.biboBounce = 1;
        soundEngine.playPop(1.22);
        narration.triggerHaptic(8);
        const msg =
          this.currentScene?.getRepeatInstruction() ??
          'Chào {name}! Chạm vào đồ chơi gỗ để khám phá nha!';
        const clipId = this.currentScene?.getRepeatClipId?.();
        narration.speak(msg, { clipId, interrupt: true, priority: 'essential' });
        return;
      }

      this.currentScene?.onPointerDown(ev);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.isModalOpen()) return;
      const ev = toWorld(e);
      this.pointerX = ev.x;
      this.pointerY = ev.y;
      if (this.gearHoldPointerId === ev.id) {
        if (Math.hypot(ev.x - (LOGICAL_W - 46), ev.y - 44) > 46) {
          this.gearHoldStart = null;
          this.gearHoldPointerId = null;
          this.gearHoldProgress = 0;
        }
        return;
      }
      this.currentScene?.onPointerMove(ev);
    });

    const handleUp = (e: PointerEvent) => {
      const ev = toWorld(e);
      if (this.gearHoldPointerId === ev.id) {
        this.gearHoldStart = null;
        this.gearHoldPointerId = null;
        this.gearHoldProgress = 0;
        return;
      }
      this.currentScene?.onPointerUp(ev);
    };

    this.canvas.addEventListener('pointerup', handleUp);
    this.canvas.addEventListener('pointercancel', handleUp);
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.isModalOpen() || !this.currentScene?.onWheel) return;
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        this.canvasLeft = rect.left;
        this.canvasTop = rect.top;
        const pt = screenToWorld(this.viewport, e.clientX - this.canvasLeft, e.clientY - this.canvasTop);
        this.currentScene.onWheel(e.deltaY, pt.x, pt.y);
      },
      { passive: false }
    );
  }

  private update(dt: number): void {
    this.time += dt;
    if (this.biboBounce > 0) {
      this.biboBounce = Math.max(0, this.biboBounce - dt * 3);
    }
    if (this.sceneFade > 0) {
      this.sceneFade = Math.max(0, this.sceneFade - dt * 3.8);
    }
    if (this.gearHoldStart !== null) {
      const elapsed = (performance.now() - this.gearHoldStart) / 1000;
      this.gearHoldProgress = Math.min(1, elapsed / 1.5);
      if (this.gearHoldProgress >= 1) {
        this.gearHoldStart = null;
        this.gearHoldPointerId = null;
        this.gearHoldProgress = 0;
        soundEngine.playSnap();
        this.onOpenParentGate();
      }
    }
    this.currentScene?.update(dt, this.time);
    this.particles.update(dt);
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    ctx.save();
    ctx.translate(this.viewport.offsetX, this.viewport.offsetY);
    ctx.scale(this.viewport.scale, this.viewport.scale);

    const b = visibleBounds;
    this.currentScene?.render(ctx, this.time);
    this.particles.draw(ctx);

    this.renderChrome(ctx);

    if (this.sceneFade > 0) {
      ctx.save();
      ctx.globalAlpha = this.sceneFade * 0.45;
      ctx.fillStyle = POK_PALETTE.paper;
      ctx.fillRect(b.left, b.top, b.width, b.height);
      ctx.restore();
    }

    ctx.restore();
  }

  private renderChrome(ctx: CanvasRenderingContext2D): void {
    // 1. Minimal wooden Shelf-back button (2x2 toy grid icon) — cached sprite
    if (this.currentScene && !this.currentScene.hideBackButton && this.currentScene.id !== 'shelf') {
      const backSprite = sharedSpriteCache.getOrBake('chrome_back', 74, 70, 2, (octx) => {
        drawWoodPanel(octx, 4, 4, 62, 56, 18, {
          fill: POK_PALETTE.woodLight,
          shadowOffset: 3,
          borderWidth: 2.8,
        });
        const sqs: Array<[number, number, string]> = [
          [19, 17, POK_PALETTE.terracotta],
          [38, 17, POK_PALETTE.ochre],
          [19, 35, POK_PALETTE.sage],
          [38, 35, POK_PALETTE.slateBlue],
        ];
        for (const [sx, sy, col] of sqs) {
          octx.fillStyle = col;
          octx.strokeStyle = INK;
          octx.lineWidth = 2;
          roundRectPath(octx, sx, sy, 13, 12, 3.5);
          octx.fill();
          octx.stroke();
        }
      });
      if (backSprite) {
        ctx.drawImage(backSprite, 14, 14, 74, 70);
      }
    }

    // 2. Top-Right Music Toggle Button (cx = LOGICAL_W - 108, cy = 44) — cached sprite
    const mx = LOGICAL_W - 108;
    const my = 44;
    const musicOn = store.getState().musicEnabled;
    const musicSprite = sharedSpriteCache.getOrBake(
      musicOn ? 'chrome_music_on' : 'chrome_music_off',
      56,
      56,
      2,
      (octx) => {
        const c = 28;
        octx.fillStyle = musicOn ? POK_PALETTE.feltSage : 'rgba(246, 239, 226, 0.9)';
        octx.strokeStyle = INK;
        octx.lineWidth = 2.8;
        octx.beginPath();
        octx.arc(c, c, 23, 0, Math.PI * 2);
        octx.fill();
        octx.stroke();

        octx.fillStyle = musicOn ? POK_PALETTE.sageDark : '#8B7D72';
        octx.strokeStyle = musicOn ? POK_PALETTE.sageDark : '#8B7D72';
        octx.lineWidth = 2.4;
        octx.beginPath();
        octx.ellipse(c - 5, c + 6, 5, 3.8, -0.3, 0, Math.PI * 2);
        octx.fill();
        octx.beginPath();
        octx.ellipse(c + 6, c + 3, 5, 3.8, -0.3, 0, Math.PI * 2);
        octx.fill();
        octx.beginPath();
        octx.moveTo(c, c + 5);
        octx.lineTo(c, c - 9);
        octx.lineTo(c + 11, c - 11);
        octx.lineTo(c + 11, c + 2);
        octx.stroke();
        if (!musicOn) {
          octx.strokeStyle = POK_PALETTE.terracotta;
          octx.lineWidth = 3;
          octx.beginPath();
          octx.moveTo(c - 12, c - 12);
          octx.lineTo(c + 12, c + 12);
          octx.stroke();
        }
      }
    );
    if (musicSprite) {
      ctx.drawImage(musicSprite, mx - 28, my - 28, 56, 56);
    }

    // 3. Top-Right Parent Gear Button (hold 1.5s) — cached base sprite
    const gx = LOGICAL_W - 46;
    const gy = 44;
    const hasUpdate = updateManager.hasUpdate();
    if (hasUpdate && this.currentScene?.id === 'shelf') {
      drawWoodPanel(ctx, LOGICAL_W - 246, 29, 108, 30, 15, {
        fill: POK_PALETTE.terracotta,
        shadowOffset: 2,
        borderWidth: 2.2,
      });
      drawCrispText(ctx, 'Có bản mới', LOGICAL_W - 192, 44, {
        size: 13,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
      });
    }

    const gearSprite = sharedSpriteCache.getOrBake('chrome_gear', 56, 56, 2, (octx) => {
      const c = 28;
      octx.fillStyle = 'rgba(251, 247, 240, 0.94)';
      octx.strokeStyle = INK;
      octx.lineWidth = 2.8;
      octx.beginPath();
      octx.arc(c, c, 23, 0, Math.PI * 2);
      octx.fill();
      octx.stroke();

      octx.save();
      octx.translate(c, c);
      octx.fillStyle = '#7D6D61';
      for (let i = 0; i < 8; i++) {
        octx.save();
        octx.rotate((Math.PI * 2 * i) / 8);
        octx.fillRect(-3.2, -14, 6.4, 5.5);
        octx.restore();
      }
      octx.beginPath();
      octx.arc(0, 0, 9.2, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#FBF7F0';
      octx.beginPath();
      octx.arc(0, 0, 4.2, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    });
    if (gearSprite) {
      ctx.drawImage(gearSprite, gx - 28, gy - 28, 56, 56);
    }

    if (hasUpdate) {
      ctx.save();
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(gx + 16, gy - 16, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (this.gearHoldProgress > 0) {
      ctx.save();
      ctx.strokeStyle = POK_PALETTE.terracotta;
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(gx, gy, 29, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.gearHoldProgress);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Bottom-Left Bibo Companion (gentle wooden dino button)
    const bx = 52;
    const by = LOGICAL_H - 50;
    ctx.save();
    ctx.fillStyle = 'rgba(251, 247, 240, 0.92)';
    ctx.strokeStyle = this.speakState.speaking ? POK_PALETTE.ochre : INK;
    ctx.lineWidth = this.speakState.speaking ? 3.8 : 2.8;
    ctx.beginPath();
    ctx.arc(bx, by, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const sBibo =
      1 +
      Math.sin(this.biboBounce * Math.PI) * 0.14 +
      (this.speakState.speaking ? Math.sin(this.time * 10) * 0.035 : 0);
    drawMontessoriCharacter(
      ctx,
      'bibo',
      bx,
      by + 2 - Math.abs(Math.sin(this.time * (this.speakState.speaking ? 8 : 1.6))) * 1.8,
      54 * sBibo,
      {
        time: this.time,
        mouthOpen: this.speakState.speaking ? 0.25 + Math.abs(Math.sin(this.time * 11)) * 0.5 : 0,
      }
    );

    // 5. Quiet Floating Subtitle Pill (only while voice is active and not sfx_only)
    if (this.speakState.text && store.getState().voiceMode !== 'sfx_only') {
      this.drawTopSubtitlePill(ctx, LOGICAL_W / 2, 12, this.speakState.text);
    }
  }

  private drawTopSubtitlePill(
    ctx: CanvasRenderingContext2D,
    cx: number,
    topY: number,
    text: string
  ): void {
    ctx.save();
    ctx.font = `700 14px ${FONT_BODY}`;
    const maxW = 860;
    if (this.subtitleCache.rawText !== text) {
      const innerMax = maxW - 36;
      let display = text.trim();
      if (ctx.measureText(display).width > innerMax) {
        while (display.length > 8 && ctx.measureText(`${display}…`).width > innerMax) {
          display = display.slice(0, -1).trimEnd();
        }
        display = `${display}…`;
      }
      this.subtitleCache = {
        rawText: text,
        display,
        width: Math.min(maxW, Math.max(180, ctx.measureText(display).width + 38)),
      };
    }

    const { display, width: w } = this.subtitleCache;
    const h = 34;
    const leftX = cx - w / 2;

    ctx.fillStyle = 'rgba(60, 49, 43, 0.1)';
    roundRectPath(ctx, leftX, topY + 2, w, h, 17);
    ctx.fill();

    ctx.fillStyle = 'rgba(251, 247, 240, 0.95)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    roundRectPath(ctx, leftX, topY, w, h, 17);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(display, cx, topY + h * 0.5 + 0.5);
    ctx.restore();
  }
}
