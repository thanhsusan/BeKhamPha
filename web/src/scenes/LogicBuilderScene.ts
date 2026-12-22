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
  MemoryCardSpec,
  PUZZLE_BLUEPRINTS,
  PatternItem,
  PatternTask,
  PuzzleBlueprint,
  PuzzleSlot,
  SortItem,
  generateMemoryDeck,
  generatePatternTask,
  generateSortTask,
} from '../data/mathLogicData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawModeTab,
  drawRoundedCard,
  drawTrain,
  drawWoodBlock,
  radialShade,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';
import { drawHeartPath, drawStarPath } from '../engine/particles';

type LogicMode = 'puzzle' | 'tower' | 'pattern' | 'memory';

interface MemoryCardState {
  spec: MemoryCardSpec;
  flipped: boolean;
  matched: boolean;
  flipAnim: number; // 0 = face down, 1 = face up
}

export class LogicBuilderScene implements Scene {
  id = 'logic' as const;
  title = 'Xưởng Tư Duy';
  private app!: GameApp;
  private mode: LogicMode = 'puzzle';
  private sandbox: PhysicsSandbox | null = null;

  private puzzleIdx = 0;
  private snappedSlots = new Set<string>();
  private puzzleBodies: Matter.Body[] = [];
  private puzzleCompletedAnim = 0;

  private towerBodies: Matter.Body[] = [];
  private wreckingBall: Matter.Body | null = null;
  private towerPeakHeight = 0;
  private towerGoalAwarded = false;
  private shakeTimer = 0;

  private subLogic: 'pattern' | 'sort' = 'pattern';
  private patternTask!: PatternTask;
  private trainOffset = 0;
  private trainDriving = false;
  private sortItems: SortItem[] = [];
  private sortBodies: Matter.Body[] = [];

  // Memory Flip Cards mini-game!
  private memoryCards: MemoryCardState[] = [];
  private memoryOpenIndices: number[] = [];
  private memoryLock = false;
  private memoryPairsFound = 0;
  private memoryTotalPairs = 3;

