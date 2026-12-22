import Matter from 'matter-js';
import {
  GameApp,
  PointerEventData,
  Scene,
  fillFullBackdrop,
  fillFullGround,
} from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W, PhysicsSandbox, getBodyMeta } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  FONT_BODY,
  FONT_DISPLAY,
  FunnyHatId,
  INK,
  drawCrispText,
  drawDinoEgg,
  drawDinoSkeleton,
  drawElephant,
  drawFunnyHat,
  drawLongNeckDino,
  drawModeTab,
  drawPterodactyl,
  drawPuppy,
  drawRoundedCard,
  drawRubberDuck,
  drawSillyShades,
  drawSmoothCloud,
  drawTRex,
  drawTriceratops,
  radialShade,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';

type DinoMode = 'hatch' | 'dig' | 'music' | 'quiz';

const DINO_HATS: Array<{ id: FunnyHatId; label: string }> = [
  { id: 'crown', label: 'Vương miện' },
  { id: 'party', label: 'Nón tiệc' },
  { id: 'cowboy', label: 'Cao bồi' },
  { id: 'propeller', label: 'Chong chóng' },
  { id: 'chef', label: 'Đầu bếp' },
];

interface CreatureSlot {
  id: 'trex' | 'longneck' | 'triceratops' | 'puppy' | 'elephant';
  name: string;
  clipId: string;
  quizClipId: string;
  craving: 'apple' | 'leaf';
  x: number;
  y: number;
  hatched: boolean;
  cracks: number;
  bounce: number;
  fedCount: number;
  hat: FunnyHatId;
  tickleCount: number;
  sneezeTimer: number;
  jumboTimer: number;
  spicyTimer: number;
}

const STONE_COLORS = ['#F26B5B', '#FFB703', '#6BCB77', '#5AA9E6', '#9B7EDE'];
const FOSSIL_KINDS: Array<{ id: 'trex' | 'longneck' | 'triceratops'; label: string; color: string }> = [
  { id: 'trex', label: 'Hóa thạch T-Rex', color: '#6BCB77' },
  { id: 'longneck', label: 'Hóa thạch Cổ Dài', color: '#5AA9E6' },
  { id: 'triceratops', label: 'Hóa thạch Ba Sừng', color: '#FFB703' },
];

export class DinoValleyScene implements Scene {
  id = 'dino' as const;
  title = 'Thung Lũng Khủng Long';
  private app!: GameApp;
  private sandbox!: PhysicsSandbox;
  private mode: DinoMode = 'hatch';
  private fruits: Matter.Body[] = [];
  private bouncyBall!: Matter.Body;
  private creatures: CreatureSlot[] = [];
  private quizTargetIdx = 0;
  private treeShake = 0;
  private volcanoBounce = 0;
  private trampolineBounce = 0;
  private level: DifficultyLevel = 1;
  private melodyTarget: number[] = [];
  private melodyInput: number[] = [];
  private melodyFlashIdx = -1;
  private melodyPlaying = false;

  // Fossil Digging mini-game state!
  private digIdx = 0;
  private digCols = 6;
  private digRows = 3;
  private digCleared = new Set<number>();
  private digComplete = false;
  private digDragging = false;
  private lastBrushSound = 0;
  private brushPos = { x: 640, y: 360 };
  private digBonusCell = 0;
  private digBonusFound = false;

  // Costume Hat Closet & Party state
  private selectedHat: FunnyHatId = 'crown';
  private allHatsPartyDone = false;

  // Pterodactyl flyover & anti-repeat timers
  private pteroX = 1120;
  private pteroDir = -1;
  private pteroCarry: 'chili' | 'berry' | null = 'chili';
  private pteroFlipTimer = 0;
  private pteroRespawnTimer = 0;
  private trampolineCooldown = new WeakMap<Matter.Body, number>();
  private timers: number[] = [];

  private clearTimers(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    this.melodyPlaying = false;
    this.melodyFlashIdx = -1;
  }

  private schedule(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('dino');
    this.mode = 'hatch';
    this.setupWorld(true);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.setupWorld(false);
    if (this.mode === 'dig') this.setupDigPit();
    if (this.mode === 'music') this.startMelodyRound();
    if (this.mode === 'quiz') {
      this.creatures.forEach((c) => (c.hatched = true));
      this.pickNewQuiz();
    }
  }

  private setupDigPit(): void {
    this.digCols = this.level === 1 ? 6 : this.level === 2 ? 7 : 8;
    this.digRows = this.level === 1 ? 3 : this.level === 2 ? 4 : 5;
    this.digCleared.clear();
    this.digComplete = false;
    this.digDragging = false;
    this.digBonusFound = false;
    const cornerPool = [
      0,
      this.digCols - 1,
      (this.digRows - 1) * this.digCols,
      this.digRows * this.digCols - 1,
    ];
    this.digBonusCell = cornerPool[Math.floor(Math.random() * cornerPool.length)];
  }

