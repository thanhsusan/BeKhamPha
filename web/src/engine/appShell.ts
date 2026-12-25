import { DifficultyLevel, LEVEL_META, store, WorldId } from '../state/store';
import { resumeSharedAudio, soundEngine, suspendSharedAudio } from '../audio/soundEngine';
import { musicEngine } from '../audio/musicEngine';
import { narration, SpeakState } from '../audio/narration';
import { updateManager } from '../update/updateManager';
import { ParticleSystem, drawStarPath } from './particles';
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
  drawRoundedCard,
  roundRectPath,
} from '../graphics/uiKit';
import { drawSprite } from '../assets/spriteLoader';

export type SceneId = 'maker' | 'home' | WorldId;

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
  let dpr = Math.min(1.65, Math.max(1, rawDpr || 1));
  const pixelBudget = 1_900_000;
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
  private starBounce = 0;
  private lastKnownStars = store.getTotalStars();
  private sceneFade = 0;
  private levelUpBanner: { level: DifficultyLevel; timer: number } | null = null;
  private dpr = 1;
  private vignetteCanvas: HTMLCanvasElement | null = null;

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

    store.onLevelUp((_world, newLevel) => {
      this.levelUpBanner = { level: newLevel, timer: 3.2 };
      this.particles.burstConfetti(LOGICAL_W / 2, 190, 32);
      void narration.celebrate(`Hoan hô! {name} lên cấp ${LEVEL_META[newLevel].short} rồi nè!`, 'level_up', 'level_up');
    });

    store.subscribe(() => {
      const nowStars = store.getTotalStars();
      if (nowStars > this.lastKnownStars) {
        const delta = nowStars - this.lastKnownStars;
        this.starBounce = 1;
        this.particles.emitFloatingText(
          Math.max(120, Math.min(LOGICAL_W - 120, this.pointerX)),
          Math.max(110, Math.min(LOGICAL_H - 90, this.pointerY - 24)),
          `+${delta} ★`,
          '#FFD166'
        );
      }
      this.lastKnownStars = nowStars;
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
      if (this.currentScene && !this.currentScene.hideBackButton && this.currentScene.id !== 'home') {
        this.switchScene('home');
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

  getCurrentSceneId(): SceneId {
    return this.currentScene?.id ?? 'maker';
  }

  private getActiveLevelWorld(): WorldId | null {
    if (!this.currentScene) return null;
    if (this.currentScene.levelWorldId) return this.currentScene.levelWorldId;
    if (this.currentScene.id !== 'home' && this.currentScene.id !== 'maker') {
      return this.currentScene.id;
    }
    return null;
  }

  switchScene(id: SceneId): void {
    const next = this.scenes.get(id);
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
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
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

  private resize(): void {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.dpr = computeRenderDpr(w, h, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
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
    g.addColorStop(0, 'rgba(59, 49, 43, 0)');
    g.addColorStop(1, 'rgba(59, 49, 43, 0.09)');
    octx.fillStyle = g;
    octx.fillRect(0, 0, 160, 90);
    this.vignetteCanvas = off;
    return off;
  }

  private bindPointers(): void {
    const toWorld = (e: PointerEvent): PointerEventData => {
      const rect = this.canvas.getBoundingClientRect();
      const pt = screenToWorld(this.viewport, e.clientX - rect.left, e.clientY - rect.top);
      return { id: e.pointerId, x: pt.x, y: pt.y };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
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
      this.particles.emitRipple(ev.x, ev.y);

      // 1. Top-Left Home Back button (in sub-scenes)
      if (this.currentScene && !this.currentScene.hideBackButton && this.currentScene.id !== 'home') {
        if (ev.x >= 16 && ev.x <= 86 && ev.y >= 16 && ev.y <= 82) {
          soundEngine.playWoodClack(0.7, 1.2);
          narration.triggerHaptic(12);
          this.switchScene('home');
          return;
        }
      }

      // 2. Top-Right Music Toggle Button
      if (Math.hypot(ev.x - (LOGICAL_W - 252), ev.y - 45) <= 28) {
        const nextMusic = !store.getState().musicEnabled;
        store.update({ musicEnabled: nextMusic });
        soundEngine.playPop(nextMusic ? 1.2 : 0.85);
        narration.triggerHaptic(10);
        return;
      }

      // 2b. Top-Right Level Selector Pill (in sub-scenes & adventure: x=1054..1254, y=80..114)
      const lvWorld = this.getActiveLevelWorld();
      if (lvWorld) {
        if (ev.x >= 1054 && ev.x <= 1254 && ev.y >= 78 && ev.y <= 116) {
          const seg = Math.floor((ev.x - 1054) / (200 / 3));
          const lv = (Math.max(1, Math.min(3, seg + 1)) as DifficultyLevel);
          if (store.getWorldLevel(lvWorld) !== lv) {
            store.setWorldLevel(lvWorld, lv);
            soundEngine.playMarimba(lv + 2, 0.24);
            narration.triggerHaptic(14);
            this.particles.burstStars(1054 + seg * 66 + 33, 96, 8);
            this.currentScene?.onLevelChange?.(lv);
          }
          return;
        }
      }

      // 3. Top-Right Parent Gear (1.6-second hold)
      if (Math.hypot(ev.x - (LOGICAL_W - 46), ev.y - 45) <= 34) {
        this.gearHoldStart = performance.now();
        this.gearHoldPointerId = ev.id;
        this.gearHoldProgress = 0;
        soundEngine.playPop(0.9);
        return;
      }

      // 4. Bottom-Left Bibo Companion tap (repeat instruction)
      if (Math.hypot(ev.x - 56, ev.y - (LOGICAL_H - 54)) <= 44) {
        this.biboBounce = 1;
        soundEngine.playPop(1.25);
        narration.triggerHaptic(10);
        const msg =
          this.currentScene?.getRepeatInstruction() ??
          'Chào {name}! Chạm vào đồ chơi để khám phá nha!';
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
        if (Math.hypot(ev.x - (LOGICAL_W - 46), ev.y - 45) > 46) {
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
  }

  private update(dt: number): void {
    this.time += dt;
    if (this.biboBounce > 0) {
      this.biboBounce = Math.max(0, this.biboBounce - dt * 3);
    }
    if (this.starBounce > 0) {
      this.starBounce = Math.max(0, this.starBounce - dt * 3.4);
    }
    if (this.sceneFade > 0) {
      this.sceneFade = Math.max(0, this.sceneFade - dt * 4.2);
    }
    if (this.levelUpBanner) {
      this.levelUpBanner.timer -= dt;
      if (this.levelUpBanner.timer <= 0) {
        this.levelUpBanner = null;
      }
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

    // Transform into logical 1280x720 coordinate system WITHOUT hard clipping,
    // allowing scenes to paint full-bleed sky & ground edge-to-edge on any screen ratio.
    ctx.save();
    ctx.translate(this.viewport.offsetX, this.viewport.offsetY);
    ctx.scale(this.viewport.scale, this.viewport.scale);

    const b = visibleBounds;
    this.currentScene?.render(ctx, this.time);
    this.particles.draw(ctx);

    // Cached warm storybook edge vignette (zero per-frame gradient allocation!)
    const vig = this.getVignetteCanvas();
    if (vig) {
      ctx.drawImage(vig, b.left, b.top, b.width, b.height);
    }

    this.renderChrome(ctx);

    if (this.sceneFade > 0) {
      ctx.save();
      ctx.globalAlpha = this.sceneFade * 0.55;
      ctx.fillStyle = '#FFF9EE';
      ctx.fillRect(b.left, b.top, b.width, b.height);
      ctx.restore();
    }

    ctx.restore();
  }

  private renderChrome(ctx: CanvasRenderingContext2D): void {
    // 1. Back button on sub-scenes
    if (this.currentScene && !this.currentScene.hideBackButton && this.currentScene.id !== 'home') {
      drawRoundedCard(ctx, 18, 18, 64, 58, 20, '#FFE8B8', INK, 4);
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(58, 47);
      ctx.lineTo(36, 47);
      ctx.lineTo(47, 36);
      ctx.moveTo(36, 47);
      ctx.lineTo(47, 58);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Top-Right Music Toggle Button (x = 1028, y = 45)
    const mx = LOGICAL_W - 252;
    const my = 45;
    const musicOn = store.getState().musicEnabled;
    ctx.save();
    ctx.fillStyle = musicOn ? '#D8F3DC' : '#F3E9D8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mx, my, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Musical note icon
    ctx.fillStyle = musicOn ? '#2A9D8F' : '#8A7B6D';
    ctx.strokeStyle = musicOn ? '#2A9D8F' : '#8A7B6D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(mx - 5, my + 7, 5.5, 4, -0.3, 0, Math.PI * 2);
    ctx.ellipse(mx + 7, my + 4, 5.5, 4, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(mx, my + 6);
    ctx.lineTo(mx, my - 10);
    ctx.lineTo(mx + 12, my - 12);
    ctx.lineTo(mx + 12, my + 3);
    ctx.stroke();
    if (!musicOn) {
      ctx.strokeStyle = '#F26B5B';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(mx - 14, my - 14);
      ctx.lineTo(mx + 14, my + 14);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Top-Right Star Counter pill (x = 1064..1178) with bouncy celebration pulse
    const totalStars = store.getTotalStars();
    const starSc = 1 + Math.sin(this.starBounce * Math.PI) * 0.14;
    ctx.save();
    ctx.translate(LOGICAL_W - 159, 45);
    ctx.scale(starSc, starSc);
    drawRoundedCard(ctx, -57, -27, 114, 54, 24, '#FFFDF7', INK, 4);
    ctx.save();
    ctx.translate(-27, 0);
    drawStarPath(ctx, 14);
    ctx.fillStyle = '#FFB703';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();

    drawCrispText(ctx, String(totalStars), -3, 1, {
      size: 24,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
      align: 'left',
    });
    ctx.restore();

    // 4. Top-Right Parent Gear Button (hold 1.5s)
    const gx = LOGICAL_W - 46;
    const gy = 45;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 247, 0.94)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx, gy, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.translate(gx, gy);
    ctx.fillStyle = '#7D6D61';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 8);
      ctx.fillRect(-3.5, -15, 7, 6);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (updateManager.hasUpdate()) {
      ctx.save();
      ctx.fillStyle = '#F26B5B';
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(gx + 18, gy - 18, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (this.gearHoldProgress > 0) {
      ctx.save();
      ctx.strokeStyle = '#F26B5B';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(gx, gy, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.gearHoldProgress);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Bottom-Left Hand-Painted Baby Dino Companion (repeat narration on tap)
    const bx = 56;
    const by = LOGICAL_H - 54;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 249, 238, 0.94)';
    ctx.strokeStyle = this.speakState.speaking ? '#FF9F1C' : INK;
    ctx.lineWidth = this.speakState.speaking ? 4 : 3;
    ctx.beginPath();
    ctx.arc(bx, by, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const sBibo = 1 + Math.sin(this.biboBounce * Math.PI) * 0.14 + (this.speakState.speaking ? Math.sin(this.time * 12) * 0.04 : 0);
    drawSprite(ctx, 'char_dino', bx, by + 1 - Math.abs(Math.sin(this.time * (this.speakState.speaking ? 9 : 2))) * 2, 66 * sBibo);

    // 6. Sub-scene / Adventure Level Selector Pill (Lv.1 | Lv.2 | Lv.3 + progress strip)
    const lvWorld = this.getActiveLevelWorld();
    if (lvWorld) {
      const prog = store.getWorldProgress(lvWorld);
      const px = 1054;
      const py = 80;
      const pw = 200;
      const ph = 32;
      drawRoundedCard(ctx, px, py, pw, ph, 14, 'rgba(255,253,247,0.95)', INK, 3);
      ([1, 2, 3] as DifficultyLevel[]).forEach((lv, idx) => {
        const sx = px + 3 + idx * 65;
        const active = prog.level === lv;
        if (active) {
          ctx.save();
          ctx.fillStyle = LEVEL_META[lv].color;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          roundRectPath(ctx, sx, py + 3, 64, ph - 6, 10);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        drawCrispText(ctx, LEVEL_META[lv].short, sx + 32, py + ph / 2 + 1, {
          size: 14,
          weight: 800,
          font: FONT_DISPLAY,
          color: active && lv === 3 ? '#FFFDF7' : INK,
        });
      });

      // Tiny progress bar under level pill showing wins toward next level
      const ratio = prog.needed > 0 ? Math.min(1, prog.done / prog.needed) : 1;
      ctx.save();
      ctx.fillStyle = 'rgba(59,49,43,0.18)';
      roundRectPath(ctx, px + 8, py + ph + 4, pw - 16, 6, 3);
      ctx.fill();
      ctx.fillStyle = LEVEL_META[prog.level].color;
      roundRectPath(ctx, px + 8, py + ph + 4, Math.max(8, (pw - 16) * ratio), 6, 3);
      ctx.fill();
      ctx.restore();
    }

    // 7. Top-Center Floating Subtitle Pill (zero overlap with tabs, bottom toys/buttons, or level pill!)
    if (this.speakState.text) {
      const subY = this.currentScene?.id === 'home' ? 120 : 84;
      this.drawTopSubtitlePill(ctx, LOGICAL_W / 2, subY, this.speakState.text);
    }

    // 8. Level-Up Celebration Banner
    if (this.levelUpBanner) {
      const t = this.levelUpBanner.timer;
      const alpha = Math.min(1, t * 2);
      const bob = Math.sin(this.time * 10) * 4;
      ctx.save();
      ctx.globalAlpha = alpha;
      const bw = 360;
      const bh = 74;
      const bx = LOGICAL_W / 2 - bw / 2;
      const by = 148 + bob;
      drawRoundedCard(ctx, bx, by, bw, bh, 24, LEVEL_META[this.levelUpBanner.level].color, INK, 7);
      drawCrispText(
        ctx,
        `★ LÊN CẤP ${LEVEL_META[this.levelUpBanner.level].short} (${LEVEL_META[this.levelUpBanner.level].label})! ★`,
        LOGICAL_W / 2,
        by + bh / 2 + 1,
        {
          size: 24,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#FFFDF7',
          outlineColor: INK,
          outlineWidth: 5,
        }
      );
      ctx.restore();
    }
  }

  private drawTopSubtitlePill(
    ctx: CanvasRenderingContext2D,
    cx: number,
    topY: number,
    text: string
  ): void {
    ctx.save();
    ctx.font = `700 17px ${FONT_BODY}`;
    const maxW = 600;
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxW - 44 && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    const clampedLines = lines.slice(0, 2);

    const lineH = 22;
    const w = Math.min(
      maxW,
      Math.max(220, ...clampedLines.map((l) => ctx.measureText(l).width)) + 48
    );
    const h = clampedLines.length * lineH + 16;
    const leftX = cx - w / 2;

    ctx.fillStyle = 'rgba(59, 49, 43, 0.12)';
    roundRectPath(ctx, leftX, topY + 3, w, h, 18);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 253, 248, 0.95)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, leftX, topY, w, h, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    clampedLines.forEach((line, idx) => {
      ctx.fillText(line, cx, topY + 19 + idx * lineH);
    });
    ctx.restore();
  }
}
