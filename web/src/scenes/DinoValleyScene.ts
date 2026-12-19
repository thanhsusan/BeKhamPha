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
  INK,
  drawCrispText,
  drawDinoEgg,
  drawElephant,
  drawLongNeckDino,
  drawPuppy,
  drawRoundedCard,
  drawSmoothCloud,
  drawTRex,
  drawTriceratops,
} from '../graphics/painter';

type DinoMode = 'hatch' | 'music' | 'quiz';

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
}

const STONE_COLORS = ['#F26B5B', '#FFB703', '#6BCB77', '#5AA9E6', '#9B7EDE'];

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
  private level: DifficultyLevel = 1;
  private melodyTarget: number[] = [];
  private melodyInput: number[] = [];
  private melodyFlashIdx = -1;
  private melodyPlaying = false;

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('dino');
    this.mode = 'hatch';
    this.setupWorld(true);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.setupWorld(false);
    if (this.mode === 'music') this.startMelodyRound();
    if (this.mode === 'quiz') {
      this.creatures.forEach((c) => (c.hatched = true));
      this.pickNewQuiz();
    }
  }

  private setupWorld(speakIntro: boolean): void {
    this.sandbox?.dispose();
    this.treeShake = 0;
    this.volcanoBounce = 0;
    const allEggs = this.level === 3;

    this.creatures = [
      {
        id: 'trex',
        name: 'Khủng long bạo chúa',
        clipId: 'dino_trex',
        quizClipId: 'dino_quiz_trex',
        craving: 'apple',
        x: 380,
        y: 502,
        hatched: false,
        cracks: 0,
        bounce: 0,
        fedCount: 0,
      },
      {
        id: 'longneck',
        name: 'Khủng long cổ dài',
        clipId: 'dino_longneck',
        quizClipId: 'dino_quiz_longneck',
        craving: 'leaf',
        x: 560,
        y: 502,
        hatched: false,
        cracks: 0,
        bounce: 0,
        fedCount: 0,
      },
      {
        id: 'triceratops',
        name: 'Khủng long ba sừng',
        clipId: 'dino_triceratops',
        quizClipId: 'dino_quiz_triceratops',
        craving: 'leaf',
        x: 740,
        y: 502,
        hatched: false,
        cracks: 0,
        bounce: 0,
        fedCount: 0,
      },
      {
        id: 'puppy',
        name: 'Cún con',
        clipId: 'dino_puppy',
        quizClipId: 'dino_quiz_puppy',
        craving: 'apple',
        x: 920,
        y: 502,
        hatched: !allEggs,
        cracks: allEggs ? 0 : 3,
        bounce: 0,
        fedCount: 0,
      },
      {
        id: 'elephant',
        name: 'Voi con',
        clipId: 'dino_elephant',
        quizClipId: 'dino_quiz_elephant',
        craving: 'leaf',
        x: 1090,
        y: 502,
        hatched: !allEggs,
        cracks: allEggs ? 0 : 3,
        bounce: 0,
        fedCount: 0,
      },
    ];

    this.sandbox = new PhysicsSandbox({
      gravityY: 0.95,
      particles: this.app.particles,
      bounds: { left: 20, top: 20, right: LOGICAL_W - 20, bottom: 590 },
    });

    const ground = Matter.Bodies.rectangle(LOGICAL_W / 2, 625, LOGICAL_W + 400, 70, {
      isStatic: true,
      friction: 0.6,
      restitution: 0.55,
    });
    this.sandbox.addBody(ground, { kind: 'ground', material: 'stone', draggable: false });

    // Spawn bouncy ball cleanly away from tree canopy and eggs
    this.bouncyBall = Matter.Bodies.circle(355, 360, 28, {
      restitution: 0.88,
      friction: 0.1,
      density: 0.0018,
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
    if (this.melodyPlaying || this.melodyTarget.length === 0) return;
    this.melodyPlaying = true;
    this.melodyTarget.forEach((noteIdx, step) => {
      window.setTimeout(() => {
        if (this.mode !== 'music' || this.app.getCurrentSceneId() !== 'dino') {
          this.melodyPlaying = false;
          this.melodyFlashIdx = -1;
          return;
        }
        this.melodyFlashIdx = noteIdx;
        soundEngine.playMarimba(noteIdx, 0.34);
        this.creatures[noteIdx].bounce = 0.85;
        window.setTimeout(() => {
          if (this.melodyFlashIdx === noteIdx) this.melodyFlashIdx = -1;
        }, 380);
        if (step === this.melodyTarget.length - 1) {
          window.setTimeout(() => {
            this.melodyPlaying = false;
          }, 420);
        }
      }, step * 620 + 250);
    });
  }

  private spawnFruits(count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.fruits.length > 10) break;
      const isApple = i % 2 === 0;
      const body = Matter.Bodies.circle(155 + (Math.random() - 0.5) * 90, 210 + Math.random() * 40, 18, {
        restitution: 0.48,
        friction: 0.4,
      });
      this.sandbox.addBody(body, {
        kind: isApple ? 'apple' : 'leaf',
        material: 'soft',
        draggable: true,
        color: isApple ? '#F25444' : '#6BCB77',
      });
      this.fruits.push(body);
    }
  }

  exit(): void {
    this.sandbox.dispose();
  }

  getRepeatInstruction(): string {
    if (this.mode === 'hatch') {
      return this.level >= 2
        ? 'Ấp trứng rồi cho mỗi bạn ăn đúng món táo hoặc lá nha!'
        : 'Chạm quả trứng để ấp nở hoặc rung cây táo nha!';
    }
    if (this.mode === 'music') {
      return `Nghe giai điệu ${this.melodyTarget.length} nốt rồi gõ lại trên đá nhạc nha!`;
    }
    return 'Chạm vào bạn được hỏi nha con!';
  }

  update(dt: number): void {
    this.sandbox.step(dt);
    if (this.treeShake > 0) this.treeShake = Math.max(0, this.treeShake - dt * 4);
    if (this.volcanoBounce > 0) this.volcanoBounce = Math.max(0, this.volcanoBounce - dt * 3);
    for (const c of this.creatures) {
      if (c.bounce > 0) c.bounce = Math.max(0, c.bounce - dt * 3);
    }

    for (let i = this.fruits.length - 1; i >= 0; i--) {
      const f = this.fruits[i];
      const fKind = getBodyMeta(f)?.kind;
      for (const c of this.creatures) {
        if (!c.hatched) continue;
        if (Math.hypot(f.position.x - c.x, f.position.y - c.y) < 54) {
          if (this.level >= 2 && fKind && fKind !== c.craving) {
            // Gently bounce wrong snack away in Lv.2+
            Matter.Body.setVelocity(f, { x: -4 + Math.random() * 8, y: -7 });
            void narration.encourage(`Bạn ấy thích ${c.craving === 'apple' ? 'táo' : 'lá'} hơn nè!`);
            break;
          }
          this.sandbox.removeBody(f);
          this.fruits.splice(i, 1);
          c.bounce = 1;
          c.fedCount += 1;
          soundEngine.playChomp();
          this.app.particles.burstHearts(c.x, c.y - 36, 6);
          store.addStars('dino', 1);
          narration.speak('Ngon quá! Cảm ơn con nha!', { clipId: 'dino_yummy', priority: 'chatter' });
          break;
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#D7F5E9', '#BDE4A7', '#FAF3E3');

    drawSmoothCloud(ctx, 320 + Math.sin(time * 0.4) * 18, 128, 0.85);
    drawSmoothCloud(ctx, 840 + Math.cos(time * 0.35) * 16, 118, 0.9);

    // Distant misty prehistoric ridge for layered depth
    ctx.save();
    ctx.fillStyle = 'rgba(130, 196, 152, 0.5)';
    ctx.beginPath();
    ctx.moveTo(-900, 560);
    ctx.quadraticCurveTo(180, 420, 540, 505);
    ctx.quadraticCurveTo(860, 385, 1380, 520);
    ctx.lineTo(LOGICAL_W + 900, 560);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Friendly Layered Rainbow-Star Volcano positioned cleanly in background behind Puppy/Elephant
    ctx.save();
    const vScale = (1 + Math.sin(this.volcanoBounce * Math.PI) * 0.08) * 0.78;
    ctx.translate(1060, 495);
    ctx.scale(vScale, vScale);
    ctx.fillStyle = '#9C7A5B';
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

    // Soft highlight slope
    ctx.fillStyle = '#B89674';
    ctx.beginPath();
    ctx.moveTo(-125, 0);
    ctx.quadraticCurveTo(-68, -120, -34, -238);
    ctx.lineTo(4, -238);
    ctx.quadraticCurveTo(-10, -110, -20, 0);
    ctx.closePath();
    ctx.fill();

    // Glowing playful lava cap & star puff
    ctx.fillStyle = '#FF9F1C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -246, 48, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    const puffY = -272 - ((time * 28) % 52);
    const puffR = 9 + Math.sin(time * 5) * 3;
    ctx.beginPath();
    ctx.arc(Math.sin(time * 3) * 10, puffY, puffR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 249, 238, 0.85)';
    ctx.beginPath();
    ctx.arc(Math.cos(time * 2.5) * 14, puffY - 26, puffR * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Prehistoric fern fronds & fluttering butterfly near meadow
    ctx.save();
    for (const [fx, dir] of [[36, 1], [1244, -1]] as const) {
      ctx.save();
      ctx.translate(fx, 562);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#40916C';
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
    // Gentle fluttering butterfly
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

    // Grassy Meadow full-bleed with cute daisies & grass tufts
    fillFullGround(ctx, 560, '#8CD790', INK);
    ctx.save();
    for (const [fx, fy, petal] of [
      [285, 588, '#FFFFFF'],
      [475, 594, '#FFD166'],
      [660, 584, '#FFFFFF'],
      [855, 592, '#FFADAD'],
      [1155, 590, '#FFFFFF'],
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

    // Interactive Fruit Tree on left with crisp badge pill
    ctx.save();
    const sway = Math.sin(this.treeShake * Math.PI * 4) * 6;
    ctx.translate(158 + sway, 360);
    ctx.fillStyle = '#B57D40';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.fillRect(-20, -40, 40, 240);
    ctx.strokeRect(-20, -40, 40, 240);

    ctx.fillStyle = '#52B788';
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
    // Red decorative apples on canopy
    ctx.fillStyle = '#F25444';
    for (const [ax, ay] of [[-54, -74], [50, -72], [-4, -146]]) {
      ctx.beginPath();
      ctx.arc(ax, ay, 8, 0, Math.PI * 2);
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

    this.renderModeBar(ctx);

    // Melody Challenge Pill in Music Mode
    if (this.mode === 'music' && this.melodyTarget.length > 0) {
      drawRoundedCard(ctx, 370, 126, 460, 56, 20, 'rgba(255,253,247,0.95)', INK, 4);
      drawCrispText(ctx, `Nghe & lặp lại (${this.melodyInput.length}/${this.melodyTarget.length}):`, 495, 155, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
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

    // 5 Musical Xylophone Stones
    for (let i = 0; i < 5; i++) {
      const sx = 320 + i * 165;
      const sy = 626;
      const lit = this.melodyFlashIdx === i;
      drawRoundedCard(
        ctx,
        sx - 64,
        sy - 24 - (lit ? 6 : 0),
        128,
        48,
        22,
        lit ? '#FFFDF7' : STONE_COLORS[i],
        INK,
        lit ? 6 : 4
      );
      drawCrispText(ctx, ['Đô', 'Rê', 'Mi', 'Son', 'La'][i], sx, sy + 1 - (lit ? 6 : 0), {
        size: 19,
        weight: 800,
        font: FONT_DISPLAY,
        color: lit ? INK : '#FFF9EE',
        outlineColor: lit ? undefined : INK,
        outlineWidth: lit ? 0 : 3,
      });
    }

    // Creatures or gently wobbling Eggs
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      const hop = -Math.sin(c.bounce * Math.PI) * 32;
      if (!c.hatched) {
        const wobble = Math.sin(time * 3 + i * 1.4) * 0.06;
        ctx.save();
        ctx.translate(c.x, c.y + 12 + hop);
        ctx.rotate(wobble);
        drawDinoEgg(ctx, 0, 0, 1.15, c.cracks);
        ctx.restore();
      } else {
        const happy = c.bounce > 0;
        const y = c.y + hop;
        if (c.id === 'trex') drawTRex(ctx, c.x, y, 1.12, '#6BCB77', happy, time);
        else if (c.id === 'longneck') drawLongNeckDino(ctx, c.x, y, 1.1, '#5AA9E6', happy, time);
        else if (c.id === 'triceratops') drawTriceratops(ctx, c.x, y, 1.08, '#FFB703', happy, time);
        else if (c.id === 'puppy') drawPuppy(ctx, c.x, y + 6, 1.08, happy, time);
        else drawElephant(ctx, c.x, y, 1.08, happy, time);

        // Craving food thought bubble in Hatch mode
        if (this.mode === 'hatch' && c.fedCount === 0) {
          ctx.save();
          ctx.translate(c.x + 28, y - 62 + Math.sin(time * 2.5 + i) * 3);
          ctx.fillStyle = 'rgba(255,253,248,0.92)';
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

    for (const f of this.fruits) {
      const meta = getBodyMeta(f);
      ctx.save();
      ctx.translate(f.position.x, f.position.y);
      ctx.rotate(f.angle);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.fillStyle = meta?.color ?? '#F25444';
      if (meta?.kind === 'apple') {
        // Stem + glossy red apple + cute leaf
        ctx.strokeStyle = '#6C4A2C';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(2, -23);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.ellipse(-6, -5, 4, 7, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6BCB77';
        ctx.beginPath();
        ctx.ellipse(7, -17, 8, 4.5, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Veined emerald leaf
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

    ctx.save();
    ctx.translate(this.bouncyBall.position.x, this.bouncyBall.position.y);
    ctx.rotate(this.bouncyBall.angle);
    ctx.fillStyle = '#FF6B6B';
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
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.beginPath();
    ctx.ellipse(-9, -11, 7, 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    void FONT_BODY;
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const modes: Array<{ id: DinoMode; label: string }> = [
      { id: 'hatch', label: 'Ấp Trứng & Cho Ăn' },
      { id: 'music', label: 'Nhạc Đá & Bóng' },
      { id: 'quiz', label: 'Đố Vui Động Vật' },
    ];
    modes.forEach((m, idx) => {
      const bx = 250 + idx * 215;
      const active = this.mode === m.id;
      drawRoundedCard(ctx, bx, 20, 198, 52, 20, active ? '#FFD166' : '#FFFDF7', INK, active ? 5 : 3);
      drawCrispText(ctx, m.label, bx + 99, 47, {
        size: 17,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 20 && ev.y <= 72) {
      if (ev.x >= 250 && ev.x <= 448) {
        this.mode = 'hatch';
        soundEngine.playPop();
        narration.speak('Thung lũng Khủng Long nè!', { clipId: 'dino_intro', priority: 'intro' });
        return;
      }
      if (ev.x >= 465 && ev.x <= 663) {
        this.mode = 'music';
        soundEngine.playMarimba(4);
        this.startMelodyRound();
        narration.speak('Gõ đá nhạc chơi nha!', { clipId: 'dino_music_intro', priority: 'intro' });
        return;
      }
      if (ev.x >= 680 && ev.x <= 878) {
        this.mode = 'quiz';
        this.creatures.forEach((c) => (c.hatched = true));
        this.pickNewQuiz();
        return;
      }
    }

    // Melody replay button in Music Mode
    if (this.mode === 'music' && ev.x >= 738 && ev.x <= 820 && ev.y >= 134 && ev.y <= 174) {
      this.playMelodyDemo();
      return;
    }

    // Tree shake
    if (Math.hypot(ev.x - 158, ev.y - 250) <= 95) {
      this.treeShake = 1;
      soundEngine.playWoodClack(0.7, 0.9);
      this.spawnFruits(2);
      narration.speak('Rung cây táo rơi nè!', { clipId: 'dino_tree', priority: 'chatter' });
      return;
    }

    // Volcano star eruption (matched to v1.1.0+ background volcano coords!)
    if (Math.hypot(ev.x - 1060, ev.y - 385) <= 85) {
      this.volcanoBounce = 1;
      soundEngine.playSuccessFanfare();
      this.app.particles.burstStars(1060, 300, 16);
      this.app.particles.burstConfetti(1060, 300, 16);
      narration.speak('Bùm! Phun sao lấp lánh!', { clipId: 'dino_volcano', priority: 'chatter' });
      return;
    }

    for (let i = 0; i < 5; i++) {
      const sx = 320 + i * 165;
      if (Math.abs(ev.x - sx) <= 66 && Math.abs(ev.y - 626) <= 28) {
        soundEngine.playMarimba(i, 0.3);
        this.app.particles.burstStars(sx, 600, 6);
        this.creatures[i].bounce = 1;
        this.melodyFlashIdx = i;
        window.setTimeout(() => {
          if (this.melodyFlashIdx === i) this.melodyFlashIdx = -1;
        }, 200);

        if (this.mode === 'music' && !this.melodyPlaying && this.melodyTarget.length > 0) {
          const expected = this.melodyTarget[this.melodyInput.length];
          if (i === expected) {
            this.melodyInput.push(i);
            if (this.melodyInput.length === this.melodyTarget.length) {
              store.addStars('dino', 1);
              this.app.particles.burstConfetti(640, 260, 24);
              void narration.celebrate('Hay quá! Con gõ đúng giai điệu rồi!');
              window.setTimeout(() => {
                if (this.mode === 'music' && this.app.getCurrentSceneId() === 'dino') {
                  this.startMelodyRound();
                }
              }, 1600);
            }
          } else {
            this.melodyInput = [];
            void narration.encourage('Thử lại nha con!');
            window.setTimeout(() => {
              if (this.mode === 'music' && this.app.getCurrentSceneId() === 'dino') {
                this.playMelodyDemo();
              }
            }, 900);
          }
        }
        return;
      }
    }

    const hitBody = this.sandbox.startDrag(ev.id, ev.x, ev.y);
    if (hitBody) return;

    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      if (Math.hypot(ev.x - c.x, ev.y - c.y) <= 58) {
        if (!c.hatched) {
          c.cracks += 1;
          c.bounce = 0.8;
          soundEngine.playEggCrack();
          this.app.particles.puffDust(c.x, c.y, 6);
          if (c.cracks >= 3) {
            c.hatched = true;
            c.bounce = 1;
            soundEngine.playDinoRoar();
            this.app.particles.burstConfetti(c.x, c.y - 20, 18);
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
            this.app.particles.burstStars(c.x, c.y - 20, 14);
            void narration.celebrate(`Đúng rồi! Đây là ${c.name}!`);
            window.setTimeout(() => {
              if (this.mode === 'quiz' && this.app.getCurrentSceneId() === 'dino') {
                this.pickNewQuiz();
              }
            }, this.level === 3 ? 1600 : 2100);
          } else {
            void narration.encourage('Chưa đúng rồi, chọn lại nha!');
          }
          return;
        }

        soundEngine.playDinoRoar();
        this.app.particles.burstHearts(c.x, c.y - 30, 4);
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
    this.sandbox.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.sandbox.endDrag(ev.id);
  }
}