  private setupWorld(speakIntro: boolean): void {
    this.clearTimers();
    this.sandbox?.dispose();
    this.treeShake = 0;
    this.volcanoBounce = 0;
    this.trampolineBounce = 0;
    this.allHatsPartyDone = false;
    this.pteroX = 1120;
    this.pteroDir = -1;
    this.pteroCarry = 'chili';
    this.pteroFlipTimer = 0;
    this.pteroRespawnTimer = 0;
    this.trampolineCooldown = new WeakMap<Matter.Body, number>();
    const allEggs = this.level === 3;

    this.creatures = [
      {
        id: 'trex',
        name: 'Khủng long bạo chúa',
        clipId: 'dino_trex',
        quizClipId: 'dino_quiz_trex',
        craving: 'apple',
        x: 392,
        y: 524,
        hatched: false,
        cracks: 0,
        bounce: 0,
        fedCount: 0,
        hat: 'none',
        tickleCount: 0,
        sneezeTimer: 0,
        jumboTimer: 0,
        spicyTimer: 0,
      },
      {
        id: 'longneck',
        name: 'Khủng long cổ dài',
        clipId: 'dino_longneck',
        quizClipId: 'dino_quiz_longneck',
        craving: 'leaf',
        x: 562,
        y: 524,
        hatched: false,
        cracks: 0,
        bounce: 0,
        fedCount: 0,
        hat: 'none',
        tickleCount: 0,
        sneezeTimer: 0,
        jumboTimer: 0,
        spicyTimer: 0,
      },
      {
        id: 'triceratops',
        name: 'Khủng long ba sừng',
        clipId: 'dino_triceratops',
        quizClipId: 'dino_quiz_triceratops',
        craving: 'leaf',
        x: 732,
        y: 524,
        hatched: false,
        cracks: 0,
        bounce: 0,
        fedCount: 0,
        hat: 'none',
        tickleCount: 0,
        sneezeTimer: 0,
        jumboTimer: 0,
        spicyTimer: 0,
      },
      {
        id: 'puppy',
        name: 'Cún con',
        clipId: 'dino_puppy',
        quizClipId: 'dino_quiz_puppy',
        craving: 'apple',
        x: 902,
        y: 524,
        hatched: !allEggs,
        cracks: allEggs ? 0 : 3,
        bounce: 0,
        fedCount: 0,
        hat: 'none',
        tickleCount: 0,
        sneezeTimer: 0,
        jumboTimer: 0,
        spicyTimer: 0,
      },
      {
        id: 'elephant',
        name: 'Voi con',
        clipId: 'dino_elephant',
        quizClipId: 'dino_quiz_elephant',
        craving: 'leaf',
        x: 1072,
        y: 524,
        hatched: !allEggs,
        cracks: allEggs ? 0 : 3,
        bounce: 0,
        fedCount: 0,
        hat: 'none',
        tickleCount: 0,
        sneezeTimer: 0,
        jumboTimer: 0,
        spicyTimer: 0,
      },
    ];

    this.sandbox = new PhysicsSandbox({
      gravityY: 1.7,
      particles: this.app.particles,
      bounds: { left: 20, top: 20, right: LOGICAL_W - 20, bottom: 594 },
    });

    const ground = Matter.Bodies.rectangle(LOGICAL_W / 2, 624, LOGICAL_W + 400, 70, {
      isStatic: true,
      friction: 0.88,
      restitution: 0.06,
    });
    this.sandbox.addBody(ground, { kind: 'ground', material: 'stone', draggable: false });

    // Spawn ball safely to the left of the mushroom trampoline so it rests peacefully!
    this.bouncyBall = Matter.Bodies.circle(186, 550, 28, {
      restitution: 0.56,
      friction: 0.4,
      frictionAir: 0.022,
      density: 0.0022,
    });
    this.sandbox.addBody(this.bouncyBall, {
      kind: 'ball',
      material: 'ball',
      draggable: true,
      color: '#FF6B6B',
    });

    this.fruits = [];
    this.spawnFruits(4);

    if (speakIntro) {
      narration.speak('Thung lũng Khủng Long nè!', { clipId: 'dino_intro', priority: 'intro' });
    }
  }

  private startMelodyRound(): void {
    const len = this.level === 1 ? 2 : this.level === 2 ? 3 : 4;
    this.melodyTarget = Array.from({ length: len }, () => Math.floor(Math.random() * 5));
    this.melodyInput = [];
    this.playMelodyDemo();
  }

  private playMelodyDemo(): void {
    if (this.melodyTarget.length === 0) return;
    this.clearTimers();
    this.melodyPlaying = true;
    this.melodyTarget.forEach((noteIdx, step) => {
      this.schedule(() => {
        if (this.mode !== 'music' || this.app.getCurrentSceneId() !== 'dino') {
          this.melodyPlaying = false;
          this.melodyFlashIdx = -1;
          return;
        }
        this.melodyFlashIdx = noteIdx;
        soundEngine.playMarimba(noteIdx, 0.34);
        this.creatures[noteIdx].bounce = 0.85;
        this.schedule(() => {
          if (this.melodyFlashIdx === noteIdx) this.melodyFlashIdx = -1;
        }, 380);
        if (step === this.melodyTarget.length - 1) {
          this.schedule(() => {
            this.melodyPlaying = false;
          }, 420);
        }
      }, step * 620 + 250);
    });
  }

  private spawnSpecialDrop(kind: 'chili' | 'berry', x: number, y: number, vx = 0, vy = -2): void {
    if (this.fruits.length > 12) {
      const oldest = this.fruits.shift();
      if (oldest) this.sandbox.removeBody(oldest);
    }
    const body = Matter.Bodies.circle(x, y, 20, {
      restitution: 0.22,
      friction: 0.7,
      frictionAir: 0.03,
    });
    Matter.Body.setVelocity(body, { x: vx, y: vy });
    this.sandbox.addBody(body, {
      kind,
      material: 'soft',
      draggable: true,
      color: kind === 'chili' ? '#E63946' : '#9B7EDE',
    });
    this.fruits.push(body);
  }

  private spawnFruits(count: number, allowBerry = false): void {
    for (let i = 0; i < count; i++) {
      if (this.fruits.length > 10) break;
      const isBerry = allowBerry && i === 0 && Math.random() < 0.48;
      const isApple = !isBerry && i % 2 === 0;
      const body = Matter.Bodies.circle(138 + (Math.random() - 0.5) * 76, 230 + Math.random() * 40, isBerry ? 20 : 18, {
        restitution: isBerry ? 0.25 : 0.1,
        friction: 0.7,
        frictionAir: 0.035,
      });
      this.sandbox.addBody(body, {
        kind: isBerry ? 'berry' : isApple ? 'apple' : 'leaf',
        material: 'soft',
        draggable: true,
        color: isBerry ? '#9B7EDE' : isApple ? '#F25444' : '#6BCB77',
      });
      this.fruits.push(body);
    }
  }

  exit(): void {
    this.clearTimers();
    this.sandbox.dispose();
  }

  getRepeatInstruction(): string {
    if (this.mode === 'dig') {
      return 'Chà ngón tay quét cát để tìm hóa thạch khủng long nha!';
    }
    if (this.mode === 'hatch') {
      return this.level >= 2
        ? 'Ấp trứng rồi cho mỗi bạn ăn đúng món táo hoặc lá nha!'
        : 'Chạm trứng ấp nở, rung cây táo hoặc bật nhún trên nấm đỏ nha!';
    }
    if (this.mode === 'music') {
      return `Nghe giai điệu ${this.melodyTarget.length} nốt rồi gõ lại trên đá nhạc nha!`;
    }
    return 'Chạm vào bạn được hỏi nha con!';
  }

  private getCreaturePos(idx: number): { x: number; y: number } {
    if (this.mode === 'music') {
      return { x: 250 + idx * 195, y: 492 };
    }
    if (this.mode === 'quiz') {
      return { x: 240 + idx * 200, y: 512 };
    }
    return { x: this.creatures[idx]?.x ?? 392 + idx * 170, y: 524 };
  }

