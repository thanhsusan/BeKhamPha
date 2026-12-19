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
  PUZZLE_BLUEPRINTS,
  PatternItem,
  PatternTask,
  PuzzleBlueprint,
  PuzzleSlot,
  SortItem,
  generatePatternTask,
  generateSortTask,
} from '../data/mathLogicData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawRoundedCard,
  drawTrain,
  drawWoodBlock,
  roundRectPath,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';
import { drawStarPath } from '../engine/particles';

type LogicMode = 'puzzle' | 'tower' | 'pattern';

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

  private subLogic: 'pattern' | 'sort' = 'pattern';
  private patternTask!: PatternTask;
  private trainOffset = 0;
  private trainDriving = false;
  private sortItems: SortItem[] = [];
  private sortBodies: Matter.Body[] = [];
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
    else this.setupPatternOrSort('pattern', isInitial);
  }

  private setupPuzzle(idx: number, speakIntro = false): void {
    this.puzzleIdx = (idx + PUZZLE_BLUEPRINTS.length) % PUZZLE_BLUEPRINTS.length;
    const bp = this.getBlueprint();
    this.snappedSlots.clear();
    this.puzzleCompletedAnim = 0;

    this.sandbox?.dispose();
    this.sandbox = new PhysicsSandbox({
      gravityY: 0.85,
      particles: this.app.particles,
      bounds: { left: 30, top: 80, right: LOGICAL_W - 30, bottom: 625 },
    });
    const floor = Matter.Bodies.rectangle(LOGICAL_W / 2, 650, LOGICAL_W + 400, 56, {
      isStatic: true,
      friction: 0.75,
    });
    this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });

    const span = bp.slots.length >= 5 ? 160 : 185;
    const startPX = LOGICAL_W / 2 - ((bp.slots.length - 1) * span) / 2;
    this.puzzleBodies = [];
    bp.slots.forEach((slot, i) => {
      const sx = startPX + i * span;
      const body =
        slot.shape === 'circle'
          ? Matter.Bodies.circle(sx, 560, slot.w * 0.5, { restitution: 0.3, friction: 0.5 })
          : Matter.Bodies.rectangle(sx, 560, slot.w, slot.h, { restitution: 0.25, friction: 0.6 });
      if (this.level === 3) {
        Matter.Body.setAngle(body, (Math.random() - 0.5) * 0.5);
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
    this.sandbox?.dispose();
    this.sandbox = new PhysicsSandbox({
      gravityY: 1.0,
      particles: this.app.particles,
      bounds: { left: 30, top: 80, right: LOGICAL_W - 30, bottom: 625 },
    });
    const floor = Matter.Bodies.rectangle(LOGICAL_W / 2, 650, LOGICAL_W + 400, 56, {
      isStatic: true,
      friction: 0.85,
    });
    this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });

    // Real swinging Wrecking Ball on a chain anchored at (285, 130)
    const ball = Matter.Bodies.circle(220, 390, 32, {
      density: 0.009,
      restitution: 0.65,
      frictionAir: 0.005,
    });
    const chain = Matter.Constraint.create({
      pointA: { x: 285, y: 130 },
      bodyB: ball,
      stiffness: 0.9,
      length: 260,
    });
    this.sandbox.addBody(ball, { kind: 'wreckingBall', material: 'metal', draggable: true });
    Matter.Composite.add(this.sandbox.world, chain);
    this.wreckingBall = ball;

    this.towerBodies = [];
    this.spawnTowerBlock('plank', 680, 575);
    this.spawnTowerBlock('box', 620, 515);
    this.spawnTowerBlock('box', 740, 515);
    this.spawnTowerBlock('plank', 680, 455);
    this.spawnTowerBlock('triangle', 680, 395);

    if (speakIntro) {
      narration.speak('Xây tháp gỗ cao rồi phá nha!', { clipId: 'logic_tower_intro', priority: 'intro' });
    }
  }

  private spawnTowerBlock(
    shape: 'box' | 'plank' | 'triangle',
    x = 620 + Math.random() * 120,
    y = 175
  ): void {
    const colors = ['#FFB703', '#F26B5B', '#4ECDC4', '#5AA9E6', '#6BCB77', '#9B7EDE'];
    const color = colors[this.towerBodies.length % colors.length];
    let body: Matter.Body;
    if (shape === 'plank') {
      body = Matter.Bodies.rectangle(x, y, 165, 26, { restitution: 0.15, friction: 0.85 });
    } else if (shape === 'triangle') {
      body = Matter.Bodies.polygon(x, y, 3, 38, { restitution: 0.2, friction: 0.75 });
    } else {
      body = Matter.Bodies.rectangle(x, y, 60, 60, { restitution: 0.2, friction: 0.82 });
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
        gravityY: 0.85,
        particles: this.app.particles,
        bounds: { left: 30, top: 90, right: LOGICAL_W - 30, bottom: 625 },
      });
      const floor = Matter.Bodies.rectangle(LOGICAL_W / 2, 650, LOGICAL_W + 400, 56, {
        isStatic: true,
        friction: 0.75,
      });
      this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });

      const span = this.sortItems.length >= 6 ? 156 : 185;
      const startSX = LOGICAL_W / 2 - ((this.sortItems.length - 1) * span) / 2;
      this.sortItems.forEach((it, i) => {
        const body = Matter.Bodies.circle(startSX + i * span, 535, 44, {
          restitution: 0.4,
          friction: 0.5,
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

    if (this.puzzleCompletedAnim > 0) {
      this.puzzleCompletedAnim += dt;
    }

    if (this.mode === 'tower') {
      let minY = 622;
      for (const b of this.towerBodies) {
        if (b.speed < 1.2 && b.position.y < minY) minY = b.position.y;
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
              soundEngine.playGentleTryAgain();
              Matter.Body.setVelocity(b, { x: 0, y: 8 });
              Matter.Body.setPosition(b, { x: b.position.x, y: 480 });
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
    fillFullBackdrop(ctx, '#E0EEFF', '#FAF3E3');

    this.renderModeBar(ctx);

    if (this.mode === 'puzzle') this.renderPuzzleMode(ctx);
    else if (this.mode === 'tower') this.renderTowerMode(ctx);
    else this.renderPatternSortMode(ctx, time);
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{ id: LogicMode; label: string }> = [
      { id: 'puzzle', label: 'Ghép Hình Nam Châm' },
      { id: 'tower', label: 'Tháp Gỗ Vật Lý' },
      { id: 'pattern', label: 'Quy Luật & Phân Loại' },
    ];
    tabs.forEach((t, i) => {
      const x = 230 + i * 225;
      const active = this.mode === t.id;
      drawRoundedCard(ctx, x, 20, 208, 52, 20, active ? '#FFD166' : '#FFFDF7', INK, active ? 5 : 3);
      drawCrispText(ctx, t.label, x + 104, 47, {
        size: 17,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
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
    ctx.fillStyle = ghost ? 'rgba(59, 49, 43, 0.12)' : color;
    ctx.strokeStyle = ghost ? '#A69686' : INK;
    ctx.lineWidth = ghost ? 2.5 : 3;
    if (ghost) ctx.setLineDash([7, 7]);

    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private renderPuzzleMode(ctx: CanvasRenderingContext2D): void {
    const bp = this.getBlueprint();
    drawRoundedCard(ctx, 290, 112, 700, 342, 30, '#FFFDF9', INK, 6);
    // Subtle wooden pegboard dot grid inside blueprint frame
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

  private renderTowerMode(ctx: CanvasRenderingContext2D): void {
    fillFullGround(ctx, 622, '#E8C594', INK);

    // Height meter ruler on right side with Level Goal Marker
    const goalCm = this.getTowerGoalCm();
    drawRoundedCard(ctx, 1106, 170, 126, 415, 20, 'rgba(255,253,248,0.9)', INK, 4);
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
    // Ruler scale ticks along meter card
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
    // Goal flag pill on left side of goal line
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

    // Swinging wrecking ball chain
    if (this.wreckingBall) {
      ctx.save();
      ctx.strokeStyle = '#524842';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(285, 130);
      ctx.lineTo(this.wreckingBall.position.x, this.wreckingBall.position.y);
      ctx.stroke();

      ctx.fillStyle = '#3B312B';
      ctx.beginPath();
      ctx.arc(285, 130, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(this.wreckingBall.position.x, this.wreckingBall.position.y);
      ctx.fillStyle = '#F26B5B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-10, -10, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const b of this.towerBodies) {
      const meta = getBodyMeta(b);
      const shape = meta?.data?.shape as string;
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      if (shape === 'plank') {
        drawWoodBlock(ctx, 165, 26, meta?.color ?? '#D9A76A', undefined, 8);
      } else if (shape === 'triangle') {
        this.drawShape(ctx, 'triangle', 66, 60, meta?.color ?? '#FFB703', false);
      } else {
        drawWoodBlock(ctx, 60, 60, meta?.color ?? '#4ECDC4', undefined, 10);
      }
      ctx.restore();
    }

    const buttons = [
      { x: 250, label: '+ Khối vuông', bg: '#4ECDC4', dark: false },
      { x: 440, label: '+ Thanh dài', bg: '#FFD166', dark: false },
      { x: 630, label: '+ Tam giác', bg: '#6BCB77', dark: false },
      { x: 820, label: 'Rung đất!', bg: '#9B7EDE', dark: true },
    ];
    buttons.forEach((btn) => {
      drawRoundedCard(ctx, btn.x, 640, 172, 52, 18, btn.bg, INK, 4);
      drawCrispText(ctx, btn.label, btn.x + 86, 667, {
        size: 17,
        font: FONT_DISPLAY,
        color: btn.dark ? '#FFF9EE' : INK,
      });
    });
  }

  private renderPatternSortMode(ctx: CanvasRenderingContext2D, time: number): void {
    drawRoundedCard(
      ctx,
      430,
      118,
      200,
      44,
      18,
      this.subLogic === 'pattern' ? '#7BDFF2' : '#FFFDF7',
      INK,
      3
    );
    drawRoundedCard(
      ctx,
      650,
      118,
      200,
      44,
      18,
      this.subLogic === 'sort' ? '#7BDFF2' : '#FFFDF7',
      INK,
      3
    );
    drawCrispText(ctx, 'Đoàn Tàu Quy Luật', 530, 141, { size: 16, font: FONT_DISPLAY });
    drawCrispText(ctx, 'Giỏ Phân Loại', 750, 141, { size: 16, font: FONT_DISPLAY });

    if (this.subLogic === 'pattern') {
      drawRoundedCard(ctx, 110, 184, 1060, 240, 28, '#FFFDF9', INK, 6);
      // Railway track with wooden sleepers
      ctx.fillStyle = '#8D5B32';
      for (let rx = 148; rx <= 1120; rx += 32) {
        ctx.fillRect(rx, 388, 12, 8);
      }
      ctx.fillStyle = '#B57D40';
      ctx.fillRect(140, 382, 1000, 10);

      const totalCars = this.patternTask.sequence.length + 1;
      const startX = 335;

      // Steam locomotive leading the train!
      ctx.save();
      drawTrain(ctx, 200 + this.trainOffset, 355, 0.92, time);
      ctx.restore();

      for (let i = 0; i < totalCars; i++) {
        const cx = startX + i * 136 + this.trainOffset;
        drawRoundedCard(ctx, cx - 50, 252, 100, 104, 20, '#FFF1D0', INK, 4);
        // Car wheels
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(cx - 26, 366, 11, 0, Math.PI * 2);
        ctx.arc(cx + 26, 366, 11, 0, Math.PI * 2);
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
        // Cute category emblem watermark inside basket
        ctx.save();
        ctx.globalAlpha = 0.25;
        drawLetterArt(
          ctx,
          bk.cat === 'sky' ? 'cloud' : bk.cat === 'road' ? 'car' : 'fish',
          bk.x + 120,
          302,
          96,
          time
        );
        ctx.restore();
        drawCrispText(ctx, bk.title, bk.x + 120, 224, {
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
    ctx.fillStyle = item.color;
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
    if (ev.y >= 20 && ev.y <= 72) {
      if (ev.x >= 230 && ev.x <= 438) {
        soundEngine.playPop();
        this.switchMode('puzzle');
        return;
      }
      if (ev.x >= 455 && ev.x <= 663) {
        soundEngine.playPop();
        this.switchMode('tower');
        return;
      }
      if (ev.x >= 680 && ev.x <= 888) {
        soundEngine.playPop();
        this.switchMode('pattern');
        return;
      }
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
      if (ev.y >= 640 && ev.y <= 692) {
        if (ev.x >= 250 && ev.x <= 422) {
          this.spawnTowerBlock('box');
          soundEngine.playPop();
          return;
        }
        if (ev.x >= 440 && ev.x <= 612) {
          this.spawnTowerBlock('plank');
          soundEngine.playPop();
          return;
        }
        if (ev.x >= 630 && ev.x <= 802) {
          this.spawnTowerBlock('triangle');
          soundEngine.playPop();
          return;
        }
        if (ev.x >= 820 && ev.x <= 992) {
          soundEngine.playDinoRoar();
          narration.triggerHaptic(30);
          for (const b of this.towerBodies) {
            Matter.Body.applyForce(b, b.position, {
              x: (Math.random() - 0.5) * 0.08,
              y: -0.12,
            });
          }
          return;
        }
      }
      this.sandbox?.startDrag(ev.id, ev.x, ev.y);
      return;
    }

    if (this.mode === 'pattern') {
      if (ev.y >= 118 && ev.y <= 162) {
        if (ev.x >= 430 && ev.x <= 630) {
          soundEngine.playPop();
          this.setupPatternOrSort('pattern');
          return;
        }
        if (ev.x >= 650 && ev.x <= 850) {
          soundEngine.playPop();
          this.setupPatternOrSort('sort');
          return;
        }
      }

      if (this.subLogic === 'pattern') {
        const patOpts = this.patternTask.options;
        const patSpan = patOpts.length >= 4 ? 170 : 200;
        const patStartX = LOGICAL_W / 2 - ((patOpts.length - 1) * patSpan + 140) / 2;
        patOpts.forEach((opt, i) => {
          const bx = patStartX + i * patSpan;
          if (ev.x >= bx && ev.x <= bx + 140 && ev.y >= 476 && ev.y <= 601) {
            if (
              opt.shape === this.patternTask.answer.shape &&
              opt.color === this.patternTask.answer.color
            ) {
              this.trainDriving = true;
              soundEngine.playTrainWhistle();
              store.addStars('logic', 1);
              this.app.particles.burstConfetti(bx + 70, 480, 22);
              void narration.celebrate(`Chuẩn luôn! Chính là ${opt.label}!`);
              window.setTimeout(() => {
                if (this.mode === 'pattern' && this.app.getCurrentSceneId() === 'logic') {
                  this.setupPatternOrSort('sort');
                }
              }, 2200);
            } else {
              void narration.encourage('Gần đúng rồi, thử lại nha con!');
            }
          }
        });
      } else {
        this.sandbox?.startDrag(ev.id, ev.x, ev.y);
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.sandbox?.endDrag(ev.id);
  }
}
