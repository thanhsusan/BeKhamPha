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
  drawCrocodile,
  drawDumpTruck,
  drawFunnyHat,
  drawModeTab,
  drawRoundedCard,
  drawRubberDuck,
  drawTRex,
  drawWoodBlock,
  radialShade,
  roundRectPath,
  verticalGrad,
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
  private wrongShakeIdx = -1;
  private wrongShakeTimer = 0;

  private balanceTask!: BalanceTask;
  private plankBody!: Matter.Body;
  private weightBodies: Matter.Body[] = [];
  private balancedTimer = 0;
  private balanceSolved = false;
  private rightSum = 0;
  private rightValues: number[] = [];

  private addSubTask!: AddSubTask;
  private poppedBalloons = new Set<number>();
  private balloonSurpriseTimer = 0;
  private addCounted = new Map<number, number>();
  private addCountCursor = 0;

  private compareTask!: CompareTask;
  private crocFacing: 'left' | 'right' | 'center' = 'center';
  private crocChomp = 0;
  private crocEqualCrown = false;
  private crocTickleTimer = 0;
  private level: DifficultyLevel = 1;

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('math');
    this.switchMode('count', false);
    narration.speak('Xưởng Toán Vui nè! Chạm đếm đồ chơi rồi chọn số đúng nha!', {
      clipId: 'math_world_intro',
      priority: 'intro',
    });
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
      return 'Chạm đếm đồ chơi rồi chọn số nha!';
    }
    if (this.mode === 'balance') {
      return 'Kéo quả cân cho thăng bằng nha!';
    }
    if (this.mode === 'addsub') {
      return this.addSubTask.op === '+'
        ? 'Đếm hết có mấy chiếc xe nè?'
        : 'Chạm bể bóng bay rồi đếm nha!';
    }
    return 'Bên nào nhiều sao hơn nè?';
  }

  getRepeatClipId(): string {
    if (this.mode === 'count') return 'math_count_intro';
    if (this.mode === 'balance') return 'math_balance_intro';
    if (this.mode === 'addsub') return this.addSubTask.op === '+' ? 'math_add_intro' : 'math_sub_intro';
    return 'math_compare_intro';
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
    const rows = Math.ceil(this.countTask.count / cols);
    const stepX = cols > 5 ? 126 : 145;
    for (let i = 0; i < this.countTask.count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const startX = LOGICAL_W / 2 - ((cols - 1) * stepX) / 2;
      this.countItems.push({
        x: startX + col * stepX,
        y: rows === 1 ? 316 : 248 + row * 130,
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
      gravityY: 1.75,
      particles: this.app.particles,
      bounds: { left: 30, top: 88, right: LOGICAL_W - 30, bottom: 636 },
    });

    const floor = Matter.Bodies.rectangle(LOGICAL_W / 2, 664, LOGICAL_W + 400, 56, {
      isStatic: true,
      restitution: 0.02,
      friction: 0.92,
      frictionStatic: 1.0,
    });
    this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });

    const plankPart = Matter.Bodies.rectangle(640, 395, 580, 22);
    const leftStopPart = Matter.Bodies.rectangle(356, 365, 14, 48);
    const rightStopPart = Matter.Bodies.rectangle(924, 365, 14, 48);
    this.plankBody = Matter.Body.create({
      parts: [plankPart, leftStopPart, rightStopPart],
      friction: 0.95,
      frictionStatic: 1.0,
      frictionAir: 0.06,
      density: 0.003,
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

    const leftTarget = Matter.Bodies.rectangle(430, 338, 86, 86, {
      density: 0.0032 * this.balanceTask.target,
      friction: 0.95,
      frictionStatic: 1.0,
      restitution: 0.02,
    });
    this.sandbox.addBody(leftTarget, {
      kind: 'targetCrate',
      material: 'wood',
      draggable: false,
      label: String(this.balanceTask.target),
      color: '#F26B5B',
    });

    const wColors = ['#FFD166', '#4ECDC4', '#6BCB77', '#5AA9E6', '#9B7EDE', '#FF9F9F'];
    const span = this.balanceTask.weights.length >= 6 ? 128 : 148;
    const startWX = LOGICAL_W / 2 - ((this.balanceTask.weights.length - 1) * span) / 2;
    this.weightBodies = [];
    this.balanceTask.weights.forEach((val, idx) => {
      const wx = startWX + idx * span;
      const body = Matter.Bodies.rectangle(wx, 594, 74, 74, {
        density: 0.0032 * val,
        friction: 0.92,
        frictionStatic: 0.98,
        restitution: 0.04,
        frictionAir: 0.04,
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
    this.addCounted.clear();
    this.addCountCursor = 0;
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
    this.crocFacing = 'center';
    this.crocChomp = 0;
    this.crocEqualCrown = false;
    this.crocTickleTimer = 0;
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
    if (this.wrongShakeTimer > 0) this.wrongShakeTimer = Math.max(0, this.wrongShakeTimer - dt * 2.5);
    if (this.balloonSurpriseTimer > 0) this.balloonSurpriseTimer = Math.max(0, this.balloonSurpriseTimer - dt);
    if (this.crocTickleTimer > 0) this.crocTickleTimer = Math.max(0, this.crocTickleTimer - dt * 2);
    if (this.crocChomp > 0) {
      this.crocChomp = Math.max(0, this.crocChomp - dt * 1.4);
    }

    if (this.mode === 'balance' && this.sandbox) {
      this.sandbox.step(dt);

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

      const diff = sumRight - this.balanceTask.target;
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
          soundEngine.playPartyHorn();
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
    fillFullBackdrop(ctx, '#DCF5EA', '#FAF3E3', '#EEF8F2');
    this.renderModeBar(ctx);

    if (this.mode === 'count') this.renderCountMode(ctx, time);
    else if (this.mode === 'balance') this.renderBalanceMode(ctx);
    else if (this.mode === 'addsub') this.renderAddSubMode(ctx, time);
    else this.renderCompareMode(ctx, time);
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{ id: MathMode; label: string; icon: 'abacus' | 'scale' | 'balloon_math' | 'croc_icon' }> = [
      { id: 'count', label: 'Đếm Đồ Chơi', icon: 'abacus' },
      { id: 'balance', label: 'Cân Thăng Bằng', icon: 'scale' },
      { id: 'addsub', label: 'Cộng & Trừ', icon: 'balloon_math' },
      { id: 'compare', label: 'So Sánh', icon: 'croc_icon' },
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

  private renderCountMode(ctx: CanvasRenderingContext2D, time: number): void {
    // Montessori wooden felt-lined tray
    drawRoundedCard(ctx, 166, 118, 948, 350, 34, '#D9A76A', INK, 7);
    drawRoundedCard(ctx, 180, 132, 920, 322, 24, '#FFFDF7', '#B57D40', 0);

    // Live numbered Montessori bead counter bar along top of tray
    const total = this.countTask.count;
    const beadGap = Math.min(44, 620 / Math.max(1, total));
    const beadStartX = 640 - ((total - 1) * beadGap) / 2;
    ctx.save();
    ctx.strokeStyle = '#B57D40';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(beadStartX - 24, 152);
    ctx.lineTo(beadStartX + (total - 1) * beadGap + 24, 152);
    ctx.stroke();
    for (let i = 0; i < total; i++) {
      const lit = i < this.countedSoFar;
      ctx.fillStyle = radialShade(ctx, beadStartX + i * beadGap - 3, 148, 12, lit ? '#F26B5B' : '#E2D4BC', 20, -20);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(beadStartX + i * beadGap, 152, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (lit) {
        drawCrispText(ctx, String(i + 1), beadStartX + i * beadGap, 153, {
          size: 12,
          font: FONT_DISPLAY,
          color: '#FFFDF7',
        });
      }
    }
    ctx.restore();

    // Creative Toy Switcher button in top-right of tray!
    drawRoundedCard(ctx, 972, 138, 114, 36, 14, '#7BDFF2', INK, 2.5);
    drawCrispText(ctx, 'Đổi đồ', 1029, 157, { size: 14.5, font: FONT_DISPLAY, color: INK });

    this.countItems.forEach((it) => {
      const hop = -Math.sin(it.bounce * Math.PI) * 26;
      const y = it.y + hop;
      if (this.countTask.itemKind === 'car') {
        drawDumpTruck(ctx, it.x, y, 0.78, it.order > 0, time, it.order > 0 ? 0.35 : 0);
      } else if (this.countTask.itemKind === 'dino') {
        drawTRex(ctx, it.x, y, 0.88, it.order > 0 ? '#4ECDC4' : '#6BCB77', it.order > 0, time);
      } else if (this.countTask.itemKind === 'star') {
        ctx.save();
        ctx.translate(it.x, y);
        drawStarPath(ctx, 36);
        ctx.fillStyle = radialShade(ctx, -6, -6, 36, it.order > 0 ? '#FF9F1C' : '#FFD166', 26, -24);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(it.x, y);
        ctx.fillStyle = radialShade(ctx, -8, -8, 32, it.order > 0 ? '#4ECDC4' : '#F26B5B', 26, -24);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-11, -11, 8, 5, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (it.order > 0) {
        // Golden mini crown on every counted toy!
        drawFunnyHat(ctx, 'crown', it.x, y - 34, 0.56, time);
        ctx.save();
        ctx.fillStyle = '#E63946';
        ctx.strokeStyle = '#FFF9EE';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(it.x, y - 62, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawCrispText(ctx, String(it.order), it.x, y - 61, {
          size: 17,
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
      const wiggleX =
        this.wrongShakeIdx === i && this.wrongShakeTimer > 0
          ? Math.sin(time * 42) * 8 * this.wrongShakeTimer
          : 0;
      const bx = startX + i * countSpan + wiggleX;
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
    const isLevel = this.rightSum === this.balanceTask.target && Math.abs(this.plankBody.angle) < 0.08;

    // Ornate arched brass dial gauge behind fulcrum
    ctx.save();
    ctx.beginPath();
    ctx.arc(640, 395, 86, Math.PI * 1.15, Math.PI * 1.85);
    ctx.strokeStyle = '#D9A76A';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(640, 395, 86, Math.PI * 1.44, Math.PI * 1.56);
    ctx.strokeStyle = '#6BCB77';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();

    // Golden balance glow when level
    if (isLevel) {
      const glow = ctx.createRadialGradient(640, 395, 10, 640, 395, 160);
      glow.addColorStop(0, 'rgba(107, 203, 119, 0.36)');
      glow.addColorStop(1, 'rgba(107, 203, 119, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(640, 395, 160, 0, Math.PI * 2);
      ctx.fill();
    }

    // Walnut plinth + brass triangle stand
    ctx.save();
    drawRoundedCard(ctx, 560, 504, 160, 22, 8, '#8D5B32', INK, 3);
    ctx.fillStyle = verticalGrad(ctx, 395, 508, '#B57D40', 22, -24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(640, 395);
    ctx.lineTo(590, 508);
    ctx.lineTo(690, 508);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = radialShade(ctx, 637, 392, 12, '#FFD166', 28, -22);
    ctx.beginPath();
    ctx.arc(640, 395, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Balance pointer needle + Balancing Rubber Duck mascot at tip!
    ctx.save();
    ctx.translate(640, 395);
    ctx.rotate(this.plankBody.angle * 1.4);
    ctx.strokeStyle = isLevel ? '#2A9D8F' : '#F26B5B';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -78);
    ctx.stroke();
    ctx.fillStyle = isLevel ? '#6BCB77' : '#FFD166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little duck tries hard to balance on top of the dial needle!
    const tiltPanic = Math.abs(this.plankBody.angle) > 0.1;
    drawRubberDuck(ctx, 0, -90, 0.72, tiltPanic ? 0.3 : 0);
    if (isLevel) {
      drawFunnyHat(ctx, 'crown', 6, -110, 0.56, 0);
    } else if (tiltPanic) {
      drawCrispText(ctx, 'ỐI!', 26, -108, { size: 15, font: FONT_DISPLAY, color: '#E63946' });
    }
    ctx.restore();

    // Left Target Goal Pill ("Cần: X") cleanly above left pan
    drawRoundedCard(ctx, 310, 132, 180, 46, 18, '#FFE5E5', '#E63946', 3);
    drawCrispText(ctx, `Cần: ${this.balanceTask.target}`, 400, 156, {
      size: 21,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B52B27',
    });

    // Live Equation Pill cleanly above right pan
    const eqText = isLevel
      ? 'CÂN BẰNG! ★'
      : this.rightValues.length > 0
        ? `${this.rightValues.join(' + ')} = ${this.rightSum}`
        : 'Đặt cân vào đây';
    drawRoundedCard(
      ctx,
      735,
      132,
      230,
      46,
      18,
      isLevel ? '#D8F3DC' : '#FFFDF9',
      isLevel ? '#2A9D8F' : INK,
      3
    );
    drawCrispText(ctx, eqText, 850, 156, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: isLevel ? '#1B4332' : INK,
    });

    // Plank beam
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

    fillFullGround(ctx, 636, '#E8C594', INK);

    // Organized Wooden Weight Tray with faint slot outlines!
    const wCount = this.balanceTask.weights.length;
    const span = wCount >= 6 ? 128 : 148;
    const trayW = wCount * span + 44;
    const trayX = LOGICAL_W / 2 - trayW / 2;
    drawRoundedCard(ctx, trayX, 548, trayW, 88, 20, '#D9A76A', INK, 4);
    const startWX = LOGICAL_W / 2 - ((wCount - 1) * span) / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(108, 74, 44, 0.35)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    for (let i = 0; i < wCount; i++) {
      roundRectPath(ctx, startWX + i * span - 40, 554, 80, 78, 14);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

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
          const val = Number(meta.data?.value ?? 1);
          const onRightPan = b.position.x > 650 && b.position.x < 940 && b.position.y < 465;
          ctx.save();
          ctx.translate(b.position.x, b.position.y);
          ctx.rotate(b.angle);
          drawWoodBlock(ctx, 74, 74, meta.color ?? '#FFD166', undefined, 14);
          if (onRightPan) {
            // Happy eyes when resting on the balance beam!
            ctx.fillStyle = INK;
            ctx.beginPath();
            ctx.arc(-20, -20, 2.8, 0, Math.PI * 2);
            ctx.arc(20, -20, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
          drawCrispText(ctx, String(val), 0, -9, {
            size: 32,
            weight: 800,
            font: FONT_DISPLAY,
            color: INK,
          });
          // Tactile counting dots engraved beneath numeral!
          const dotSpan = 10;
          const dx0 = -((val - 1) * dotSpan) / 2;
          ctx.fillStyle = INK;
          for (let i = 0; i < Math.min(5, val); i++) {
            ctx.beginPath();
            ctx.arc(dx0 + i * dotSpan, 18, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    }
  }

  private renderAddSubMode(ctx: CanvasRenderingContext2D, time: number): void {
    const t = this.addSubTask;
    drawRoundedCard(ctx, 166, 122, 948, 352, 32, '#D9A76A', INK, 7);
    drawRoundedCard(ctx, 180, 134, 920, 328, 24, '#FFFDF9', '#B57D40', 0);

    drawCrispText(ctx, `${t.a}  ${t.op === '+' ? '+' : '−'}  ${t.b}  =  ?`, LOGICAL_W / 2, 180, {
      size: 46,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    if (t.op === '+') {
      // Two color-coded visual bays for clear concrete addition!
      const totalShown = t.a + t.b;
      const twoRows = totalShown > 8;
      const rowCols = Math.min(totalShown, 8);
      const startX = LOGICAL_W / 2 - ((rowCols - 1) * 95) / 2;
      for (let i = 0; i < totalShown; i++) {
        const x = startX + (i % 8) * 95;
        const y = twoRows ? 256 + Math.floor(i / 8) * 96 : 292;
        const isGroupB = i >= t.a;
        const countBadge = this.addCounted.get(i);
        ctx.save();
        ctx.fillStyle = isGroupB ? 'rgba(90,169,230,0.18)' : 'rgba(255,183,3,0.22)';
        roundRectPath(ctx, x - 44, y - 40, 88, 78, 16);
        ctx.fill();
        ctx.restore();
        drawDumpTruck(ctx, x, y, 0.56, isGroupB, time, countBadge ? 0.35 : 0);
        if (countBadge) {
          ctx.save();
          ctx.fillStyle = '#E63946';
          ctx.strokeStyle = '#FFF9EE';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(x, y - 34, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          drawCrispText(ctx, String(countBadge), x, y - 33, {
            size: 15,
            font: FONT_DISPLAY,
            color: '#FFF9EE',
          });
          ctx.restore();
        }
      }
      if (!twoRows && t.a > 0 && t.b > 0) {
        const splitX = startX + (t.a - 0.5) * 95;
        ctx.save();
        ctx.fillStyle = '#FFD166';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(splitX, 292, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawCrispText(ctx, '+', splitX, 293, { size: 22, font: FONT_DISPLAY, color: INK });
        ctx.restore();
      }
      drawCrispText(ctx, 'Chạm từng xe để đếm gộp nha!', LOGICAL_W / 2, 438, {
        size: 16,
        weight: 800,
        font: FONT_BODY,
        color: '#2A9D8F',
      });
    } else {
      // Balloon Subtraction with festive string bar!
      const totalShown = t.a;
      const bStartX = LOGICAL_W / 2 - ((Math.min(totalShown, 8) - 1) * 95) / 2;
      ctx.save();
      ctx.strokeStyle = '#B57D40';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bStartX - 36, 336);
      ctx.lineTo(bStartX + (Math.min(totalShown, 8) - 1) * 95 + 36, 336);
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < totalShown; i++) {
        const x = bStartX + (i % 8) * 95;
        const y = 278 + Math.floor(i / 8) * 95;
        const popped = this.poppedBalloons.has(i);
        const hintFade = i >= t.a - t.b && !popped;
        ctx.save();
        ctx.translate(x, y + (popped ? 0 : Math.sin(time * 3 + i) * 4));
        if (!popped) {
          ctx.fillStyle = radialShade(ctx, -6, -8, 28, hintFade ? '#FFB703' : i % 2 === 0 ? '#F26B5B' : '#5AA9E6', 28, -22);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 23, 29, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.58)';
          ctx.beginPath();
          ctx.ellipse(-7, -10, 5, 9, -0.3, 0, Math.PI * 2);
          ctx.fill();
          // Silly cartoon face on every balloon (surprised O_O when neighbor pops!)
          ctx.fillStyle = INK;
          if (this.balloonSurpriseTimer > 0) {
            ctx.beginPath();
            ctx.arc(-7, 2, 3.2, 0, Math.PI * 2);
            ctx.arc(7, 2, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 12, 4, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(-7, 2, 2.4, 0, Math.PI * 2);
            ctx.arc(7, 2, 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 6, 6, 0.1 * Math.PI, 0.9 * Math.PI);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(0, 29);
          ctx.quadraticCurveTo(5, 44, 0, 56);
          ctx.stroke();
          if (hintFade) {
            ctx.strokeStyle = '#E63946';
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, 32, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else {
          ctx.strokeStyle = '#A69686';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(0, 36);
          ctx.lineTo(0, 58);
          ctx.moveTo(-8, -8);
          ctx.lineTo(8, 8);
          ctx.moveTo(8, -8);
          ctx.lineTo(-8, 8);
          ctx.stroke();
        }
        ctx.restore();
      }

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
    // Blue pond backdrop behind central baby crocodile with gentle ripple rings
    ctx.save();
    ctx.fillStyle = radialShade(ctx, 640, 310, 118, '#B8F2E6', 22, -18);
    ctx.strokeStyle = 'rgba(42,157,143,0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(640, 315, 118, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const rip = (time * 0.45) % 1;
    ctx.globalAlpha = (1 - rip) * 0.45;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(640, 336, 56 + rip * 42, 22 + rip * 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawRoundedCard(ctx, 116, 134, 404, 320, 28, '#FFFDF9', INK, 6);
    drawRoundedCard(ctx, 760, 134, 404, 320, 28, '#FFFDF9', INK, 6);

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
        ctx.fillStyle = radialShade(ctx, -4, -4, starR, '#FFB703', 28, -22);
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

    drawTrayStars(318, this.compareTask.left);
    drawTrayStars(962, this.compareTask.right);

    drawCrispText(ctx, String(this.compareTask.left), 318, 424, {
      size: 36,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    drawCrispText(ctx, String(this.compareTask.right), 962, 424, {
      size: 36,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Animated full-body Baby Crocodile in center pond (ticklish + lunges slightly!)
    const lungeX = this.crocFacing === 'left' ? -18 : this.crocFacing === 'right' ? 18 : 0;
    const tickleWobble = this.crocTickleTimer > 0 ? Math.sin(time * 36) * 8 : 0;
    drawCrocodile(ctx, 640 + lungeX + tickleWobble, 304, 1.15, this.crocFacing, this.crocChomp, time);
    if (this.crocEqualCrown) {
      drawFunnyHat(ctx, 'crown', 640, 250, 0.85, time);
    }

    const ops: Array<{ op: '>' | '<' | '='; hint: string }> = [
      { op: '>', hint: 'Trái nhiều' },
      { op: '=', hint: 'Bằng nhau' },
      { op: '<', hint: 'Phải nhiều' },
    ];
    ops.forEach((item, idx) => {
      const bx = 425 + idx * 150;
      drawRoundedCard(ctx, bx, 502, 128, 106, 24, '#FFD166', INK, 6);
      if (item.op !== '=') {
        ctx.save();
        ctx.translate(bx + 64, 542);
        if (item.op === '<') ctx.scale(-1, 1);
        ctx.fillStyle = verticalGrad(ctx, -24, 24, '#52B788', 22, -22);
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
        ctx.fillStyle = '#FFFDF7';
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
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 12 && ev.y <= 76) {
      const ids: MathMode[] = ['count', 'balance', 'addsub', 'compare'];
      for (let i = 0; i < 4; i++) {
        const bx = 104 + i * 218;
        if (ev.x >= bx && ev.x <= bx + 206) {
          soundEngine.playPop();
          this.switchMode(ids[i], true);
          return;
        }
      }
    }

    if (this.mode === 'count') {
      // Switch toy kind button ("Đổi đồ")
      if (ev.x >= 972 && ev.x <= 1086 && ev.y >= 138 && ev.y <= 174) {
        const order: CountTask['itemKind'][] = ['car', 'dino', 'star', 'ball'];
        const nextIdx = (order.indexOf(this.countTask.itemKind) + 1) % order.length;
        const labels: Record<CountTask['itemKind'], string> = {
          car: 'chiếc ô tô',
          dino: 'bạn khủng long',
          star: 'ngôi sao',
          ball: 'quả bóng',
        };
        this.countTask.itemKind = order[nextIdx];
        this.countTask.itemLabel = labels[order[nextIdx]];
        soundEngine.playPop(1.3);
        this.app.particles.burstStars(1029, 156, 8);
        return;
      }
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
            this.wrongShakeIdx = i;
            this.wrongShakeTimer = 1;
            soundEngine.playBoing();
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
      if (this.addSubTask.op === '+') {
        const totalShown = this.addSubTask.a + this.addSubTask.b;
        const twoRows = totalShown > 8;
        const startX = LOGICAL_W / 2 - ((Math.min(totalShown, 8) - 1) * 95) / 2;
        for (let i = 0; i < totalShown; i++) {
          const x = startX + (i % 8) * 95;
          const y = twoRows ? 256 + Math.floor(i / 8) * 96 : 292;
          if (Math.hypot(ev.x - x, ev.y - y) <= 44) {
            if (!this.addCounted.has(i)) {
              this.addCountCursor += 1;
              this.addCounted.set(i, this.addCountCursor);
              soundEngine.playCarHorn();
              this.app.particles.burstStars(x, y - 22, 5);
              narration.speak(numberToVi(this.addCountCursor), {
                clipId: `num_${this.addCountCursor}`,
                priority: 'chatter',
              });
            }
            return;
          }
        }
      } else {
        const totalShown = this.addSubTask.a;
        const bStartX = LOGICAL_W / 2 - ((Math.min(totalShown, 8) - 1) * 95) / 2;
        for (let i = 0; i < totalShown; i++) {
          if (this.poppedBalloons.has(i)) continue;
          const x = bStartX + (i % 8) * 95;
          const y = 278 + Math.floor(i / 8) * 95;
          if (Math.hypot(ev.x - x, ev.y - y) <= 36) {
            if (this.poppedBalloons.size < this.addSubTask.b) {
              this.poppedBalloons.add(i);
              this.balloonSurpriseTimer = 1.6;
              soundEngine.playBoing();
              this.app.particles.puffDust(x, y, 10);
              this.app.particles.burstStars(x, y, 6);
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
            this.app.particles.burstConfetti(bx + 64, 502, 22);
            void narration.celebrate('Đúng rồi! Thông minh quá!', 'math_good');
            window.setTimeout(() => {
              if (this.mode === 'addsub' && this.app.getCurrentSceneId() === 'math') {
                this.newAddSubTask();
              }
            }, 1900);
          } else {
            void narration.encourage('Thử lại nha con!');
          }
        }
      });
      return;
    }

    // Tickle the Baby Crocodile directly!
    if (Math.hypot(ev.x - 640, ev.y - 304) <= 68) {
      this.crocTickleTimer = 1;
      soundEngine.playGiggle();
      this.app.particles.burstStars(640, 270, 8);
      this.app.particles.emitFloatingText(640, 240, 'HIHI!', '#FFD166');
      return;
    }

    const ops: Array<'>' | '=' | '<'> = ['>', '=', '<'];
    ops.forEach((op, idx) => {
      const bx = 425 + idx * 150;
      if (ev.x >= bx && ev.x <= bx + 128 && ev.y >= 502 && ev.y <= 608) {
        if (op === this.compareTask.answer) {
          this.crocFacing = op === '>' ? 'left' : op === '<' ? 'right' : 'center';
          this.crocChomp = 1;
          this.crocEqualCrown = op === '=';
          soundEngine.playCrunch();
          if (op === '=') soundEngine.playPartyHorn();
          store.addStars('math', 1);
          this.app.particles.burstConfetti(640, 290, 24);
          this.app.particles.burstHearts(640, 250, 8);
          void narration.celebrate('Đúng rồi! Cá sấu thích bên nhiều hơn!', 'math_good');
          window.setTimeout(() => {
            if (this.mode === 'compare' && this.app.getCurrentSceneId() === 'math') {
              this.newCompareTask();
            }
          }, 2100);
        } else {
          soundEngine.playBoing();
          void narration.encourage('Thử lại nha con!');
        }
      }
    });
  }

  onPointerMove(ev: PointerEventData): void {
    this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.sandbox?.endDrag(ev.id);
  }
}