  update(dt: number): void {
    if (this.treeShake > 0) this.treeShake = Math.max(0, this.treeShake - dt * 4);
    if (this.volcanoBounce > 0) this.volcanoBounce = Math.max(0, this.volcanoBounce - dt * 3);
    if (this.trampolineBounce > 0) this.trampolineBounce = Math.max(0, this.trampolineBounce - dt * 4);
    for (const c of this.creatures) {
      if (c.bounce > 0) c.bounce = Math.max(0, c.bounce - dt * 3);
      if (c.sneezeTimer > 0) c.sneezeTimer = Math.max(0, c.sneezeTimer - dt * 2.4);
      if (c.jumboTimer > 0) c.jumboTimer = Math.max(0, c.jumboTimer - dt);
      if (c.spicyTimer > 0) c.spicyTimer = Math.max(0, c.spicyTimer - dt);
    }

    if (this.mode !== 'hatch') return;

    // Pterodactyl gliding across sky carrying spicy chili or rainbow berry
    this.pteroX += this.pteroDir * 78 * dt;
    if (this.pteroX < 140) this.pteroDir = 1;
    if (this.pteroX > 1140) this.pteroDir = -1;
    if (this.pteroFlipTimer > 0) this.pteroFlipTimer = Math.max(0, this.pteroFlipTimer - dt);
    if (!this.pteroCarry && this.pteroRespawnTimer > 0) {
      this.pteroRespawnTimer -= dt;
      if (this.pteroRespawnTimer <= 0) {
        this.pteroCarry = Math.random() < 0.6 ? 'chili' : 'berry';
      }
    }

    this.sandbox.step(dt);

    // Interactive Mushroom Trampoline at (252, 582) with 520ms cooldown & rightward arc!
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const body of [this.bouncyBall, ...this.fruits]) {
      const lastBounce = this.trampolineCooldown.get(body) ?? 0;
      if (nowMs - lastBounce < 520) continue;
      if (
        Math.abs(body.position.x - 252) < 40 &&
        body.position.y > 534 &&
        body.position.y < 590 &&
        body.velocity.y > 0.6
      ) {
        this.trampolineCooldown.set(body, nowMs);
        Matter.Sleeping.set(body, false);
        Matter.Body.setVelocity(body, {
          x: 2.8 + Math.random() * 1.8,
          y: -10.5,
        });
        this.trampolineBounce = 1;
        soundEngine.playPop(1.4);
        this.app.particles.burstStars(252, 550, 6);
      }
    }