  private level: DifficultyLevel = 1;

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('logic');
    this.switchMode('puzzle', true);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.switchMode(this.mode, false);
  }

  private getTowerGoalCm(): number {
    return this.level === 1 ? 30 : this.level === 2 ? 45 : 60;
  }

  exit(): void {
    this.sandbox?.dispose();
    this.sandbox = null;
  }

  getRepeatInstruction(): string {
    if (this.mode === 'memory') {
      return 'Chạm lật hai thẻ giống nhau để ghép đôi nha!';
    }
    if (this.mode === 'puzzle') {
      return 'Hãy ghép các khối gỗ vào khung hình để tạo thành đồ chơi nhé!';
    }
    if (this.mode === 'tower') {
      return 'Xưởng tháp gỗ! Bấm thêm khối gỗ để xây tháp cao rồi kéo quả cầu phá tháp nhé!';
    }
    return this.subLogic === 'pattern'
      ? 'Đoàn tàu quy luật! Con xem toa tàu cuối cùng cần đặt hình nào nhé!'
      : 'Bé hãy kéo các món vào đúng giỏ Bầu trời, Đường phố hoặc Dưới nước nhé!';
  }

  private getBlueprint(): PuzzleBlueprint {
    return PUZZLE_BLUEPRINTS[this.puzzleIdx % PUZZLE_BLUEPRINTS.length];
  }

  private switchMode(next: LogicMode, isInitial = false): void {
    this.mode = next;
    this.sandbox?.dispose();
    this.sandbox = null;
    this.puzzleBodies = [];
    this.towerBodies = [];
    this.wreckingBall = null;
    this.sortBodies = [];

    if (next === 'puzzle') this.setupPuzzle(this.puzzleIdx, isInitial);
    else if (next === 'tower') this.setupTower(isInitial);
    else if (next === 'memory') this.setupMemoryDeck();
    else this.setupPatternOrSort('pattern', isInitial);
  }

  private setupMemoryDeck(): void {
    const deck = generateMemoryDeck(this.level);
    this.memoryCards = deck.map((spec) => ({
      spec,
      flipped: false,
      matched: false,
      flipAnim: 0,
    }));
    this.memoryOpenIndices = [];
    this.memoryLock = false;
    this.memoryPairsFound = 0;
    this.memoryTotalPairs = deck.length / 2;
  }

  private setupPuzzle(idx: number, speakIntro = false): void {
    this.puzzleIdx = (idx + PUZZLE_BLUEPRINTS.length) % PUZZLE_BLUEPRINTS.length;
    const bp = this.getBlueprint();
    this.snappedSlots.clear();
    this.puzzleCompletedAnim = 0;

    this.sandbox?.dispose();
    this.sandbox = new PhysicsSandbox({
      gravityY: 1.7,
      particles: this.app.particles,
      bounds: { left: 30, top: 88, right: LOGICAL_W - 30, bottom: 622 },
    });
    const floor = Matter.Bodies.rectangle(LOGICAL_W / 2, 650, LOGICAL_W + 400, 56, {
      isStatic: true,
      restitution: 0.02,
      friction: 0.92,
      frictionStatic: 1.0,
    });
    this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });

    // Non-overlapping sequential placement using each piece's actual width & height!
    const widths = bp.slots.map((s) => Math.max(s.w, 48));
    const sumW = widths.reduce((acc, v) => acc + v, 0);
    let gap = 34;
    const maxSpan = 1020;
    if (bp.slots.length > 1 && sumW + gap * (bp.slots.length - 1) > maxSpan) {
      gap = Math.max(16, (maxSpan - sumW) / (bp.slots.length - 1));
    }
    const totalW = sumW + gap * Math.max(0, bp.slots.length - 1);
    let cursor = LOGICAL_W / 2 - totalW / 2;

    this.puzzleBodies = [];
    bp.slots.forEach((slot, i) => {
      const pieceW = widths[i];
      const pieceH = slot.shape === 'circle' ? slot.w : slot.h;
      const sx = cursor + pieceW * 0.5;
      cursor += pieceW + gap;
      const sy = 618 - pieceH * 0.5;
      const body =
        slot.shape === 'circle'
          ? Matter.Bodies.circle(sx, sy, slot.w * 0.5, {
              restitution: 0.03,
              friction: 0.9,
              frictionStatic: 0.95,
              frictionAir: 0.04,
            })
          : Matter.Bodies.rectangle(sx, sy, slot.w, slot.h, {
              restitution: 0.03,
              friction: 0.9,
              frictionStatic: 0.95,
              frictionAir: 0.04,
            });
      if (this.level === 3) {
        Matter.Body.setAngle(body, (Math.random() - 0.5) * 0.35);
      }
      this.sandbox!.addBody(body, {
        kind: 'puzzlePiece',
        material: 'wood',
        draggable: true,
        color: slot.color,
        data: { slot },
      });
      this.puzzleBodies.push(body);
    });

    if (speakIntro) {
      narration.speak('Ghép hình gỗ vô khung nha!', { clipId: 'logic_puzzle_intro', priority: 'intro' });
    }
  }

  private setupTower(speakIntro = false): void {
    this.towerPeakHeight = 0;
    this.towerGoalAwarded = false;
    this.shakeTimer = 0;
    this.sandbox?.dispose();
    this.sandbox = new PhysicsSandbox({
      gravityY: 1.85,
      particles: this.app.particles,
      bounds: { left: 30, top: 88, right: LOGICAL_W - 30, bottom: 622 },
    });
    const floor = Matter.Bodies.rectangle(LOGICAL_W / 2, 650, LOGICAL_W + 400, 56, {
      isStatic: true,
      restitution: 0.02,
      friction: 0.95,
      frictionStatic: 1.0,
    });
    this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });

    const ball = Matter.Bodies.circle(180, 380, 32, {
      density: 0.012,
      restitution: 0.32,
      frictionAir: 0.008,
    });
    const chain = Matter.Constraint.create({
      pointA: { x: 225, y: 128 },
      bodyB: ball,
      stiffness: 0.9,
      length: 256,
    });
    this.sandbox.addBody(ball, { kind: 'wreckingBall', material: 'metal', draggable: true });
    Matter.Composite.add(this.sandbox.world, chain);
    this.wreckingBall = ball;

    // Rock-solid starter tower centered at x = 720, resting flush on y = 622!
    this.towerBodies = [];
    this.spawnTowerBlock('plank', 720, 609);
    this.spawnTowerBlock('box', 666, 566);
    this.spawnTowerBlock('box', 774, 566);
    this.spawnTowerBlock('plank', 720, 523);
    this.spawnTowerBlock('triangle', 720, 482);

    if (speakIntro) {
      narration.speak('Xây tháp gỗ cao rồi phá nha!', { clipId: 'logic_tower_intro', priority: 'intro' });
    }
  }

  private spawnTowerBlock(
    shape: 'box' | 'plank' | 'triangle',
    x = 430 + (Math.random() - 0.5) * 50,
    y = 550
  ): void {
    const colors = ['#FFB703', '#F26B5B', '#4ECDC4', '#5AA9E6', '#6BCB77', '#9B7EDE'];
    const color = colors[this.towerBodies.length % colors.length];
    const common: Matter.IBodyDefinition = {
      restitution: 0.03,
      friction: 0.92,
      frictionStatic: 1.0,
      frictionAir: 0.025,
      density: 0.0035,
    };
    let body: Matter.Body;
    if (shape === 'plank') {
      body = Matter.Bodies.rectangle(x, y, 165, 26, common);
    } else if (shape === 'triangle') {
      // Flat horizontal base triangle via trapezoid(slope=0.96) so it balances solidly!
      body = Matter.Bodies.trapezoid(x, y, 68, 56, 0.96, common);
    } else {
      body = Matter.Bodies.rectangle(x, y, 60, 60, common);
    }
    this.sandbox?.addBody(body, {
      kind: 'tower',
      material: 'wood',
      draggable: true,
      color,
      data: { shape },
    });
    this.towerBodies.push(body);
  }

  private setupPatternOrSort(kind: 'pattern' | 'sort', speakIntro = false): void {
    this.subLogic = kind;
    this.sandbox?.dispose();
    this.sandbox = null;
    this.sortBodies = [];
    this.trainOffset = 0;
    this.trainDriving = false;

    if (kind === 'pattern') {
      this.patternTask = generatePatternTask(store.getState().ageGroup, this.level);
      if (speakIntro) {
        narration.speak('Toa cuối đặt hình nào nè?', {
          clipId: 'logic_pattern_intro',
          priority: 'intro',
        });
      }
    } else {
      this.sortItems = generateSortTask(this.level);
      this.sandbox = new PhysicsSandbox({
        gravityY: 1.7,
        particles: this.app.particles,
        bounds: { left: 30, top: 96, right: LOGICAL_W - 30, bottom: 622 },
      });
      const floor = Matter.Bodies.rectangle(LOGICAL_W / 2, 650, LOGICAL_W + 400, 56, {
        isStatic: true,
        restitution: 0.02,
        friction: 0.92,
        frictionStatic: 1.0,
      });
      this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });

      const span = this.sortItems.length >= 6 ? 156 : 185;
      const startSX = LOGICAL_W / 2 - ((this.sortItems.length - 1) * span) / 2;
      this.sortItems.forEach((it, i) => {
        const body = Matter.Bodies.circle(startSX + i * span, 574, 44, {
          restitution: 0.05,
          friction: 0.85,
          frictionStatic: 0.95,
          frictionAir: 0.04,
        });
        this.sandbox!.addBody(body, {
          kind: 'sortItem',
          material: 'wood',
          draggable: true,
          label: it.name,
          data: { item: it },
        });
        this.sortBodies.push(body);
      });

      if (speakIntro) {
        narration.speak('Phân loại vô đúng giỏ nha!', {
          clipId: 'logic_sort_intro',
          priority: 'intro',
        });
      }
    }
  }

  update(dt: number): void {
    this.sandbox?.step(dt);

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt * 2.8);

    if (this.mode === 'memory') {
      for (const c of this.memoryCards) {
        const target = c.flipped || c.matched ? 1 : 0;
        if (Math.abs(c.flipAnim - target) < 0.02) c.flipAnim = target;
        else c.flipAnim += (target - c.flipAnim) * Math.min(1, dt * 11);
      }
      return;
    }

    if (this.puzzleCompletedAnim > 0) {
      this.puzzleCompletedAnim += dt;
    }

    if (this.mode === 'tower') {
      let minY = 622;
      for (const b of this.towerBodies) {
        if (b.speed < 1.2 && b.position.y < minY) minY = b.position.y;
      }
      if (this.wreckingBall && this.wreckingBall.speed > 7.5) {
        for (const b of this.towerBodies) {
          if (Math.hypot(b.position.x - this.wreckingBall.position.x, b.position.y - this.wreckingBall.position.y) < 72) {
            this.shakeTimer = Math.max(this.shakeTimer, 0.55);
            break;
          }
        }
      }
      const hCm = Math.max(0, Math.round((622 - minY) / 6));
      if (hCm > this.towerPeakHeight) this.towerPeakHeight = hCm;
      if (!this.towerGoalAwarded && this.towerPeakHeight >= this.getTowerGoalCm()) {
        this.towerGoalAwarded = true;
        store.addStars('logic', 1);
        this.app.particles.burstConfetti(680, 260, 22);
        void narration.celebrate(`Tháp cao đạt ${this.getTowerGoalCm()} cm rồi! Giỏi quá!`);
      }
    }

    if (this.trainDriving) {
      this.trainOffset += 460 * dt;
    }

    if (this.mode === 'puzzle' && this.sandbox) {
      const bp = this.getBlueprint();
      const snapTol = this.level === 1 ? 66 : this.level === 2 ? 56 : 48;
      for (let i = this.puzzleBodies.length - 1; i >= 0; i--) {
        const body = this.puzzleBodies[i];
        const slot = getBodyMeta(body)?.data?.slot as PuzzleSlot | undefined;
        if (!slot || this.snappedSlots.has(slot.id)) continue;
        if (Math.hypot(body.position.x - slot.x, body.position.y - slot.y) < snapTol) {
          this.snappedSlots.add(slot.id);
          this.sandbox.removeBody(body);
          this.puzzleBodies.splice(i, 1);
          soundEngine.playSnap();
          this.app.particles.burstStars(slot.x, slot.y, 8);
          if (this.snappedSlots.size === bp.slots.length) {
            this.puzzleCompletedAnim = 0.01;
            soundEngine.playPartyHorn();
            if (bp.id === 'robot') soundEngine.playGiggle();
            store.addStars('logic', 1);
            this.app.particles.burstConfetti(640, 260, 26);
            void narration.celebrate(`Hoan hô {name}! Con đã lắp xong ${bp.title}!`);
            window.setTimeout(() => {
              if (this.mode === 'puzzle' && this.app.getCurrentSceneId() === 'logic') {
                this.setupPuzzle(this.puzzleIdx + 1);
              }
            }, 2600);
          }
        }
      }
    }

    if (this.mode === 'pattern' && this.subLogic === 'sort' && this.sandbox) {
      const baskets: Array<{ cat: SortItem['category']; x: number; y: number }> = [
        { cat: 'sky', x: 270, y: 270 },
        { cat: 'road', x: 640, y: 270 },
        { cat: 'water', x: 1010, y: 270 },
      ];
      for (let i = this.sortBodies.length - 1; i >= 0; i--) {
        const b = this.sortBodies[i];
        const item = getBodyMeta(b)?.data?.item as SortItem | undefined;
        if (!item) continue;
        for (const bk of baskets) {
          if (Math.abs(b.position.x - bk.x) < 120 && Math.abs(b.position.y - bk.y) < 92) {
            if (bk.cat === item.category) {
              this.sandbox.removeBody(b);
              this.sortBodies.splice(i, 1);
              soundEngine.playSnap();
              this.app.particles.burstStars(bk.x, bk.y, 8);
              if (this.sortBodies.length === 0) {
                store.addStars('logic', 1);
                this.app.particles.burstConfetti(640, 240, 24);
                void narration.celebrate('Tuyệt vời! {name} phân loại đúng hết rồi!');
                window.setTimeout(() => {
                  if (this.mode === 'pattern' && this.app.getCurrentSceneId() === 'logic') {
                    this.setupPatternOrSort('pattern');
                  }
                }, 2500);
              }
            } else {
              soundEngine.playBoing();
              this.app.particles.emitFloatingText(b.position.x, b.position.y - 42, 'Thử giỏ khác!', '#F26B5B');
              Matter.Body.setVelocity(b, { x: (b.position.x < 640 ? 1 : -1) * 2.2, y: -3.2 });
              Matter.Body.setPosition(b, { x: b.position.x, y: 472 });
              narration.speak('Ồ, món này không ở giỏ đó đâu, con thử giỏ khác nhé!', {
                clipId: 'logic_sort_wrong',
              });
            }
            break;
          }
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate(
        Math.sin(time * 58) * 6 * this.shakeTimer,
        Math.cos(time * 48) * 4 * this.shakeTimer
      );
    }

    fillFullBackdrop(ctx, '#D8EAFF', '#FAF3E3', '#ECF5FF');
    this.renderModeBar(ctx);

    if (this.mode === 'puzzle') this.renderPuzzleMode(ctx, time);
    else if (this.mode === 'tower') this.renderTowerMode(ctx);
    else if (this.mode === 'memory') this.renderMemoryMode(ctx, time);
    else this.renderPatternSortMode(ctx, time);

    ctx.restore();
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{ id: LogicMode; label: string; icon: 'tangram' | 'tower' | 'pattern_train' | 'memory_cards' }> = [
      { id: 'puzzle', label: 'Ghép Hình', icon: 'tangram' },
      { id: 'tower', label: 'Tháp Gỗ', icon: 'tower' },
      { id: 'pattern', label: 'Quy Luật', icon: 'pattern_train' },
      { id: 'memory', label: 'Lật Thẻ', icon: 'memory_cards' },
    ];
    tabs.forEach((t, i) => {
      const x = 104 + i * 218;
      drawModeTab(ctx, x, 14, 206, 60, {
        icon: t.icon,
        label: t.label,
        active: this.mode === t.id,
      });
    });
  }

  private drawShape(
    ctx: CanvasRenderingContext2D,
    shape: PuzzleSlot['shape'],
    w: number,
    h: number,
    color: string,
    ghost = false
  ): void {
    ctx.save();
    ctx.fillStyle = ghost
      ? 'rgba(59, 49, 43, 0.1)'
      : verticalGrad(ctx, -h * 0.5, h * 0.5, color, 24, -22);
    ctx.strokeStyle = ghost ? '#A69686' : INK;
    ctx.lineWidth = ghost ? 2.6 : 3;
    if (ghost) ctx.setLineDash([7, 7]);

    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!ghost) {
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.ellipse(-w * 0.16, -h * 0.18, w * 0.18, h * 0.1, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(-w * 0.5, h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 10);
      ctx.fill();
      ctx.stroke();
      if (!ghost) {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        roundRectPath(ctx, -w * 0.5 + 4, -h * 0.5 + 3, w - 8, Math.min(10, h * 0.22), 5);
        ctx.fill();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private renderPuzzleMode(ctx: CanvasRenderingContext2D, time: number): void {
    const bp = this.getBlueprint();
    drawRoundedCard(ctx, 290, 112, 700, 342, 30, '#FFFDF9', INK, 6);
    ctx.save();
    ctx.fillStyle = 'rgba(181, 125, 64, 0.16)';
    for (let px = 330; px <= 950; px += 40) {
      for (let py = 168; py <= 430; py += 36) {
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    drawCrispText(ctx, bp.title, LOGICAL_W / 2, 144, {
      size: 25,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    const animDy =
      this.puzzleCompletedAnim > 0 ? Math.sin(this.puzzleCompletedAnim * 10) * 10 : 0;

    for (const slot of bp.slots) {
      const snapped = this.snappedSlots.has(slot.id);
      ctx.save();
      ctx.translate(slot.x, slot.y + (snapped ? animDy : 0));
      ctx.rotate(slot.angle);
      this.drawShape(ctx, slot.shape, slot.w, slot.h, slot.color, !snapped);
      ctx.restore();
    }

    // Lively completion animations for ALL 8 blueprints!
    if (this.puzzleCompletedAnim > 0) {
      this.renderPuzzleCelebration(ctx, bp.id, animDy, time);
    }

    // Magnetic snap beam when block approaches its matching slot
    for (const b of this.puzzleBodies) {
      const slot = getBodyMeta(b)?.data?.slot as PuzzleSlot | undefined;
      if (!slot || this.snappedSlots.has(slot.id)) continue;
      if (Math.hypot(b.position.x - slot.x, b.position.y - slot.y) < 150) {
        ctx.save();
        ctx.strokeStyle = 'rgba(78,205,196,0.65)';
        ctx.lineWidth = 4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(b.position.x, b.position.y);
        ctx.lineTo(slot.x, slot.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    fillFullGround(ctx, 622, '#E8C594', INK);

    for (const b of this.puzzleBodies) {
      const slot = getBodyMeta(b)?.data?.slot as PuzzleSlot | undefined;
      if (!slot) continue;
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      this.drawShape(ctx, slot.shape, slot.w, slot.h, slot.color, false);
      ctx.restore();
    }

    drawRoundedCard(ctx, LOGICAL_W - 210, 640, 165, 50, 18, '#7BDFF2', INK, 4);
    drawCrispText(ctx, 'Mẫu khác >', LOGICAL_W - 127, 666, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
    });
  }

  private renderPuzzleCelebration(
    ctx: CanvasRenderingContext2D,
    bpId: string,
    animDy: number,
    time: number
  ): void {
    ctx.save();
    if (bpId === 'rocket') {
      // Rainbow pulsing rocket flame!
      const layers = [
        { color: '#FF595E', w: 34, len: 56 },
        { color: '#FF9F1C', w: 26, len: 44 },
        { color: '#FFD166', w: 18, len: 32 },
        { color: '#7BDFF2', w: 10, len: 20 },
      ];
      for (const fl of layers) {
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.moveTo(640 - fl.w, 378 + animDy);
        ctx.lineTo(640, 378 + fl.len + Math.sin(time * 28 + fl.w) * 10 + animDy);
        ctx.lineTo(640 + fl.w, 378 + animDy);
        ctx.closePath();
        ctx.fill();
      }
    } else if (bpId === 'house') {
      // Heart chimney smoke + smiling sun rays!
      for (let i = 0; i < 3; i++) {
        const rise = ((time * 38 + i * 26) % 68);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - rise / 68);
        ctx.translate(700 + Math.sin(time * 4 + i) * 8, 198 - rise + animDy);
        ctx.fillStyle = '#FF9EBB';
        drawHeartPath(ctx, 11 + i * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = '#FFB703';
      ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + time * 1.4;
        ctx.beginPath();
        ctx.moveTo(790 + Math.cos(a) * 32, 200 + animDy + Math.sin(a) * 32);
        ctx.lineTo(790 + Math.cos(a) * 44, 200 + animDy + Math.sin(a) * 44);
        ctx.stroke();
      }
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(782, 195 + animDy, 3, 0, Math.PI * 2);
      ctx.arc(798, 195 + animDy, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(790, 201 + animDy, 9, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else if (bpId === 'truck') {
      // Beaming headlights + cheerful horn text!
      ctx.fillStyle = 'rgba(255, 224, 102, 0.48)';
      ctx.beginPath();
      ctx.moveTo(745, 326 + animDy);
      ctx.lineTo(848, 294 + animDy);
      ctx.lineTo(848, 358 + animDy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(746, 326 + animDy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, 'BÍP! BÍP!', 810, 272 + Math.sin(time * 12) * 5 + animDy, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#E63946',
      });
    } else if (bpId === 'robot') {
      // Wiggling antenna + lightning spark + blinking happy face!
      const sway = Math.sin(time * 14) * 8;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(640, 179 + animDy);
      ctx.lineTo(640 + sway, 152 + animDy);
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(640 + sway, 148 + animDy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const blink = Math.sin(time * 9) > 0.88;
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      for (const ex of [622, 658]) {
        if (blink) {
          ctx.beginPath();
          ctx.moveTo(ex - 7, 208 + animDy);
          ctx.lineTo(ex + 7, 208 + animDy);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(ex, 208 + animDy, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#E63946';
          ctx.beginPath();
          ctx.arc(ex, 208 + animDy, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFDF7';
        }
      }
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(640, 224 + animDy, 11, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else if (bpId === 'boat') {
      // Undulating ocean waves beneath hull!
      ctx.strokeStyle = '#4ECDC4';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let wx = 520; wx <= 770; wx += 14) {
        const wy = 392 + animDy + Math.sin(wx * 0.08 + time * 8) * 6;
        if (wx === 520) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.strokeStyle = '#5AA9E6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let wx = 532; wx <= 758; wx += 14) {
        const wy = 406 + animDy + Math.cos(wx * 0.09 + time * 7) * 5;
        if (wx === 532) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    } else if (bpId === 'dino') {
      // Cute eye, smile, and wagging hearts!
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(723, 202 + animDy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(725, 202 + animDy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(720, 214 + animDy, 9, 0.1 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.translate(496 + i * 24, 316 - ((time * 32 + i * 18) % 44) + animDy);
        ctx.fillStyle = '#FF758F';
        drawHeartPath(ctx, 10);
        ctx.fill();
        ctx.restore();
      }
    } else if (bpId === 'castle') {
      // Waving royal flags on both roofs + castle gate + fireworks!
      for (const fx of [536, 744]) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fx, 184 + animDy);
        ctx.lineTo(fx, 152 + animDy);
        ctx.stroke();
        ctx.fillStyle = fx < 640 ? '#FFD166' : '#4ECDC4';
        ctx.beginPath();
        ctx.moveTo(fx, 154 + animDy);
        ctx.lineTo(fx + 28, 161 + Math.sin(time * 10 + fx) * 4 + animDy);
        ctx.lineTo(fx, 170 + animDy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Arched wooden castle gate
      ctx.fillStyle = '#8D5B32';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(640, 384 + animDy, 24, Math.PI, 0);
      ctx.lineTo(664, 404 + animDy);
      ctx.lineTo(616, 404 + animDy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Twinkling firework stars
      for (let i = 0; i < 3; i++) {
        const px = 460 + i * 180;
        const py = 170 + (i % 2) * 28;
        ctx.save();
        ctx.translate(px, py + Math.sin(time * 6 + i) * 5);
        ctx.scale(0.65 + Math.sin(time * 9 + i) * 0.25, 0.65 + Math.sin(time * 9 + i) * 0.25);
        ctx.fillStyle = ['#FFD166', '#FF9EBB', '#7BDFF2'][i];
        drawStarPath(ctx, 18);
        ctx.fill();
        ctx.restore();
      }
    } else if (bpId === 'butterfly') {
      // Cute antennae + bobbles + flapping sparkle pulse!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(632, 248 + animDy);
      ctx.quadraticCurveTo(612, 212 + animDy, 600, 218 + animDy);
      ctx.moveTo(648, 248 + animDy);
      ctx.quadraticCurveTo(668, 212 + animDy, 680, 218 + animDy);
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(600, 218 + animDy, 6, 0, Math.PI * 2);
      ctx.arc(680, 218 + animDy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Wing shimmer dots
      const pulse = 0.7 + Math.sin(time * 12) * 0.3;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.7 * pulse})`;
      ctx.beginPath();
      ctx.arc(574, 266 + animDy, 16, 0, Math.PI * 2);
      ctx.arc(706, 266 + animDy, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderTowerMode(ctx: CanvasRenderingContext2D): void {
    // Subtle construction steel beam frame in background
    ctx.save();
    ctx.fillStyle = 'rgba(90,169,230,0.16)';
    ctx.fillRect(212, 118, 26, 510);
    ctx.fillRect(92, 118, 175, 22);
    ctx.restore();

    fillFullGround(ctx, 622, '#E8C594', INK);

    const goalCm = this.getTowerGoalCm();
    drawRoundedCard(ctx, 1106, 170, 126, 415, 20, 'rgba(255,253,248,0.92)', INK, 4);
    drawCrispText(ctx, `Kỷ lục`, 1169, 198, { size: 16, font: FONT_DISPLAY, color: '#6D5D52' });
    drawCrispText(ctx, `${this.towerPeakHeight} cm`, 1169, 228, {
      size: 24,
      font: FONT_DISPLAY,
      color: this.towerGoalAwarded ? '#2A9D8F' : '#E07A22',
    });
    drawCrispText(ctx, `Mục tiêu: ${goalCm} cm`, 1169, 258, {
      size: 13,
      font: FONT_BODY,
      color: this.towerGoalAwarded ? '#2A9D8F' : '#6D5D52',
    });

    // Live vertical height bar inside ruler card
    const fillRatio = Math.min(1, this.towerPeakHeight / Math.max(1, goalCm));
    const barH = 270;
    ctx.fillStyle = '#EAE0CC';
    roundRectPath(ctx, 1196, 286, 16, barH, 8);
    ctx.fill();
    ctx.fillStyle = verticalGrad(ctx, 286 + barH * (1 - fillRatio), 286 + barH, this.towerGoalAwarded ? '#6BCB77' : '#FFB703', 18, -18);
    roundRectPath(ctx, 1196, 286 + barH * (1 - fillRatio), 16, Math.max(10, barH * fillRatio), 8);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = '#B5A89B';
    ctx.lineWidth = 2;
    for (let cm = 10; cm <= 50; cm += 10) {
      const ty = 622 - cm * 6;
      if (ty > 282 && ty < 572) {
        ctx.beginPath();
        ctx.moveTo(1110, ty);
        ctx.lineTo(1126, ty);
        ctx.stroke();
        drawCrispText(ctx, String(cm), 1140, ty, { size: 11, font: FONT_BODY, color: '#8A7B6D', align: 'left' });
      }
    }
    ctx.restore();

    const goalY = Math.max(280, Math.min(565, 622 - goalCm * 6));
    ctx.save();
    ctx.strokeStyle = this.towerGoalAwarded ? '#2A9D8F' : '#F26B5B';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(420, goalY);
    ctx.lineTo(1106, goalY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawRoundedCard(
      ctx,
      366,
      goalY - 15,
      98,
      30,
      12,
      this.towerGoalAwarded ? '#6BCB77' : '#FFFDF7',
      this.towerGoalAwarded ? '#2A9D8F' : '#F26B5B',
      0
    );
    drawCrispText(ctx, this.towerGoalAwarded ? 'ĐẠT! ★' : `${goalCm} cm`, 415, goalY, {
      size: 13,
      weight: 800,
      font: FONT_DISPLAY,
      color: this.towerGoalAwarded ? '#1B4332' : '#E63946',
    });

    if (this.wreckingBall) {
      ctx.save();
      ctx.strokeStyle = '#524842';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(225, 128);
      ctx.lineTo(this.wreckingBall.position.x, this.wreckingBall.position.y);
      ctx.stroke();
      ctx.fillStyle = '#3B312B';
      ctx.beginPath();
      ctx.arc(225, 128, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(this.wreckingBall.position.x, this.wreckingBall.position.y);
      ctx.fillStyle = radialShade(ctx, -10, -10, 34, '#F26B5B', 26, -26);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.arc(-10, -10, 9, 0, Math.PI * 2);
      ctx.fill();
      // Expressive silly face on the wrecking ball!
      const fast = this.wreckingBall.speed > 5;
      ctx.strokeStyle = INK;
      ctx.fillStyle = INK;
      ctx.lineWidth = 2.6;
      if (fast) {
        // Excited >o< face when swinging fast!
        ctx.beginPath();
        ctx.moveTo(-16, -9);
        ctx.lineTo(-7, -3);
        ctx.lineTo(-16, 3);
        ctx.moveTo(16, -9);
        ctx.lineTo(7, -3);
        ctx.lineTo(16, 3);
        ctx.stroke();
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.ellipse(0, 12, 9, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Cheeky grin at rest
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(-10, -4, 6, 0, Math.PI * 2);
        ctx.arc(10, -4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(-9, -3, 2.8, 0, Math.PI * 2);
        ctx.arc(11, -3, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 6, 10, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = 0; i < this.towerBodies.length; i++) {
      const b = this.towerBodies[i];
      const meta = getBodyMeta(b);
      const shape = meta?.data?.shape as string;
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      if (shape === 'plank') {
        drawWoodBlock(ctx, 165, 26, meta?.color ?? '#D9A76A', undefined, 8);
        // Cute wooden rivet/brick dashes
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        for (const rx of [-58, 0, 58]) {
          ctx.beginPath();
          ctx.arc(rx, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === 'triangle') {
        this.drawShape(ctx, 'triangle', 68, 56, meta?.color ?? '#FFB703', false);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(0, 10, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawWoodBlock(ctx, 60, 60, meta?.color ?? '#4ECDC4', undefined, 10);
        // Cute window or star motif on each cube block
        if (i % 2 === 0) {
          ctx.fillStyle = 'rgba(255,253,247,0.75)';
          roundRectPath(ctx, -12, -12, 24, 24, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(59,49,43,0.4)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -12);
          ctx.lineTo(0, 12);
          ctx.moveTo(-12, 0);
          ctx.lineTo(12, 0);
          ctx.stroke();
        } else {
          ctx.save();
          ctx.fillStyle = 'rgba(255,253,247,0.72)';
          drawStarPath(ctx, 12);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    const buttons = [
      { icon: 'block_box' as const, label: 'Khối vuông', bg: '#4ECDC4', dark: false },
      { icon: 'block_plank' as const, label: 'Thanh dài', bg: '#FFD166', dark: false },
      { icon: 'block_tri' as const, label: 'Tam giác', bg: '#6BCB77', dark: false },
      { icon: 'quake' as const, label: 'Rung đất!', bg: '#9B7EDE', dark: true },
    ];
    buttons.forEach((btn, i) => {
      const bx = 200 + i * 204;
      drawModeTab(ctx, bx, 638, 192, 56, {
        icon: btn.icon,
        label: btn.label,
        active: true,
        activeBg: btn.bg,
        iconBg: btn.dark ? '#5D4691' : '#FFFDF9',
        textColor: btn.dark ? '#FFF9EE' : INK,
        fontSize: 15.5,
      });
    });
  }

  private getMemoryGridLayout(): { cols: number; rows: number; cw: number; ch: number; gapX: number; gapY: number; startX: number; startY: number } {
    const count = this.memoryCards.length;
    const cols = count <= 6 ? 3 : 4;
    const rows = Math.ceil(count / cols);
    const cw = rows >= 3 ? 168 : 186;
    const ch = rows >= 3 ? 132 : 168;
    const gapX = 24;
    const gapY = rows >= 3 ? 18 : 26;
    const totalW = cols * cw + (cols - 1) * gapX;
    const totalH = rows * ch + (rows - 1) * gapY;
    return {
      cols,
      rows,
      cw,
      ch,
      gapX,
      gapY,
      startX: (LOGICAL_W - totalW) / 2,
      startY: rows >= 3 ? 174 : 206,
    };
  }

  private renderMemoryMode(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullGround(ctx, 626, '#E8C594', INK);

    // Progress pill safely below subtitle
    drawRoundedCard(ctx, 430, 122, 420, 42, 18, 'rgba(255,253,247,0.95)', INK, 3);
    drawCrispText(
      ctx,
      this.memoryPairsFound >= this.memoryTotalPairs
        ? 'Xuất sắc! Con ghép đủ đôi rồi! ★'
        : `Tìm cặp giống nhau: ${this.memoryPairsFound}/${this.memoryTotalPairs} đôi`,
      640,
      144,
      { size: 17, weight: 800, font: FONT_DISPLAY, color: this.memoryPairsFound >= this.memoryTotalPairs ? '#2A9D8F' : INK }
    );

    const layout = this.getMemoryGridLayout();
    this.memoryCards.forEach((card, i) => {
      const col = i % layout.cols;
      const row = Math.floor(i / layout.cols);
      const cx = layout.startX + col * (layout.cw + layout.gapX) + layout.cw / 2;
      const cy = layout.startY + row * (layout.ch + layout.gapY) + layout.ch / 2;
      const scaleX = Math.max(0.06, Math.abs(Math.cos(card.flipAnim * Math.PI)));
      const showFront = card.flipAnim >= 0.5;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scaleX, 1);

      if (showFront) {
        drawRoundedCard(
          ctx,
          -layout.cw / 2,
          -layout.ch / 2,
          layout.cw,
          layout.ch,
          24,
          card.spec.color,
          card.matched ? '#2A9D8F' : INK,
          card.matched ? 3 : 5
        );
        drawLetterArt(ctx, card.spec.artKey, 0, -14, layout.ch * 0.56, time);
        drawCrispText(ctx, card.spec.label, 0, layout.ch * 0.32, {
          size: 16,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      } else {
        drawRoundedCard(ctx, -layout.cw / 2, -layout.ch / 2, layout.cw, layout.ch, 24, '#FFB703', INK, 6);
        ctx.save();
        ctx.translate(0, 0);
        drawStarPath(ctx, 28);
        ctx.fillStyle = '#FFF9EE';
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    });

    drawRoundedCard(ctx, LOGICAL_W - 210, 640, 165, 50, 18, '#6BCB77', INK, 4);
    drawCrispText(ctx, 'Ván mới', LOGICAL_W - 127, 666, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#16301B',
    });
  }

  private renderPatternSortMode(ctx: CanvasRenderingContext2D, time: number): void {
    drawModeTab(ctx, 408, 108, 222, 50, {
      icon: 'pattern_train',
      label: 'Tàu Quy Luật',
      active: this.subLogic === 'pattern',
      activeBg: '#7BDFF2',
      fontSize: 15,
    });
    drawModeTab(ctx, 650, 108, 222, 50, {
      icon: 'sort_basket',
      label: 'Giỏ Phân Loại',
      active: this.subLogic === 'sort',
      activeBg: '#7BDFF2',
      fontSize: 15,
    });

    if (this.subLogic === 'pattern') {
      drawRoundedCard(ctx, 110, 184, 1060, 240, 28, '#FFFDF9', INK, 6);
      ctx.fillStyle = '#8D5B32';
      for (let rx = 148; rx <= 1120; rx += 32) {
        ctx.fillRect(rx, 388, 12, 8);
      }
      ctx.fillStyle = '#B57D40';
      ctx.fillRect(140, 382, 1000, 10);

      const totalCars = this.patternTask.sequence.length + 1;
      const startX = 335;

      ctx.save();
      drawTrain(ctx, 200 + this.trainOffset, 355, 0.92, time);
      ctx.restore();

      for (let i = 0; i < totalCars; i++) {
        const cx = startX + i * 136 + this.trainOffset;
        // Coupler bar linking adjacent cars
        ctx.fillStyle = '#524842';
        ctx.fillRect(cx - 78, 336, 30, 8);
        drawRoundedCard(ctx, cx - 50, 252, 100, 104, 20, '#FFF1D0', INK, 4);
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(cx - 26, 366, 11, 0, Math.PI * 2);
        ctx.arc(cx + 26, 366, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(cx - 26, 366, 4.5, 0, Math.PI * 2);
        ctx.arc(cx + 26, 366, 4.5, 0, Math.PI * 2);
        ctx.fill();

        if (i < this.patternTask.sequence.length) {
          this.drawPatternItem(ctx, this.patternTask.sequence[i], cx, 304);
        } else if (this.trainDriving) {
          this.drawPatternItem(ctx, this.patternTask.answer, cx, 304);
        } else {
          drawCrispText(ctx, '?', cx, 306, {
            size: 48,
            weight: 800,
            font: FONT_DISPLAY,
            color: '#F26B5B',
          });
        }
      }

      const patOpts = this.patternTask.options;
      const patSpan = patOpts.length >= 4 ? 170 : 200;
      const patStartX = LOGICAL_W / 2 - ((patOpts.length - 1) * patSpan + 140) / 2;
      patOpts.forEach((opt, i) => {
        const bx = patStartX + i * patSpan;
        drawRoundedCard(ctx, bx, 476, 140, 125, 26, '#FFFDF7', INK, 6);
        this.drawPatternItem(ctx, opt, bx + 70, 538);
      });
    } else {
      const baskets: Array<{ cat: SortItem['category']; title: string; x: number; bg: string }> = [
        { cat: 'sky', title: 'Bầu Trời', x: 150, bg: '#CFEFFF' },
        { cat: 'road', title: 'Đường Phố', x: 520, bg: '#FFE5B4' },
        { cat: 'water', title: 'Dưới Nước', x: 890, bg: '#B8F2E6' },
      ];
      for (const bk of baskets) {
        drawRoundedCard(ctx, bk.x, 185, 240, 180, 26, bk.bg, INK, 5);
        // Scenic habitat line inside each basket
        ctx.save();
        if (bk.cat === 'road') {
          ctx.fillStyle = '#7A6F67';
          ctx.fillRect(bk.x + 8, 326, 224, 30);
          ctx.fillStyle = '#FFD166';
          for (let rx = bk.x + 22; rx < bk.x + 215; rx += 42) {
            ctx.fillRect(rx, 339, 20, 4);
          }
        } else if (bk.cat === 'water') {
          ctx.fillStyle = '#4ECDC4';
          ctx.fillRect(bk.x + 8, 326, 224, 30);
        }
        ctx.globalAlpha = 0.28;
        drawLetterArt(
          ctx,
          bk.cat === 'sky' ? 'cloud' : bk.cat === 'road' ? 'car' : 'fish',
          bk.x + 120,
          292,
          90,
          time
        );
        ctx.restore();
        drawCrispText(ctx, bk.title, bk.x + 120, 222, {
          size: 23,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      }

      fillFullGround(ctx, 622, '#E8C594', INK);

      for (const b of this.sortBodies) {
        const item = getBodyMeta(b)?.data?.item as SortItem | undefined;
        if (!item) continue;
        ctx.save();
        ctx.translate(b.position.x, b.position.y);
        drawRoundedCard(ctx, -56, -56, 112, 112, 24, '#FFFDF9', INK, 4);
        drawLetterArt(ctx, item.artKey, 0, -6, 70, time);
        drawCrispText(ctx, item.name, 0, 42, {
          size: 14,
          weight: 800,
          font: FONT_BODY,
          color: INK,
        });
        ctx.restore();
      }
    }
  }

  private drawPatternItem(
    ctx: CanvasRenderingContext2D,
    item: PatternItem,
    x: number,
    y: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = radialShade(ctx, -6, -8, 34, item.color, 26, -24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    if (item.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (item.shape === 'square') {
      roundRectPath(ctx, -28, -28, 56, 56, 10);
      ctx.fill();
      ctx.stroke();
    } else if (item.shape === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(32, 26);
      ctx.lineTo(-32, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      drawStarPath(ctx, 32);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 12 && ev.y <= 76) {
      const ids: LogicMode[] = ['puzzle', 'tower', 'pattern', 'memory'];
      for (let i = 0; i < 4; i++) {
        const bx = 104 + i * 218;
        if (ev.x >= bx && ev.x <= bx + 206) {
          soundEngine.playPop();
          this.switchMode(ids[i]);
          return;
        }
      }
    }

    if (this.mode === 'memory') {
      if (ev.x >= LOGICAL_W - 210 && ev.x <= LOGICAL_W - 45 && ev.y >= 640 && ev.y <= 690) {
        this.setupMemoryDeck();
        soundEngine.playCardFlip();
        return;
      }
      if (this.memoryLock) return;
      const layout = this.getMemoryGridLayout();
      for (let i = 0; i < this.memoryCards.length; i++) {
        const card = this.memoryCards[i];
        if (card.matched || card.flipped) continue;
        const col = i % layout.cols;
        const row = Math.floor(i / layout.cols);
        const x = layout.startX + col * (layout.cw + layout.gapX);
        const y = layout.startY + row * (layout.ch + layout.gapY);
        if (ev.x >= x && ev.x <= x + layout.cw && ev.y >= y && ev.y <= y + layout.ch) {
          card.flipped = true;
          soundEngine.playCardFlip();
          this.memoryOpenIndices.push(i);
          if (this.memoryOpenIndices.length === 2) {
            const [i1, i2] = this.memoryOpenIndices;
            const c1 = this.memoryCards[i1];
            const c2 = this.memoryCards[i2];
            if (c1.spec.pairId === c2.spec.pairId) {
              c1.matched = true;
              c2.matched = true;
              this.memoryOpenIndices = [];
              this.memoryPairsFound += 1;
              soundEngine.playSnap();
              this.app.particles.burstStars(x + layout.cw / 2, y + layout.ch / 2, 12);
              if (this.memoryPairsFound >= this.memoryTotalPairs) {
                store.addStars('logic', 1);
                this.app.particles.burstConfetti(640, 260, 28);
                void narration.celebrate('Xuất sắc! Con ghép đủ đôi rồi!', 'praise');
              } else {
                narration.speak(c1.spec.label, { priority: 'chatter' });
              }
            } else {
              this.memoryLock = true;
              soundEngine.playGentleTryAgain();
              window.setTimeout(() => {
                c1.flipped = false;
                c2.flipped = false;
                this.memoryOpenIndices = [];
                this.memoryLock = false;
              }, 750);
            }
          }
          return;
        }
      }
      return;
    }

    if (this.mode === 'puzzle') {
      if (ev.x >= LOGICAL_W - 210 && ev.x <= LOGICAL_W - 45 && ev.y >= 640 && ev.y <= 690) {
        soundEngine.playPop();
        this.setupPuzzle(this.puzzleIdx + 1);
        return;
      }
      this.sandbox?.startDrag(ev.id, ev.x, ev.y);
      return;
    }

    if (this.mode === 'tower') {
      if (ev.y >= 636 && ev.y <= 696) {
        if (ev.x >= 200 && ev.x <= 392) {
          this.spawnTowerBlock('box');
          soundEngine.playWoodClack(0.7, 1.1);
          return;
        }
        if (ev.x >= 404 && ev.x <= 596) {
          this.spawnTowerBlock('plank');
          soundEngine.playWoodClack(0.8, 0.9);
          return;
        }
        if (ev.x >= 608 && ev.x <= 800) {
          this.spawnTowerBlock('triangle');
          soundEngine.playWoodClack(0.7, 1.3);
          return;
        }
        if (ev.x >= 812 && ev.x <= 1004) {
          soundEngine.playBoing();
          soundEngine.playTrainWhistle();
          this.shakeTimer = 1;
          this.sandbox?.wakeAll();
          for (const b of this.towerBodies) {
            Matter.Body.applyForce(b, b.position, {
              x: (Math.random() - 0.5) * 0.08,
              y: -0.025,
            });
          }
          return;
        }
      }
      this.sandbox?.startDrag(ev.id, ev.x, ev.y);
      return;
    }

    if (ev.y >= 106 && ev.y <= 160) {
      if (ev.x >= 408 && ev.x <= 630) {
        soundEngine.playPop();
        this.setupPatternOrSort('pattern');
        return;
      }
      if (ev.x >= 650 && ev.x <= 872) {
        soundEngine.playPop();
        this.setupPatternOrSort('sort');
        return;
      }
    }

    if (this.subLogic === 'pattern') {
      if (this.trainDriving) return;
      const patOpts = this.patternTask.options;
      const patSpan = patOpts.length >= 4 ? 170 : 200;
      const startX = LOGICAL_W / 2 - ((patOpts.length - 1) * patSpan + 140) / 2;
      patOpts.forEach((opt, i) => {
        const bx = startX + i * patSpan;
        if (ev.x >= bx && ev.x <= bx + 140 && ev.y >= 476 && ev.y <= 601) {
          if (opt.shape === this.patternTask.answer.shape && opt.color === this.patternTask.answer.color) {
            this.trainDriving = true;
            soundEngine.playPartyHorn();
            soundEngine.playTrainWhistle();
            this.app.particles.emitFloatingText(420, 232, '♪ ♫ TU TU!', '#E63946');
            store.addStars('logic', 1);
            this.app.particles.burstConfetti(640, 260, 24);
            void narration.celebrate('Đúng rồi! Đoàn tàu lăn bánh nào!');
            window.setTimeout(() => {
              if (this.mode === 'pattern' && this.app.getCurrentSceneId() === 'logic') {
                this.setupPatternOrSort('sort');
              }
            }, 2200);
          } else {
            void narration.encourage('Chưa đúng rồi, xem lại quy luật nha!');
          }
        }
      });
      return;
    }

    this.sandbox?.startDrag(ev.id, ev.x, ev.y);
  }

  onPointerMove(ev: PointerEventData): void {
    this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.sandbox?.endDrag(ev.id);
  }
}
