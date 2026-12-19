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
  AddSubTask,
  BalanceTask,
  CompareTask,
  CountTask,
  generateAddSubTask,
  generateBalanceTask,
  generateCompareTask,
  generateCountTask,
  numberToVi,
} from '../data/mathLogicData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawDumpTruck,
  drawRoundedCard,
  drawTRex,
  drawWoodBlock,
  roundRectPath,
} from '../graphics/painter';
import { drawStarPath } from '../engine/particles';

type MathMode = 'count' | 'balance' | 'addsub' | 'compare';

export class MathWorkshopScene implements Scene {
  id = 'math' as const;
  title = 'Xưởng Toán Vui';
  private app!: GameApp;
  private mode: MathMode = 'count';
  private sandbox: PhysicsSandbox | null = null;

  private countTask!: CountTask;
  private countItems: Array<{ x: number; y: number; order: number; bounce: number }> = [];
  private countedSoFar = 0;

  private balanceTask!: BalanceTask;
  private plankBody!: Matter.Body;
  private weightBodies: Matter.Body[] = [];
  private balancedTimer = 0;
  private balanceSolved = false;
  private rightSum = 0;
  private rightValues: number[] = [];

  private addSubTask!: AddSubTask;
  private poppedBalloons = new Set<number>();

  private compareTask!: CompareTask;
  private level: DifficultyLevel = 1;

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('math');
    this.switchMode('count', true);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.switchMode(this.mode, false);
  }

  exit(): void {
    this.sandbox?.dispose();
    this.sandbox = null;
  }

  getRepeatInstruction(): string {
    if (this.mode === 'count') {
      return 'Hãy chạm vào từng đồ chơi để đếm rồi chọn số đúng ở dưới nhé!';
    }
    if (this.mode === 'balance') {
      return 'Kéo các quả cân gỗ sang bên phải sao cho chiếc cân thăng bằng nhé!';
    }
    if (this.mode === 'addsub') {
      return this.addSubTask.op === '+'
        ? 'Cùng đếm xem có tất cả bao nhiêu chiếc xe nhé!'
        : 'Chạm vào bóng bay bay đi và đếm xem còn lại mấy quả nhé!';
    }
    return 'Bên nào nhiều ngôi sao hơn? Bé chọn dấu ở giữa nhé!';
  }

  private switchMode(next: MathMode, isInitial = false): void {
    this.mode = next;
    this.sandbox?.dispose();
    this.sandbox = null;
    this.weightBodies = [];

    if (next === 'count') this.newCountTask(isInitial);
    else if (next === 'balance') this.newBalanceTask(isInitial);
    else if (next === 'addsub') this.newAddSubTask(isInitial);
    else this.newCompareTask(isInitial);
  }

  private newCountTask(speakIntro = false): void {
    this.countTask = generateCountTask(store.getState().ageGroup, this.level);
    this.countedSoFar = 0;
    this.countItems = [];
    const cols = Math.min(6, this.countTask.count);
    const stepX = cols > 5 ? 126 : 145;
    for (let i = 0; i < this.countTask.count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const startX = LOGICAL_W / 2 - ((cols - 1) * stepX) / 2;
      this.countItems.push({
        x: startX + col * stepX,
        y: 238 + row * 124,
        order: 0,
        bounce: 0,
      });
    }
    if (speakIntro) {
      narration.speak('Chạm đếm đồ chơi rồi chọn số nha!', {
        clipId: 'math_count_intro',
        priority: 'intro',
      });
    }
  }

  private newBalanceTask(speakIntro = false): void {
    this.balanceTask = generateBalanceTask(store.getState().ageGroup, this.level);
    this.balancedTimer = 0;
    this.balanceSolved = false;
    this.rightSum = 0;
    this.rightValues = [];

    this.sandbox?.dispose();
    this.sandbox = new PhysicsSandbox({
      gravityY: 1.0,
      particles: this.app.particles,
      bounds: { left: 30, top: 80, right: LOGICAL_W - 30, bottom: 642 },
    });

    const floor = Matter.Bodies.rectangle(LOGICAL_W / 2, 668, LOGICAL_W + 400, 56, {
      isStatic: true,
      friction: 0.8,
    });
    this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });

    // Compound seesaw beam with end-caps so weights never slide off
    const plankPart = Matter.Bodies.rectangle(640, 395, 580, 22);
    const leftStopPart = Matter.Bodies.rectangle(356, 365, 14, 48);
    const rightStopPart = Matter.Bodies.rectangle(924, 365, 14, 48);
    this.plankBody = Matter.Body.create({
      parts: [plankPart, leftStopPart, rightStopPart],
      friction: 0.85,
      frictionAir: 0.05,
      density: 0.0025,
      collisionFilter: { group: -1 },
    });

    const fulcrum = Matter.Constraint.create({
      pointA: { x: 640, y: 395 },
      bodyB: this.plankBody,
      pointB: { x: 0, y: 0 },
      stiffness: 1,
      length: 0,
    });
    this.sandbox.addBody(this.plankBody, { kind: 'plank', material: 'wood', draggable: false });
    Matter.Composite.add(this.sandbox.world, fulcrum);

    // Real heavy target crate pinned on left pan (makes seesaw genuinely tilt left from frame 1!)
    const leftTarget = Matter.Bodies.rectangle(430, 338, 86, 86, {
      density: 0.0032 * this.balanceTask.target,
      friction: 0.9,
    });
    this.sandbox.addBody(leftTarget, {
      kind: 'targetCrate',
      material: 'wood',
      draggable: false,
      label: String(this.balanceTask.target),
      color: '#F26B5B',
    });

    // Draggable numbered wooden weights on floor tray (centered cleanly for 5 or 6 weights)
    const wColors = ['#FFD166', '#4ECDC4', '#6BCB77', '#5AA9E6', '#9B7EDE', '#FF9F9F'];
    const span = this.balanceTask.weights.length >= 6 ? 128 : 150;
    const startWX = LOGICAL_W / 2 - ((this.balanceTask.weights.length - 1) * span) / 2;
    this.weightBodies = [];
    this.balanceTask.weights.forEach((val, idx) => {
      const wx = startWX + idx * span;
      const body = Matter.Bodies.rectangle(wx, 575, 72, 72, {
        density: 0.0032 * val,
        friction: 0.88,
        restitution: 0.12,
      });
      this.sandbox!.addBody(body, {
        kind: 'weight',
        material: 'wood',
        draggable: true,
        label: String(val),
        color: wColors[idx % wColors.length],
        data: { value: val },
      });
      this.weightBodies.push(body);
    });

    if (speakIntro) {
      narration.speak('Kéo quả cân cho thăng bằng nha!', {
        clipId: 'math_balance_intro',
        priority: 'intro',
      });
    }
  }

  private newAddSubTask(speakIntro = false): void {
    this.addSubTask = generateAddSubTask(store.getState().ageGroup, this.level);
    this.poppedBalloons.clear();
    if (speakIntro) {
      narration.speak(
        this.addSubTask.op === '+'
          ? 'Đếm hết có mấy chiếc xe nè?'
          : 'Chạm bể bóng bay rồi đếm nha!',
        { clipId: this.addSubTask.op === '+' ? 'math_add_intro' : 'math_sub_intro', priority: 'intro' }
      );
    }
  }

  private newCompareTask(speakIntro = false): void {
    this.compareTask = generateCompareTask(store.getState().ageGroup, this.level);
    if (speakIntro) {
      narration.speak('Bên nào nhiều sao hơn nè?', {
        clipId: 'math_compare_intro',
        priority: 'intro',
      });
    }
  }

  update(dt: number): void {
    for (const item of this.countItems) {
      if (item.bounce > 0) item.bounce = Math.max(0, item.bounce - dt * 3);
    }

    if (this.mode === 'balance' && this.sandbox) {
      this.sandbox.step(dt);

      // Gentle rotational torque reflecting net weight difference + smooth angle clamp
      let sumRight = 0;
      const vals: number[] = [];
      for (const wb of this.weightBodies) {
        if (wb.position.x > 650 && wb.position.x < 940 && wb.position.y < 465) {
          const v = Number(getBodyMeta(wb)?.data?.value ?? 0);
          sumRight += v;
          vals.push(v);
        }
      }
      this.rightSum = sumRight;
      this.rightValues = vals;

      const diff = sumRight - this.balanceTask.target; // negative => heavy left (tilt CCW)
      const desiredAngle = Math.max(-0.26, Math.min(0.26, diff * 0.065));
      const angleErr = desiredAngle - this.plankBody.angle;
      Matter.Body.setAngularVelocity(
        this.plankBody,
        this.plankBody.angularVelocity * 0.85 + angleErr * 0.22
      );

      if (!this.balanceSolved && sumRight === this.balanceTask.target && Math.abs(this.plankBody.angle) < 0.08) {
        this.balancedTimer += dt;
        if (this.balancedTimer > 0.55) {
          this.balanceSolved = true;
          Matter.Body.setAngle(this.plankBody, 0);
          store.addStars('math', 1);
          this.app.particles.burstConfetti(640, 260, 26);
          void narration.celebrate('Tuyệt vời! Hai bên cân đã thăng bằng rồi!', 'praise', 'math_balance_done');
          window.setTimeout(() => {
            if (this.mode === 'balance' && this.app.getCurrentSceneId() === 'math') {
              this.newBalanceTask();
            }
          }, 2600);
        }
      } else {
        this.balancedTimer = 0;
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#E3F6ED', '#FAF3E3');

    this.renderModeBar(ctx);

    if (this.mode === 'count') this.renderCountMode(ctx, time);
    else if (this.mode === 'balance') this.renderBalanceMode(ctx);
    else if (this.mode === 'addsub') this.renderAddSubMode(ctx, time);
    else this.renderCompareMode(ctx, time);
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{ id: MathMode; label: string }> = [
      { id: 'count', label: 'Đếm Đồ Chơi' },
      { id: 'balance', label: 'Cân Thăng Bằng' },
      { id: 'addsub', label: 'Cộng & Trừ' },
      { id: 'compare', label: 'So Sánh' },
    ];
    tabs.forEach((t, i) => {
      const x = 132 + i * 212;
      const active = this.mode === t.id;
      drawRoundedCard(ctx, x, 20, 198, 52, 20, active ? '#FFD166' : '#FFFDF7', INK, active ? 5 : 3);
      drawCrispText(ctx, t.label, x + 99, 47, {
        size: 17,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private renderCountMode(ctx: CanvasRenderingContext2D, time: number): void {
    drawRoundedCard(ctx, 180, 128, 920, 338, 30, '#FFFDF9', INK, 6);
    drawRoundedCard(ctx, 500, 112, 280, 32, 14, '#E3F6ED', '#2A9D8F', 2);
    drawCrispText(ctx, 'Chạm từng món để đếm số nha!', 640, 129, {
      size: 14,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#1B4332',
    });
    this.countItems.forEach((it) => {
      const hop = -Math.sin(it.bounce * Math.PI) * 26;
      const y = it.y + hop;
      if (this.countTask.itemKind === 'car') {
        drawDumpTruck(ctx, it.x, y, 0.78, it.order > 0);
      } else if (this.countTask.itemKind === 'dino') {
        drawTRex(ctx, it.x, y, 0.88, it.order > 0 ? '#4ECDC4' : '#6BCB77', it.order > 0, time);
      } else if (this.countTask.itemKind === 'star') {
        ctx.save();
        ctx.translate(it.x, y);
        drawStarPath(ctx, 36);
        ctx.fillStyle = it.order > 0 ? '#FF9F1C' : '#FFD166';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(it.x, y);
        ctx.fillStyle = it.order > 0 ? '#4ECDC4' : '#F26B5B';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (it.order > 0) {
        ctx.save();
        ctx.fillStyle = '#E63946';
        ctx.strokeStyle = '#FFF9EE';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(it.x, y - 48, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawCrispText(ctx, String(it.order), it.x, y - 47, {
          size: 18,
          font: FONT_DISPLAY,
          color: '#FFF9EE',
        });
        ctx.restore();
      }
    });

    const countOpts = this.countTask.options;
    const countSpan = countOpts.length >= 4 ? 156 : 170;
    const startX = LOGICAL_W / 2 - ((countOpts.length - 1) * countSpan + 128) / 2;
    countOpts.forEach((opt, i) => {
      const bx = startX + i * countSpan;
      drawRoundedCard(ctx, bx, 502, 128, 108, 26, '#FFE599', INK, 6);
      drawCrispText(ctx, String(opt), bx + 64, 556, {
        size: 52,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private renderBalanceMode(ctx: CanvasRenderingContext2D): void {
    // Fulcrum triangle stand with sturdy wooden plinth & brass pin
    ctx.save();
    drawRoundedCard(ctx, 560, 504, 160, 22, 8, '#8D5B32', INK, 3);
    ctx.fillStyle = '#B57D40';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(640, 395);
    ctx.lineTo(590, 508);
    ctx.lineTo(690, 508);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(640, 395, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Balance Needle Gauge above fulcrum
    const isLevel = this.rightSum === this.balanceTask.target && Math.abs(this.plankBody.angle) < 0.08;
    ctx.save();
    ctx.translate(640, 395);
    ctx.rotate(this.plankBody.angle * 1.4);
    ctx.strokeStyle = isLevel ? '#2A9D8F' : '#F26B5B';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -64);
    ctx.stroke();
    ctx.fillStyle = isLevel ? '#6BCB77' : '#FFD166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Live Equation Pill above right pan
    const eqText = isLevel
      ? 'CÂN BẰNG! ★'
      : this.rightValues.length > 0
        ? `${this.rightValues.join(' + ')} = ${this.rightSum}`
        : 'Đặt cân vào đây';
    drawRoundedCard(
      ctx,
      705,
      192,
      215,
      46,
      18,
      isLevel ? '#D8F3DC' : '#FFFDF9',
      isLevel ? '#2A9D8F' : INK,
      3
    );
    drawCrispText(ctx, eqText, 812, 216, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: isLevel ? '#1B4332' : INK,
    });

    // Plank visual with left/right wooden end-cap rails
    ctx.save();
    ctx.translate(this.plankBody.position.x, this.plankBody.position.y);
    ctx.rotate(this.plankBody.angle);
    drawWoodBlock(ctx, 580, 22, '#D9A76A', undefined, 8);
    ctx.save();
    ctx.translate(-284, -22);
    drawWoodBlock(ctx, 14, 48, '#B57D40', undefined, 4);
    ctx.restore();
    ctx.save();
    ctx.translate(284, -22);
    drawWoodBlock(ctx, 14, 48, '#B57D40', undefined, 4);
    ctx.restore();
    ctx.restore();

    fillFullGround(ctx, 640, '#E8C594', INK);

    if (this.sandbox) {
      for (const b of Matter.Composite.allBodies(this.sandbox.world)) {
        const meta = getBodyMeta(b);
        if (meta?.kind === 'targetCrate') {
          ctx.save();
          ctx.translate(b.position.x, b.position.y);
          ctx.rotate(b.angle);
          drawWoodBlock(ctx, 86, 86, meta.color ?? '#F26B5B', meta.label, 14);
          ctx.restore();
        } else if (meta?.kind === 'weight') {
          ctx.save();
          ctx.translate(b.position.x, b.position.y);
          ctx.rotate(b.angle);
          drawWoodBlock(ctx, 72, 72, meta.color ?? '#FFD166', meta.label, 14);
          ctx.restore();
        }
      }
    }
  }

  private renderAddSubMode(ctx: CanvasRenderingContext2D, time: number): void {
    const t = this.addSubTask;
    drawRoundedCard(ctx, 180, 128, 920, 342, 30, '#FFFDF9', INK, 6);

    drawCrispText(ctx, `${t.a}  ${t.op === '+' ? '+' : '−'}  ${t.b}  =  ?`, LOGICAL_W / 2, 182, {
      size: 46,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    const totalShown = t.a + (t.op === '+' ? t.b : 0);
    const startX = LOGICAL_W / 2 - ((Math.min(totalShown, 8) - 1) * 95) / 2;
    for (let i = 0; i < totalShown; i++) {
      const x = startX + (i % 8) * 95;
      const y = 278 + Math.floor(i / 8) * 95;
      const popped = t.op === '-' && this.poppedBalloons.has(i);
      const hintFade = t.op === '-' && i >= t.a - t.b && !popped;
      ctx.save();
      if (popped) ctx.globalAlpha = 0.14;
      else if (hintFade) ctx.globalAlpha = 0.72;
      if (t.op === '+') {
        drawDumpTruck(ctx, x, y, 0.56, i >= t.a);
      } else {
        ctx.translate(x, y + Math.sin(time * 3 + i) * 4);
        if (!popped) {
          ctx.fillStyle = hintFade ? '#FFB703' : i % 2 === 0 ? '#F26B5B' : '#5AA9E6';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 22, 28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Glossy balloon highlight
          ctx.fillStyle = 'rgba(255,255,255,0.52)';
          ctx.beginPath();
          ctx.ellipse(-7, -10, 5, 9, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, 28);
          ctx.lineTo(0, 44);
          ctx.stroke();
          if (hintFade) {
            // Subtle pop-target ring on balloons to pop
            ctx.strokeStyle = '#E63946';
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, 31, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else {
          // Tiny popped ring trace
          ctx.strokeStyle = '#A69686';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-10, -10);
          ctx.lineTo(10, 10);
          ctx.moveTo(10, -10);
          ctx.lineTo(-10, 10);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (t.op === '-') {
      drawCrispText(
        ctx,
        `Chạm nổ ${t.b} bóng bay! (Đã nổ ${this.poppedBalloons.size}/${t.b})`,
        LOGICAL_W / 2,
        438,
        { size: 16, weight: 800, font: FONT_BODY, color: '#E63946' }
      );
    }

    const addOpts = t.options;
    const addSpan = addOpts.length >= 4 ? 156 : 170;
    const optStartX = LOGICAL_W / 2 - ((addOpts.length - 1) * addSpan + 128) / 2;
    addOpts.forEach((opt, i) => {
      const bx = optStartX + i * addSpan;
      drawRoundedCard(ctx, bx, 502, 128, 108, 26, '#7BDFF2', INK, 6);
      drawCrispText(ctx, String(opt), bx + 64, 556, {
        size: 50,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private renderCompareMode(ctx: CanvasRenderingContext2D, time: number): void {
    drawRoundedCard(ctx, 140, 134, 400, 320, 28, '#FFFDF9', INK, 6);
    drawRoundedCard(ctx, 740, 134, 400, 320, 28, '#FFFDF9', INK, 6);

    const drawTrayStars = (cx: number, count: number) => {
      const cols = Math.min(4, count);
      const compact = count > 8;
      const baseY = compact ? 202 : 238;
      const rowGap = compact ? 66 : 78;
      const starR = compact ? 22 : 26;
      for (let i = 0; i < count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const sx = cx - ((cols - 1) * 76) / 2 + col * 76;
        const sy = baseY + row * rowGap + Math.sin(time * 2.5 + i) * 3;
        ctx.save();
        ctx.translate(sx, sy);
        drawStarPath(ctx, starR);
        ctx.fillStyle = '#FFB703';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        drawStarPath(ctx, starR * 0.56);
        ctx.fillStyle = '#FFE599';
        ctx.fill();
        ctx.restore();
      }
    };

    drawTrayStars(340, this.compareTask.left);
    drawTrayStars(940, this.compareTask.right);

    drawCrispText(ctx, String(this.compareTask.left), 340, 424, {
      size: 34,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    drawCrispText(ctx, String(this.compareTask.right), 940, 424, {
      size: 34,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Friendly hungry crocodile mouths cue!
    const ops: Array<{ op: '>' | '<' | '='; hint: string }> = [
      { op: '>', hint: 'Trái nhiều' },
      { op: '=', hint: 'Bằng nhau' },
      { op: '<', hint: 'Phải nhiều' },
    ];
    ops.forEach((item, idx) => {
      const bx = 425 + idx * 150;
      drawRoundedCard(ctx, bx, 502, 128, 106, 24, '#FFD166', INK, 6);
      // Friendly green hungry crocodile mouth: '>' opens LEFT toward bigger left side, '<' opens RIGHT toward bigger right side!
      if (item.op !== '=') {
        ctx.save();
        ctx.translate(bx + 64, 542);
        if (item.op === '<') ctx.scale(-1, 1);
        ctx.fillStyle = '#52B788';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-26, -24);
        ctx.lineTo(24, 0);
        ctx.lineTo(-26, 24);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Cute teeth along inner open jaw
        ctx.fillStyle = '#FFFDF7';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-18, -16);
        ctx.lineTo(-10, -10);
        ctx.lineTo(-6, -15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-18, 16);
        ctx.lineTo(-10, 10);
        ctx.lineTo(-6, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Tiny crocodile eye near hinge
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(8, -11, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        drawCrispText(ctx, '=', bx + 64, 542, {
          size: 52,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#1D7874',
        });
      }
      drawCrispText(ctx, item.hint, bx + 64, 588, {
        size: 13,
        weight: 800,
        font: FONT_BODY,
        color: '#5E4F45',
      });
    });
    void FONT_BODY;
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 20 && ev.y <= 72) {
      if (ev.x >= 132 && ev.x <= 330) {
        soundEngine.playPop();
        this.switchMode('count');
        return;
      }
      if (ev.x >= 344 && ev.x <= 542) {
        soundEngine.playPop();
        this.switchMode('balance');
        return;
      }
      if (ev.x >= 556 && ev.x <= 754) {
        soundEngine.playPop();
        this.switchMode('addsub');
        return;
      }
      if (ev.x >= 768 && ev.x <= 966) {
        soundEngine.playPop();
        this.switchMode('compare');
        return;
      }
    }

    if (this.mode === 'count') {
      for (const it of this.countItems) {
        if (Math.hypot(ev.x - it.x, ev.y - it.y) <= 52) {
          if (it.order === 0) {
            this.countedSoFar += 1;
            it.order = this.countedSoFar;
            soundEngine.playMarimba(this.countedSoFar - 1);
            narration.speak(numberToVi(this.countedSoFar), {
              clipId: `num_${this.countedSoFar}`,
              priority: 'essential',
            });
          }
          it.bounce = 1;
          return;
        }
      }

      const countOpts = this.countTask.options;
      const countSpan = countOpts.length >= 4 ? 156 : 170;
      const startX = LOGICAL_W / 2 - ((countOpts.length - 1) * countSpan + 128) / 2;
      countOpts.forEach((opt, i) => {
        const bx = startX + i * countSpan;
        if (ev.x >= bx && ev.x <= bx + 128 && ev.y >= 502 && ev.y <= 610) {
          if (opt === this.countTask.count) {
            store.addStars('math', 1);
            this.app.particles.burstConfetti(bx + 64, 502, 20);
            void narration.celebrate(`Chính xác! Có ${opt} ${this.countTask.itemLabel}!`, 'math_good');
            window.setTimeout(() => {
              if (this.mode === 'count' && this.app.getCurrentSceneId() === 'math') {
                this.newCountTask();
              }
            }, 1900);
          } else {
            void narration.encourage('Gần đúng rồi, thử lại nha con!');
          }
        }
      });
      return;
    }

    if (this.mode === 'balance') {
      this.sandbox?.startDrag(ev.id, ev.x, ev.y);
      return;
    }

    if (this.mode === 'addsub') {
      // Real balloon popping interaction for Subtraction mode!
      if (this.addSubTask.op === '-') {
        const totalShown = this.addSubTask.a;
        const bStartX = LOGICAL_W / 2 - ((Math.min(totalShown, 8) - 1) * 95) / 2;
        for (let i = 0; i < totalShown; i++) {
          if (this.poppedBalloons.has(i)) continue;
          const x = bStartX + (i % 8) * 95;
          const y = 278 + Math.floor(i / 8) * 95;
          if (Math.hypot(ev.x - x, ev.y - y) <= 36) {
            if (this.poppedBalloons.size < this.addSubTask.b) {
              this.poppedBalloons.add(i);
              soundEngine.playPop(1.35);
              this.app.particles.puffDust(x, y, 10);
              this.app.particles.burstStars(x, y, 5);
              narration.speak(numberToVi(this.poppedBalloons.size), {
                clipId: `num_${this.poppedBalloons.size}`,
                priority: 'chatter',
              });
            }
            return;
          }
        }
      }

      const addOpts = this.addSubTask.options;
      const addSpan = addOpts.length >= 4 ? 156 : 170;
      const startX = LOGICAL_W / 2 - ((addOpts.length - 1) * addSpan + 128) / 2;
      addOpts.forEach((opt, i) => {
        const bx = startX + i * addSpan;
        if (ev.x >= bx && ev.x <= bx + 128 && ev.y >= 502 && ev.y <= 610) {
          if (opt === this.addSubTask.answer) {
            store.addStars('math', 1);
            this.app.particles.burstConfetti(bx + 64, 502, 20);
            void narration.celebrate(`Giỏi quá! Đáp án là ${opt}!`, 'math_good');
            window.setTimeout(() => {
              if (this.mode === 'addsub' && this.app.getCurrentSceneId() === 'math') {
                this.newAddSubTask();
              }
            }, 1900);
          } else {
            void narration.encourage('Không sao đâu, xem lại chút nha!');
          }
        }
      });
      return;
    }

    if (this.mode === 'compare') {
      const ops: Array<'>' | '<' | '='> = ['>', '=', '<'];
      ops.forEach((op, idx) => {
        const bx = 425 + idx * 150;
        if (ev.x >= bx && ev.x <= bx + 128 && ev.y >= 502 && ev.y <= 608) {
          if (op === this.compareTask.answer) {
            store.addStars('math', 1);
            this.app.particles.burstConfetti(bx + 64, 502, 20);
            void narration.celebrate('Đúng rồi! Mắt con tinh quá!', 'math_good');
            window.setTimeout(() => {
              if (this.mode === 'compare' && this.app.getCurrentSceneId() === 'math') {
                this.newCompareTask();
              }
            }, 1900);
          } else {
            void narration.encourage('Chưa đúng rồi, chọn lại nha!');
          }
        }
      });
    }
  }

  onPointerMove(ev: PointerEventData): void {
    this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.sandbox?.endDrag(ev.id);
  }
}