    for (let i = this.fruits.length - 1; i >= 0; i--) {
      const f = this.fruits[i];
      const fKind = getBodyMeta(f)?.kind;
      for (const c of this.creatures) {
        if (!c.hatched) continue;
        if (Math.hypot(f.position.x - c.x, f.position.y - c.y) < 58) {
          if (fKind === 'chili') {
            this.sandbox.removeBody(f);
            this.fruits.splice(i, 1);
            c.spicyTimer = 3.2;
            c.bounce = 1;
            soundEngine.playSneeze();
            this.app.particles.burstConfetti(c.x, c.y - 40, 18);
            this.app.particles.emitFloatingText(c.x, c.y - 95, 'CAY QUÁ HỘ HỘ!', '#FF595E');
            store.addStars('dino', 1);
            break;
          }
          if (fKind === 'berry') {
            this.sandbox.removeBody(f);
            this.fruits.splice(i, 1);
            c.jumboTimer = 6.0;
            c.bounce = 1;
            soundEngine.playBoing();
            soundEngine.playPartyHorn();
            this.app.particles.burstConfetti(c.x, c.y - 45, 22);
            this.app.particles.emitFloatingText(c.x, c.y - 95, 'SIÊU TO!', '#9B7EDE');
            store.addStars('dino', 1);
            break;
          }
          if (this.level >= 2 && fKind && fKind !== c.craving) {
            Matter.Body.setVelocity(f, { x: -4 + Math.random() * 8, y: -7 });
            void narration.encourage(`Bạn ấy thích ${c.craving === 'apple' ? 'táo' : 'lá'} hơn nè!`);
            break;
          }
          this.sandbox.removeBody(f);
          this.fruits.splice(i, 1);
          c.bounce = 1;
          c.fedCount += 1;
          if (c.fedCount % 3 === 0) {
            soundEngine.playBurp();
            this.app.particles.emitFloatingText(c.x, c.y - 86, 'Ợ! NO QUÁ!', '#6BCB77');
            this.app.particles.spawn({
              x: c.x + 22,
              y: c.y - 36,
              vx: 16,
              vy: -55,
              size: 10,
              color: '#FFFFFF',
              maxLife: 0.85,
              gravity: -25,
              kind: 'bubble',
            });
          } else {
            soundEngine.playCrunch();
            narration.speak('Ngon quá! Cảm ơn con nha!', { clipId: 'dino_yummy', priority: 'chatter' });
          }
          this.app.particles.burstHearts(c.x, c.y - 36, 6);
          store.addStars('dino', 1);
          break;
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#BDEEDB', '#C2E8A9', '#F8F9E6');

    drawSmoothCloud(ctx, 320 + Math.sin(time * 0.4) * 18, 128, 0.85);
    drawSmoothCloud(ctx, 840 + Math.cos(time * 0.35) * 16, 118, 0.9);

    this.renderModeBar(ctx);

    if (this.mode === 'dig') {
      this.renderDigMode(ctx, time);
      return;
    }

    // 2-layer misty prehistoric mountain ridge for realistic depth
    ctx.save();
    ctx.fillStyle = 'rgba(130, 198, 170, 0.42)';
    ctx.beginPath();
    ctx.moveTo(-900, 560);
    ctx.quadraticCurveTo(260, 340, 680, 480);
    ctx.quadraticCurveTo(980, 355, 1380, 495);
    ctx.lineTo(LOGICAL_W + 900, 560);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(92, 168, 126, 0.56)';
    ctx.beginPath();
    ctx.moveTo(-900, 565);
    ctx.quadraticCurveTo(180, 412, 540, 505);
    ctx.quadraticCurveTo(860, 385, 1380, 520);
    ctx.lineTo(LOGICAL_W + 900, 565);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Animated Shimmering Waterfall with white foam splash & concentric pond ripples
    ctx.save();
    ctx.fillStyle = verticalGrad(ctx, 380, 565, '#7BDFF2', 20, -18);
    ctx.fillRect(1148, 392, 34, 175);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 4; i++) {
      const wy = 400 + ((time * 95 + i * 44) % 156);
      roundRectPath(ctx, 1154 + (i % 2) * 12, wy, 7, 18, 3);
      ctx.fill();
    }
    ctx.fillStyle = '#90E0EF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(1165, 568, 56, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2;
    const ripple = (time * 24) % 26;
    ctx.beginPath();
    ctx.ellipse(1165, 568, 14 + ripple, 3.5 + ripple * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(1156, 561, 6 + Math.sin(time * 9) * 1.5, 0, Math.PI * 2);
    ctx.arc(1172, 560, 5 + Math.cos(time * 8) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Friendly Volcano with layered basalt & glowing magma streaks behind Puppy/Elephant
    ctx.save();
    const vScale = (1 + Math.sin(this.volcanoBounce * Math.PI) * 0.08) * 0.78;
    ctx.translate(1060, 495);
    ctx.scale(vScale, vScale);
    ctx.fillStyle = verticalGrad(ctx, -248, 0, '#9C7A5B', 14, -24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-165, 0);
    ctx.quadraticCurveTo(-86, -135, -46, -248);
    ctx.lineTo(46, -248);
    ctx.quadraticCurveTo(86, -135, 165, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7D6045';
    ctx.beginPath();
    ctx.moveTo(-125, 0);
    ctx.quadraticCurveTo(-68, -120, -34, -238);
    ctx.lineTo(4, -238);
    ctx.quadraticCurveTo(-10, -110, -20, 0);
    ctx.closePath();
    ctx.fill();
    // Glowing lava drips down crater rim
    ctx.strokeStyle = '#FF7B00';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, -240);
    ctx.quadraticCurveTo(-22, -205, -14, -180 + Math.sin(time * 3) * 6);
    ctx.moveTo(18, -240);
    ctx.quadraticCurveTo(26, -210, 20, -190 + Math.cos(time * 3) * 5);
    ctx.stroke();
    ctx.fillStyle = radialShade(ctx, 0, -246, 46, '#FF9F1C', 28, -22);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -246, 48, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const puffY = -272 - ((time * 28) % 52);
    const puffR = 9 + Math.sin(time * 5) * 3;
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(Math.sin(time * 3) * 10, puffY, puffR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 249, 238, 0.85)';
    ctx.beginPath();
    ctx.arc(Math.cos(time * 2.5) * 14, puffY - 26, puffR * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Jungle fern fronds & drifting butterfly
    ctx.save();
    for (const [fx, dir] of [
      [36, 1],
      [1244, -1],
    ] as const) {
      ctx.save();
      ctx.translate(fx, 562);
      ctx.scale(dir, 1);
      ctx.fillStyle = verticalGrad(ctx, -20, 10, '#40916C', 20, -20);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      for (const ang of [-0.95, -0.5, -0.1]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(26, -6, 30, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    const bx = 510 + Math.sin(time * 0.9) * 140;
    const by = 290 + Math.cos(time * 1.9) * 28;
    const flap = 0.4 + Math.abs(Math.sin(time * 10)) * 0.7;
    ctx.translate(bx, by);
    ctx.fillStyle = '#FFADAD';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-6, -2, 8 * flap, 10, -0.35, 0, Math.PI * 2);
    ctx.ellipse(6, -2, 8 * flap, 10, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Lush shaded meadow + swaying grass tufts
    fillFullGround(ctx, 584, '#85D48A', INK);
    ctx.save();
    ctx.strokeStyle = '#388E3C';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const gx of [120, 310, 445, 620, 790, 955, 1110]) {
      const sway = Math.sin(time * 2.5 + gx * 0.02) * 3;
      ctx.beginPath();
      ctx.moveTo(gx, 588);
      ctx.quadraticCurveTo(gx - 4 + sway, 574, gx - 8 + sway, 568);
      ctx.moveTo(gx, 588);
      ctx.quadraticCurveTo(gx + 3 + sway, 572, gx + 7 + sway, 569);
      ctx.stroke();
    }
    for (const [fx, fy, petal] of [
      [335, 610, '#FFFFFF'],
      [485, 614, '#FFD166'],
      [660, 608, '#FFFFFF'],
      [855, 614, '#FFADAD'],
      [1155, 612, '#FFFFFF'],
    ] as const) {
      ctx.fillStyle = petal;
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.arc(fx, fy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Hatch-only interactive props (Tree, Mushroom Trampoline) so Music/Quiz stay spacious!
    if (this.mode === 'hatch') {
      // Interactive Mushroom Trampoline at (252, 582)
      ctx.save();
      const trSquash = 1 - Math.sin(this.trampolineBounce * Math.PI) * 0.25;
      ctx.translate(252, 582);
      ctx.scale(2 - trSquash, trSquash);
      ctx.fillStyle = '#FFF4D2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, -14, -18, 28, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = radialShade(ctx, -10, -32, 42, '#F25444', 28, -24);
      ctx.beginPath();
      ctx.ellipse(0, -16, 40, 20, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(-16, -24, 5.5, 0, Math.PI * 2);
      ctx.arc(4, -29, 6.2, 0, Math.PI * 2);
      ctx.arc(22, -22, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Interactive Fruit Tree at (138, 376)
      ctx.save();
      const sway = Math.sin(this.treeShake * Math.PI * 4) * 6;
      ctx.translate(138 + sway, 376);
      ctx.fillStyle = verticalGrad(ctx, -40, 210, '#B57D40', 22, -28);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      roundRectPath(ctx, -22, -40, 44, 248, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = radialShade(ctx, -40, -90, 82, '#52B788', 24, -24);
      for (const [cx, cy, r] of [
        [-58, -70, 56],
        [58, -70, 56],
        [0, -110, 76],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      for (const [ax, ay] of [
        [-54, -74],
        [50, -72],
        [-4, -146],
      ]) {
        ctx.fillStyle = radialShade(ctx, ax - 2, ay - 2, 9, '#F25444', 30, -24);
        ctx.beginPath();
        ctx.arc(ax, ay, 8.5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawRoundedCard(ctx, -64, 42, 128, 34, 14, '#FFFDF7', INK, 2.5);
      drawCrispText(ctx, 'Rung cây', 0, 60, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#2D6A4F',
      });
      ctx.restore();

      // Costume Hat Closet Bar (y = 114, x = 355..925 — clean sky area!)
      DINO_HATS.forEach((ht, idx) => {
        const hx = 355 + idx * 116;
        const selected = this.selectedHat === ht.id;
        drawRoundedCard(ctx, hx, 114, 106, 50, 16, selected ? '#FFD166' : 'rgba(255,253,247,0.92)', INK, selected ? 5 : 2.5);
        drawFunnyHat(ctx, ht.id, hx + 53, 144, 0.72, time);
      });

      // Interactive Flying Pterodactyl carrying Spicy Chili or Rainbow Berry!
      const pteroY = 195 + Math.sin(time * 2.2) * 10;
      ctx.save();
      ctx.translate(this.pteroX, pteroY);
      if (this.pteroDir < 0) ctx.scale(-1, 1);
      if (this.pteroFlipTimer > 0) ctx.rotate((1 - this.pteroFlipTimer / 0.7) * Math.PI * 2);
      drawPterodactyl(ctx, 0, 0, 0.92, time, this.pteroCarry);
      ctx.restore();
    }

    // Quiz Mode Header Card (tappable to replay creature name!)
    if (this.mode === 'quiz') {
      const target = this.creatures[this.quizTargetIdx];
      drawRoundedCard(ctx, 390, 128, 500, 58, 22, 'rgba(255,253,247,0.96)', '#F26B5B', 4);
      drawCrispText(ctx, `Tìm bạn: ${target.name}`, 620, 158, {
        size: 22,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
      drawRoundedCard(ctx, 816, 138, 60, 38, 12, '#FFD166', INK, 2);
      drawCrispText(ctx, 'Nghe', 846, 158, { size: 13.5, font: FONT_DISPLAY, color: INK });
    }

    // Melody Challenge Pill & Dedicated Large Stone Marimba Bars in Music Mode ONLY!
    if (this.mode === 'music') {
      if (this.melodyTarget.length > 0) {
        drawRoundedCard(ctx, 370, 126, 460, 56, 20, 'rgba(255,253,247,0.95)', INK, 4);
        drawCrispText(
          ctx,
          `Nghe & lặp lại (${this.melodyInput.length}/${this.melodyTarget.length}):`,
          495,
          155,
          { size: 16, weight: 800, font: FONT_DISPLAY, color: INK }
        );
        this.melodyTarget.forEach((n, idx) => {
          const done = idx < this.melodyInput.length;
          ctx.fillStyle = done ? STONE_COLORS[n] : '#E6DCC8';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(628 + idx * 30, 154, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        drawRoundedCard(ctx, 738, 134, 82, 40, 14, '#FFD166', INK, 2);
        drawCrispText(ctx, 'Nghe', 779, 155, { size: 15, weight: 800, font: FONT_DISPLAY });
      }

      for (let i = 0; i < 5; i++) {
        const sx = 250 + i * 195;
        const sy = 606;
        const lit = this.melodyFlashIdx === i;
        drawRoundedCard(
          ctx,
          sx - 76,
          sy - 29 - (lit ? 7 : 0),
          152,
          58,
          24,
          lit ? '#FFFDF7' : STONE_COLORS[i],
          INK,
          lit ? 7 : 4
        );
        drawCrispText(ctx, ['Đô', 'Rê', 'Mi', 'Son', 'La'][i], sx, sy + 1 - (lit ? 7 : 0), {
          size: 22,
          weight: 800,
          font: FONT_DISPLAY,
          color: lit ? INK : '#FFF9EE',
          outlineColor: lit ? undefined : INK,
          outlineWidth: lit ? 0 : 3,
        });
      }
    }

    // Creatures / Hatching Eggs
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      const pos = this.getCreaturePos(i);
      const hop = -Math.sin(c.bounce * Math.PI) * 32;
      if (!c.hatched && this.mode === 'hatch') {
        const wobble = Math.sin(time * 3 + i * 1.4) * 0.06;
        ctx.save();
        ctx.translate(pos.x, pos.y + 10 + hop);
        ctx.rotate(wobble);
        drawDinoEgg(ctx, 0, 0, 1.15, c.cracks);
        ctx.restore();
        // 3 crack-progress dots under each egg
        for (let d = 0; d < 3; d++) {
          ctx.fillStyle = d < c.cracks ? '#F26B5B' : '#FFFDF7';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(pos.x - 16 + d * 16, pos.y + 62, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        const happy = c.bounce > 0 || c.sneezeTimer > 0 || c.spicyTimer > 0;
        const y = pos.y + hop;
        const jumboBoost = c.jumboTimer > 0 ? 1.32 : 1;
        const wiggle = c.sneezeTimer > 0 || c.spicyTimer > 0 ? Math.sin(time * 36) * 0.14 : 0;
        ctx.save();
        ctx.translate(pos.x, y);
        if (wiggle !== 0) ctx.rotate(wiggle);
        ctx.scale(jumboBoost, jumboBoost);
        if (c.id === 'trex') drawTRex(ctx, 0, 0, 1.12, '#6BCB77', happy, time);
        else if (c.id === 'longneck') drawLongNeckDino(ctx, 0, 0, 1.1, '#5AA9E6', happy, time);
        else if (c.id === 'triceratops') drawTriceratops(ctx, 0, 0, 1.08, '#FFB703', happy, time);
        else if (c.id === 'puppy') drawPuppy(ctx, 0, 6, 1.08, happy, time);
        else drawElephant(ctx, 0, 0, 1.08, happy, time);

        // Spicy Rainbow Fire Breath & Hot Rosy Cheeks!
        if (c.spicyTimer > 0) {
          const my = c.id === 'longneck' ? -36 : c.id === 'trex' ? -14 : -4;
          const mx = c.id === 'longneck' ? 38 : c.id === 'trex' ? 34 : 30;
          const rCols = ['#FF595E', '#FF9F1C', '#FFD166', '#6BCB77', '#7BDFF2'];
          rCols.forEach((col, ri) => {
            const dist = ((time * 120 + ri * 16) % 62);
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(mx + dist, my + Math.sin(time * 22 + ri) * 6, 8 + ri * 1.4, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Cool sunglasses in Music Band mode!
        if (this.mode === 'music') {
          const sy = c.id === 'longneck' ? -46 : c.id === 'trex' ? -30 : -20;
          const sx = c.id === 'longneck' ? 14 : c.id === 'trex' ? 10 : 6;
          drawSillyShades(ctx, sx, sy, 0.56);
        }
        // Costume hat on top of head!
        if (c.hat !== 'none') {
          const hy = c.id === 'longneck' ? -62 : c.id === 'trex' ? -50 : -40;
          const hx = c.id === 'longneck' ? 16 : c.id === 'trex' ? 6 : 2;
          drawFunnyHat(ctx, c.hat, hx, hy, 0.72, time);
        }
        ctx.restore();

        if (this.mode === 'hatch' && c.fedCount === 0) {
          ctx.save();
          ctx.translate(pos.x + 28, y - 62 + Math.sin(time * 2.5 + i) * 3);
          ctx.fillStyle = 'rgba(255,253,248,0.95)';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = c.craving === 'apple' ? '#F25444' : '#6BCB77';
          ctx.beginPath();
          if (c.craving === 'apple') ctx.arc(0, 0, 7, 0, Math.PI * 2);
          else ctx.ellipse(0, 0, 8, 5, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    if (this.mode === 'hatch') {
      // Fruits & leaves
      for (const f of this.fruits) {
        const meta = getBodyMeta(f);
        ctx.save();
        ctx.translate(f.position.x, f.position.y);
        ctx.rotate(f.angle);
        if (meta?.kind === 'chili') {
          ctx.fillStyle = '#E63946';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-10, -8);
          ctx.quadraticCurveTo(4, -14, 14, -2);
          ctx.quadraticCurveTo(6, 14, -14, 10);
          ctx.quadraticCurveTo(-2, 2, -10, -8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#6BCB77';
          ctx.beginPath();
          ctx.ellipse(9, -8, 6, 4, -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (meta?.kind === 'berry') {
          const rCols = ['#FF6B6B', '#FFD166', '#6BCB77', '#5AA9E6', '#9B7EDE'];
          for (let ri = 0; ri < rCols.length; ri++) {
            const ang = time * 4 + (ri * Math.PI * 2) / rCols.length;
            ctx.fillStyle = rCols[ri];
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 9, Math.sin(ang) * 9, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.fillStyle = '#FFFDF7';
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (meta?.kind === 'apple') {
          ctx.strokeStyle = '#6C4A2C';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.lineTo(2, -23);
          ctx.stroke();
          ctx.fillStyle = radialShade(ctx, -5, -5, 18, '#F25444', 28, -26);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.52)';
          ctx.beginPath();
          ctx.ellipse(-6, -5, 4, 7, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#6BCB77';
          ctx.beginPath();
          ctx.ellipse(7, -17, 8, 4.5, -0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = radialShade(ctx, -4, -3, 20, '#6BCB77', 24, -22);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, 20, 11, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-14, -3);
          ctx.lineTo(14, 3);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Bouncy beach ball
      ctx.save();
      ctx.translate(this.bouncyBall.position.x, this.bouncyBall.position.y);
      ctx.rotate(this.bouncyBall.angle);
      ctx.fillStyle = radialShade(ctx, -8, -8, 28, '#FF6B6B', 24, -24);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 0.7);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ECDC4';
      ctx.beginPath();
      ctx.arc(0, 0, 28, Math.PI * 0.9, Math.PI * 1.5);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-9, -11, 7, 4, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    void FONT_BODY;
  }

  private renderDigMode(ctx: CanvasRenderingContext2D, time: number): void {
    const pitX = 240;
    const pitY = 182;
    const pitW = 800;
    const pitH = 404;
    const totalTiles = this.digCols * this.digRows;
    const pct = Math.min(100, Math.round((this.digCleared.size / Math.max(1, totalTiles)) * 100));
    const target = FOSSIL_KINDS[this.digIdx % FOSSIL_KINDS.length];

    fillFullGround(ctx, 598, '#D9A76A', INK);

    // Header pill safely below subtitle pill
    drawRoundedCard(ctx, 410, 128, 460, 42, 18, 'rgba(255,253,247,0.95)', INK, 3);
    drawCrispText(
      ctx,
      this.digComplete ? `${target.label} đã tỉnh dậy! ★` : `Chà cát tìm hóa thạch • Đã đào ${pct}%`,
      640,
      150,
      { size: 17, weight: 800, font: FONT_DISPLAY, color: this.digComplete ? '#2A9D8F' : INK }
    );

    // Wooden-framed Excavation Sand Pit
    drawRoundedCard(ctx, pitX - 18, pitY - 18, pitW + 36, pitH + 36, 30, '#B57D40', INK, 7);
    ctx.save();
    roundRectPath(ctx, pitX, pitY, pitW, pitH, 20);
    ctx.fillStyle = verticalGrad(ctx, pitY, pitY + pitH, '#7D6045', 14, -22);
    ctx.fill();
    ctx.clip();

    // True articulated Dinosaur Fossil Skeleton OR awakened vibrant baby Dino!
    const dinoHop = this.digComplete ? -Math.abs(Math.sin(time * 7)) * 22 : 0;
    ctx.save();
    if (!this.digComplete) {
      ctx.fillStyle = 'rgba(255, 232, 163, 0.22)';
      ctx.beginPath();
      ctx.ellipse(640, 392, 240, 130, 0, 0, Math.PI * 2);
      ctx.fill();
      drawDinoSkeleton(ctx, target.id, 640, 392, 2.35);
    } else if (target.id === 'trex') {
      drawTRex(ctx, 640, 392 + dinoHop, 2.6, target.color, true, time);
    } else if (target.id === 'longneck') {
      drawLongNeckDino(ctx, 640, 392 + dinoHop, 2.6, target.color, true, time);
    } else {
      drawTriceratops(ctx, 640, 392 + dinoHop, 2.6, target.color, true, time);
    }
    ctx.restore();

    // Remaining sand mound tiles (fast flat alternating colors — zero per-tile radialGradient lag!)
    const tw = pitW / this.digCols;
    const th = pitH / this.digRows;
    // Hidden Golden Rubber Duck treasure underneath bonus corner tile!
    const br = Math.floor(this.digBonusCell / this.digCols);
    const bc = this.digBonusCell % this.digCols;
    drawRubberDuck(ctx, pitX + bc * tw + tw * 0.5, pitY + br * th + th * 0.52, 0.72, 0);
    for (let r = 0; r < this.digRows; r++) {
      for (let c = 0; c < this.digCols; c++) {
        const key = r * this.digCols + c;
        if (this.digCleared.has(key)) continue;
        const tx = pitX + c * tw;
        const ty = pitY + r * th;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#E8C589' : '#DFB977';
        ctx.strokeStyle = 'rgba(139, 90, 43, 0.35)';
        ctx.lineWidth = 2;
        roundRectPath(ctx, tx + 2, ty + 2, tw - 4, th - 4, 14);
        ctx.fill();
        ctx.stroke();
        // Light highlight edge + tiny pebbles
        ctx.fillStyle = 'rgba(255, 250, 232, 0.38)';
        roundRectPath(ctx, tx + 8, ty + 6, tw - 16, Math.min(10, th * 0.2), 6);
        ctx.fill();
        ctx.fillStyle = 'rgba(139, 90, 43, 0.25)';
        ctx.beginPath();
        ctx.arc(tx + tw * 0.3, ty + th * 0.45, 3, 0, Math.PI * 2);
        ctx.arc(tx + tw * 0.7, ty + th * 0.7, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Animated wooden brush cursor inside sand pit
    if (!this.digComplete && this.digDragging) {
      ctx.save();
      ctx.translate(this.brushPos.x, this.brushPos.y);
      ctx.rotate(-0.45 + Math.sin(time * 24) * 0.14);
      ctx.fillStyle = '#D9A76A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, -8, -44, 16, 40, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      roundRectPath(ctx, -14, -8, 28, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE599';
      roundRectPath(ctx, -18, 4, 36, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (this.digComplete) {
      drawRoundedCard(ctx, 540, 626, 200, 56, 20, '#6BCB77', INK, 5);
      drawCrispText(ctx, 'Đào tiếp >', 640, 655, {
        size: 20,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#16301B',
      });
    }
  }

  private sweepSandAt(x: number, y: number): void {
    if (this.digComplete) return;
    const pitX = 240;
    const pitY = 182;
    const pitW = 800;
    const pitH = 404;
    if (x < pitX || x > pitX + pitW || y < pitY || y > pitY + pitH) return;
    this.brushPos = { x, y };
    const tw = pitW / this.digCols;
    const th = pitH / this.digRows;
    let newlyCleared = false;

    for (let r = 0; r < this.digRows; r++) {
      for (let c = 0; c < this.digCols; c++) {
        const key = r * this.digCols + c;
        if (this.digCleared.has(key)) continue;
        const cx = pitX + c * tw + tw / 2;
        const cy = pitY + r * th + th / 2;
        if (Math.hypot(x - cx, y - cy) < Math.max(tw, th) * 0.62) {
          this.digCleared.add(key);
          this.app.particles.puffDust(cx, cy, 3);
          newlyCleared = true;
          if (!this.digBonusFound && key === this.digBonusCell) {
            this.digBonusFound = true;
            soundEngine.playPartyHorn();
            soundEngine.playSqueakDuck();
            this.app.particles.burstStars(cx, cy, 14);
            this.app.particles.emitFloatingText(cx, cy - 26, 'BÁU VẬT!', '#FFD166');
            store.addStars('dino', 1);
          }
        }
      }
    }

    if (newlyCleared) {
      const now = performance.now();
      if (now - this.lastBrushSound > 90) {
        soundEngine.playBrushSand();
        this.lastBrushSound = now;
      }
      const total = this.digCols * this.digRows;
      if (this.digCleared.size / total >= 0.82) {
        this.digComplete = true;
        for (let k = 0; k < total; k++) this.digCleared.add(k);
        soundEngine.playDinoRoar();
        this.app.particles.burstConfetti(640, 340, 26);
        this.app.particles.burstStars(640, 340, 14);
        store.addStars('dino', 1);
        void narration.celebrate('Hoan hô! Con tìm thấy khủng long rồi!');
      }
    }
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const modes: Array<{ id: DinoMode; label: string; icon: 'egg' | 'fossil' | 'xylophone' | 'dino_quiz' }> = [
      { id: 'hatch', label: 'Ấp Trứng', icon: 'egg' },
      { id: 'dig', label: 'Đào Hóa Thạch', icon: 'fossil' },
      { id: 'music', label: 'Nhạc Đá', icon: 'xylophone' },
      { id: 'quiz', label: 'Đố Vui', icon: 'dino_quiz' },
    ];
    modes.forEach((m, idx) => {
      const bx = 104 + idx * 218;
      drawModeTab(ctx, bx, 14, 206, 60, {
        icon: m.icon,
        label: m.label,
        active: this.mode === m.id,
      });
    });
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 12 && ev.y <= 76) {
      const ids: DinoMode[] = ['hatch', 'dig', 'music', 'quiz'];
      for (let i = 0; i < 4; i++) {
        const bx = 104 + i * 218;
        if (ev.x >= bx && ev.x <= bx + 206) {
          this.mode = ids[i];
          this.clearTimers();
          if (this.mode === 'dig') {
            this.setupDigPit();
            soundEngine.playBrushSand();
          } else if (this.mode === 'music') {
            this.creatures.forEach((c) => (c.hatched = true));
            soundEngine.playMarimba(4);
            this.startMelodyRound();
            narration.speak('Gõ đá nhạc chơi nha!', { clipId: 'dino_music_intro', priority: 'intro' });
          } else if (this.mode === 'quiz') {
            this.creatures.forEach((c) => (c.hatched = true));
            this.pickNewQuiz();
          } else {
            soundEngine.playPop();
          }
          return;
        }
      }
    }

    if (this.mode === 'dig') {
      if (this.digComplete && ev.x >= 540 && ev.x <= 740 && ev.y >= 626 && ev.y <= 682) {
        this.digIdx += 1;
        this.setupDigPit();
        soundEngine.playPop();
        return;
      }
      this.digDragging = true;
      this.sweepSandAt(ev.x, ev.y);
      return;
    }

    if (this.mode === 'quiz' && ev.x >= 390 && ev.x <= 890 && ev.y >= 128 && ev.y <= 186) {
      const target = this.creatures[this.quizTargetIdx];
      narration.speak(`Tìm bạn ${target.name} nha!`, {
        clipId: target.quizClipId,
        priority: 'essential',
      });
      return;
    }

    if (this.mode === 'music' && ev.x >= 738 && ev.x <= 820 && ev.y >= 134 && ev.y <= 174) {
      this.playMelodyDemo();
      return;
    }

    if (this.mode === 'hatch' && ev.y >= 112 && ev.y <= 166) {
      for (let idx = 0; idx < DINO_HATS.length; idx++) {
        const hx = 355 + idx * 116;
        if (ev.x >= hx && ev.x <= hx + 106) {
          this.selectedHat = DINO_HATS[idx].id;
          soundEngine.playPop(1.25);
          // Dress a hatched dino immediately or cycle all hatched dinos!
          const hatched = this.creatures.filter((cr) => cr.hatched);
          const unhatted = hatched.find((cr) => cr.hat === 'none');
          if (unhatted) {
            unhatted.hat = this.selectedHat;
            unhatted.bounce = 1;
          } else if (hatched.length > 0) {
            hatched.forEach((cr) => {
              cr.hat = this.selectedHat;
              cr.bounce = 0.85;
            });
          }
          if (!this.allHatsPartyDone && this.creatures.every((cr) => cr.hatched && cr.hat !== 'none')) {
            this.allHatsPartyDone = true;
            soundEngine.playPartyHorn();
            this.app.particles.burstConfetti(640, 260, 28);
            this.app.particles.emitFloatingText(640, 230, 'TIỆC MŨ!', '#FF758F');
          }
          return;
        }
      }
    }

    if (this.mode === 'hatch' && Math.hypot(ev.x - this.pteroX, ev.y - 195) <= 58) {
      soundEngine.playPterodactylCry();
      this.pteroFlipTimer = 0.7;
      if (this.pteroCarry) {
        const dropKind = this.pteroCarry;
        this.pteroCarry = null;
        this.pteroRespawnTimer = 2.4;
        this.spawnSpecialDrop(dropKind, this.pteroX, 224, this.pteroDir * 1.4, -1.5);
        this.app.particles.burstStars(this.pteroX, 212, 8);
        this.app.particles.emitFloatingText(
          this.pteroX,
          164,
          dropKind === 'chili' ? 'ỚT CAY NÈ!' : 'QUẢ CẦU VỒNG!',
          dropKind === 'chili' ? '#FF595E' : '#9B7EDE'
        );
      }
      return;
    }

    if (this.mode === 'hatch' && Math.hypot(ev.x - 138, ev.y - 266) <= 95) {
      this.treeShake = 1;
      soundEngine.playWoodClack(0.7, 0.9);
      this.spawnFruits(2, true);
      narration.speak('Rung cây táo rơi nè!', { clipId: 'dino_tree', priority: 'chatter' });
      return;
    }

    if (Math.hypot(ev.x - 1060, ev.y - 385) <= 85) {
      this.volcanoBounce = 1;
      soundEngine.playBoing();
      soundEngine.playPartyHorn();
      this.app.particles.burstStars(1060, 300, 14);
      this.app.particles.burstConfetti(1060, 300, 14);
      if (this.mode === 'hatch') {
        const gift: 'chili' | 'berry' = Math.random() < 0.55 ? 'chili' : 'berry';
        this.spawnSpecialDrop(gift, 1020, 290, -5.2 - Math.random() * 2.2, -7.8);
      }
      narration.speak('Bùm! Phun sao lấp lánh!', { clipId: 'dino_volcano', priority: 'chatter' });
      return;
    }

    if (this.mode === 'music') {
      for (let i = 0; i < 5; i++) {
        const sx = 250 + i * 195;
        if (Math.abs(ev.x - sx) <= 78 && Math.abs(ev.y - 606) <= 32) {
          soundEngine.playMarimba(i, 0.3);
          this.app.particles.burstStars(sx, 578, 6);
          this.creatures[i].bounce = 1;
          this.melodyFlashIdx = i;
          this.schedule(() => {
            if (this.melodyFlashIdx === i) this.melodyFlashIdx = -1;
          }, 200);

          if (!this.melodyPlaying && this.melodyTarget.length > 0) {
            const expected = this.melodyTarget[this.melodyInput.length];
            if (i === expected) {
              this.melodyInput.push(i);
              if (this.melodyInput.length === this.melodyTarget.length) {
                store.addStars('dino', 1);
                this.app.particles.burstConfetti(640, 260, 24);
                void narration.celebrate('Hay quá! Con gõ đúng giai điệu rồi!');
                this.schedule(() => {
                  if (this.mode === 'music' && this.app.getCurrentSceneId() === 'dino') {
                    this.startMelodyRound();
                  }
                }, 1600);
              }
            } else {
              this.melodyInput = [];
              void narration.encourage('Thử lại nha con!');
              this.schedule(() => {
                if (this.mode === 'music' && this.app.getCurrentSceneId() === 'dino') {
                  this.playMelodyDemo();
                }
              }, 900);
            }
          }
          return;
        }
      }
    }

    if (this.mode === 'hatch') {
      const hitBody = this.sandbox.startDrag(ev.id, ev.x, ev.y);
      if (hitBody) return;
    }

    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      const pos = this.getCreaturePos(i);
      if (Math.hypot(ev.x - pos.x, ev.y - pos.y) <= 62) {
        if (!c.hatched && this.mode === 'hatch') {
          c.cracks += 1;
          c.bounce = 0.8;
          soundEngine.playEggCrack();
          this.app.particles.puffDust(pos.x, pos.y, 5);
          if (c.cracks >= 3) {
            c.hatched = true;
            c.bounce = 1;
            soundEngine.playDinoRoar();
            this.app.particles.burstConfetti(pos.x, pos.y - 20, 18);
            store.addStars('dino', 1);
            void narration.celebrate(`Tách tách! ${c.name} chào đời rồi!`, 'praise', c.clipId);
          } else {
            narration.speak('Cộc cộc! Chạm nữa nha!', {
              clipId: 'dino_egg_tap',
              priority: 'chatter',
            });
          }
          return;
        }

        c.bounce = 1;
        if (this.mode === 'quiz') {
          if (i === this.quizTargetIdx) {
            store.addStars('dino', 1);
            this.app.particles.burstStars(pos.x, pos.y - 20, 14);
            void narration.celebrate(`Đúng rồi! Đây là ${c.name}!`);
            this.schedule(() => {
              if (this.mode === 'quiz' && this.app.getCurrentSceneId() === 'dino') {
                this.pickNewQuiz();
              }
            }, this.level === 3 ? 1600 : 2100);
          } else {
            void narration.encourage('Chưa đúng rồi, chọn lại nha!');
          }
          return;
        }

        if (this.mode === 'hatch') {
          c.hat = this.selectedHat;
          c.tickleCount = (c.tickleCount + 1) % 3;
          if (c.tickleCount === 2) {
            c.sneezeTimer = 1;
            soundEngine.playSneeze();
            this.app.particles.burstStars(pos.x + 28, pos.y - 26, 12);
            this.app.particles.emitFloatingText(pos.x, pos.y - 76, 'ÁT-XÌ!', '#FF758F');
          } else if (c.tickleCount === 1) {
            soundEngine.playGiggle();
            this.app.particles.burstHearts(pos.x, pos.y - 30, 5);
            this.app.particles.emitFloatingText(pos.x, pos.y - 70, 'HIHI!', '#FFD166');
          } else {
            soundEngine.playDinoRoar();
            this.app.particles.burstHearts(pos.x, pos.y - 30, 4);
            narration.speak(`${c.name}!`, { clipId: c.clipId, priority: 'essential' });
          }
          if (!this.allHatsPartyDone && this.creatures.every((cr) => cr.hatched && cr.hat !== 'none')) {
            this.allHatsPartyDone = true;
            soundEngine.playPartyHorn();
            this.app.particles.burstConfetti(640, 260, 28);
          }
          return;
        }
        soundEngine.playDinoRoar();
        this.app.particles.burstHearts(pos.x, pos.y - 30, 4);
        this.app.particles.emitFloatingText(pos.x, pos.y - 72, '♪ ♫', STONE_COLORS[i % STONE_COLORS.length]);
        narration.speak(`${c.name}!`, { clipId: c.clipId, priority: 'essential' });
        return;
      }
    }
  }

  private pickNewQuiz(): void {
    const poolSize = this.level === 1 ? 3 : this.creatures.length;
    this.quizTargetIdx = Math.floor(Math.random() * poolSize);
    const target = this.creatures[this.quizTargetIdx];
    narration.speak(`Tìm bạn ${target.name} nha!`, {
      clipId: target.quizClipId,
      priority: 'essential',
    });
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.mode === 'dig') {
      if (this.digDragging) this.sweepSandAt(ev.x, ev.y);
      return;
    }
    this.sandbox.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.digDragging = false;
    this.sandbox.endDrag(ev.id);
  }
}
