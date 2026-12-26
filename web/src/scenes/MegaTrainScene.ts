import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawMontessoriCharacter,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import {
  TRAIN_CAR_POOL,
  TrainCarKind,
  TrainState,
  addTrainCar,
  boardPassenger,
  createTrainState,
  findNearestTrackProgress,
  getTrainPositions,
  removeTrainCar,
  sampleTrackSpline,
  stepTrainState,
  triggerWaterSpray,
} from '../toys/megaTrainLogic';

export class MegaTrainScene implements Scene {
  id: SceneId = 'train';
  title = 'Tàu Hỏa & Thị Trấn Gỗ';

  private app!: GameApp;
  private state: TrainState = createTrainState();
  private smokeTimer = 0;

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('town', 1);
    if (!app.hasSeenScene('train')) {
      app.markSceneSeen('train');
      narration.speak(
        'Tàu hỏa thị trấn gỗ! Con ghép thêm toa, kéo còi rồi cho tàu lăn bánh nha!',
        { clipId: 'pok_toy_train', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.state.manualDragging = false;
  }

  getRepeatInstruction(): string {
    return 'Tàu hỏa thị trấn gỗ! Con ghép thêm toa, kéo còi rồi cho tàu lăn bánh nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_train';
  }

  update(dt: number): void {
    const res = stepTrainState(this.state, dt);
    if (res.passedWash) {
      soundEngine.playWashFoam();
      const washPt = sampleTrackSpline(0.62);
      for (let i = 0; i < 6; i++) {
        this.app.particles.spawn({
          x: washPt.x + (Math.random() - 0.5) * 40,
          y: washPt.y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 50,
          vy: -40 - Math.random() * 50,
          size: 11,
          color: '#FFFFFF',
          kind: 'bubble',
          maxLife: 0.9,
          gravity: -15,
        });
      }
    }

    const head = sampleTrackSpline(this.state.progress);
    if (this.state.speedSetting > 0 || this.state.whistleTimer > 0) {
      this.smokeTimer += dt;
      if (this.smokeTimer > (this.state.whistleTimer > 0 ? 0.08 : 0.28)) {
        this.smokeTimer = 0;
        this.app.particles.emitSmoke(head.x, head.y - 26);
      }
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Speed lever buttons bottom-left (x=152..424, y=626..678)
    const speeds: Array<0 | 1 | 2> = [0, 1, 2];
    for (let i = 0; i < 3; i++) {
      const bx = 148 + i * 94;
      if (ev.x >= bx && ev.x <= bx + 84 && ev.y >= 626 && ev.y <= 678) {
        this.state.speedSetting = speeds[i];
        soundEngine.playToggleClick(speeds[i] > 0);
        return;
      }
    }

    // 2. Whistle cord pull (x=446..540, y=626..678)
    if (ev.x >= 446 && ev.x <= 548 && ev.y >= 626 && ev.y <= 678) {
      this.state.whistleTimer = 0.9;
      soundEngine.playTrainWhistle();
      const head = sampleTrackSpline(this.state.progress);
      this.app.particles.emitRipple(head.x, head.y, '#F2C14E');
      return;
    }

    // 3. Add train car buttons bottom-right
    for (let i = 0; i < TRAIN_CAR_POOL.length; i++) {
      const cx = 610 + i * 114;
      if (ev.x >= cx && ev.x <= cx + 104 && ev.y >= 626 && ev.y <= 678) {
        if (addTrainCar(this.state, TRAIN_CAR_POOL[i].kind)) {
          soundEngine.playSnap();
        } else {
          soundEngine.playGentleTryAgain();
        }
        return;
      }
    }
    if (ev.x >= 1076 && ev.x <= 1168 && ev.y >= 626 && ev.y <= 678) {
      if (removeTrainCar(this.state)) {
        soundEngine.playPop(0.85);
      }
      return;
    }

    // 4. Waiting passengers at station (bottom-center of village)
    const waitingPositions: Array<[number, number]> = [
      [582, 488],
      [636, 488],
      [690, 488],
    ];
    for (let i = 0; i < this.state.passengersWaiting.length; i++) {
      const [px, py] = waitingPositions[i] ?? waitingPositions[0];
      if (Math.hypot(ev.x - px, ev.y - py) <= 32) {
        const who = this.state.passengersWaiting[i];
        if (boardPassenger(this.state, who)) {
          soundEngine.playPop(1.25);
          this.app.particles.emitRipple(px, py, '#81B29A');
        }
        return;
      }
    }

    // 5. Railroad crossing gate toggle
    if (Math.hypot(ev.x - 946, ev.y - 246) <= 52) {
      this.state.crossingDown = !this.state.crossingDown;
      soundEngine.playBellChime(this.state.crossingDown ? 2 : 5, 0.2);
      return;
    }

    // 6. Windmill spin impulse
    if (Math.hypot(ev.x - 352, ev.y - 344) <= 66) {
      this.state.windmillVel = Math.min(10, this.state.windmillVel + 4.5);
      soundEngine.playBrushSand();
      return;
    }

    // 7. Garden & Water tower / Campfire spray
    if (Math.hypot(ev.x - 636, ev.y - 332) <= 70 || Math.hypot(ev.x - 516, ev.y - 338) <= 54) {
      triggerWaterSpray(this.state);
      soundEngine.playSplash();
      for (let i = 0; i < 8; i++) {
        this.app.particles.emitWater(600, 326, (Math.random() - 0.5) * 140, -90 - Math.random() * 60);
      }
      return;
    }

    // 8. Duck in river pond
    if (Math.hypot(ev.x - 842, ev.y - 396) <= 44) {
      soundEngine.playSqueakDuck();
      this.app.particles.emitRipple(842, 396, '#6D9DC5');
      return;
    }

    // 9. Grab locomotive directly to push along spline
    const head = sampleTrackSpline(this.state.progress);
    if (Math.hypot(ev.x - head.x, ev.y - head.y) <= 58) {
      this.state.manualDragging = true;
      soundEngine.playWoodClack(0.5, 1.1);
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (!this.state.manualDragging) return;
    this.state.progress = findNearestTrackProgress(ev.x, ev.y);
  }

  onPointerUp(): void {
    this.state.manualDragging = false;
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    fillLinenBackdrop(ctx, b, 'morning');

    // Green felt village table mat
    drawWoodPanel(ctx, 98, 92, 1084, 518, 36, {
      fill: POK_PALETTE.walnut,
      shadowOffset: 8,
      borderWidth: 3.6,
    });
    ctx.save();
    ctx.fillStyle = '#D7E0C4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, 118, 112, 1044, 478, 28);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    this.drawRiverAndPond(ctx, time);
    this.drawTrack(ctx);
    this.drawVillageProps(ctx, time);
    this.drawTrainCars(ctx, time);
    this.drawCarWashArch(ctx, time);
    this.drawControlsBar(ctx);
  }

  private drawRiverAndPond(ctx: CanvasRenderingContext2D, time: number): void {
    ctx.save();
    ctx.fillStyle = '#A6CADF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(846, 392, 118, 62, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Little wooden sailboat & squeaky duck
    const bob = Math.sin(time * 2.2) * 3;
    ctx.fillStyle = POK_PALETTE.ochre;
    ctx.beginPath();
    ctx.ellipse(842, 396 + bob, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(850, 386 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawTrack(ctx: CanvasRenderingContext2D): void {
    const steps = 120;
    // Sleepers
    ctx.save();
    ctx.strokeStyle = POK_PALETTE.walnutDeep;
    ctx.lineWidth = 7;
    for (let i = 0; i < steps; i += 2) {
      const p = sampleTrackSpline(i / steps);
      const nx = -Math.sin(p.angle) * 20;
      const ny = Math.cos(p.angle) * 20;
      ctx.beginPath();
      ctx.moveTo(p.x - nx, p.y - ny);
      ctx.lineTo(p.x + nx, p.y + ny);
      ctx.stroke();
    }

    // Beechwood twin rails
    for (const offset of [-11, 11]) {
      ctx.strokeStyle = POK_PALETTE.woodLight;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const p = sampleTrackSpline(i / steps);
        const rx = p.x - Math.sin(p.angle) * offset;
        const ry = p.y + Math.cos(p.angle) * offset;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(60,49,43,0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawVillageProps(ctx: CanvasRenderingContext2D, time: number): void {
    // 1. Windmill hill on left
    ctx.save();
    drawWoodPanel(ctx, 326, 328, 52, 86, 12, { fill: POK_PALETTE.paper, shadowOffset: 3, borderWidth: 2.6 });
    ctx.translate(352, 344);
    ctx.rotate(this.state.windmillAngle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      drawWoodPanel(ctx, -7, -56, 14, 52, 5, { fill: POK_PALETTE.terracotta, shadowOffset: 0, borderWidth: 2 });
    }
    ctx.fillStyle = POK_PALETTE.ochre;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Central Water Garden & Blooming Flowers
    const bloom = this.state.flowerBloom;
    for (let i = 0; i < 5; i++) {
      const fx = 556 + i * 38;
      const fy = 336 + (i % 2) * 18;
      const r = 6 + bloom * 10;
      ctx.fillStyle = i % 2 === 0 ? POK_PALETTE.rose : POK_PALETTE.ochre;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Campfire beside garden (extinguishable by water spray!)
    if (this.state.campfireLit) {
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(498, 356);
      ctx.quadraticCurveTo(516, 310 + Math.sin(time * 8) * 5, 534, 356);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    drawCrispText(ctx, this.state.campfireLit ? 'Chạm xịt nước' : 'Hoa nở rồi!', 622, 296, {
      size: 13,
      weight: 800,
      color: POK_PALETTE.inkSoft,
    });

    // 3. Station platform & waiting passengers
    drawWoodPanel(ctx, 540, 444, 192, 68, 12, { fill: POK_PALETTE.woodLight, shadowOffset: 3, borderWidth: 2.6 });
    drawCrispText(ctx, 'Nhà Ga', 636, 460, { size: 13, weight: 800, color: POK_PALETTE.ink });
    const waitPos: Array<[number, number]> = [
      [582, 488],
      [636, 488],
      [690, 488],
    ];
    this.state.passengersWaiting.forEach((p, idx) => {
      const [px, py] = waitPos[idx] ?? waitPos[0];
      drawMontessoriCharacter(ctx, p, px, py, 44, { time, happy: true });
    });

    // 4. Crossing Gate
    ctx.save();
    ctx.translate(946, 246);
    drawWoodPanel(ctx, -10, -28, 20, 54, 6, { fill: POK_PALETTE.woodDark, shadowOffset: 2, borderWidth: 2.2 });
    ctx.rotate(this.state.crossingAngle * 1.45);
    drawWoodPanel(ctx, -78, -8, 86, 16, 5, {
      fill: this.state.crossingDown ? POK_PALETTE.terracotta : POK_PALETTE.paper,
      shadowOffset: 1,
      borderWidth: 2.2,
    });
    ctx.restore();
  }

  private drawCarWashArch(ctx: CanvasRenderingContext2D, time: number): void {
    const pt = sampleTrackSpline(0.62);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    drawWoodPanel(ctx, -44, -62, 88, 24, 10, {
      fill: POK_PALETTE.slateBlue,
      shadowOffset: 3,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, 'Rửa xe', 0, -50, { size: 13, weight: 800, color: '#FFFDF7' });
    // Spinning fabric brushes
    for (const bx of [-34, 34]) {
      ctx.save();
      ctx.translate(bx, -22);
      ctx.rotate(time * (this.state.washActive > 0.1 ? 8 : 1.5));
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawTrainCars(ctx: CanvasRenderingContext2D, time: number): void {
    const units = getTrainPositions(this.state);
    // Draw rear-to-front so loco renders on top nicely
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i];
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.rotate(u.angle);
      if (u.kind === 'loco') {
        drawWoodPanel(ctx, -34, -20, 68, 40, 10, {
          fill: POK_PALETTE.terracotta,
          shadowOffset: 3,
          borderWidth: 2.8,
        });
        ctx.fillStyle = POK_PALETTE.walnutDeep;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(16, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = POK_PALETTE.ochre;
        ctx.beginPath();
        ctx.arc(-14, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const spec = TRAIN_CAR_POOL.find((c) => c.kind === u.kind) ?? TRAIN_CAR_POOL[0];
        drawWoodPanel(ctx, -28, -17, 56, 34, 8, {
          fill: spec.color,
          shadowOffset: 2,
          borderWidth: 2.5,
        });
        if (u.kind === 'passenger' && this.state.passengersOnBoard.length > 0) {
          const pax = this.state.passengersOnBoard[i % this.state.passengersOnBoard.length];
          drawMontessoriCharacter(ctx, pax, 0, -2, 28, { time, happy: true });
        } else if (u.kind === 'timber') {
          ctx.fillStyle = POK_PALETTE.woodLight;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          roundRectPath(ctx, -20, -9, 40, 7, 3);
          ctx.fill();
          ctx.stroke();
          roundRectPath(ctx, -20, 2, 40, 7, 3);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawControlsBar(ctx: CanvasRenderingContext2D): void {
    const labels = ['Dừng', 'Chậm', 'Vừa'];
    labels.forEach((lbl, i) => {
      const bx = 148 + i * 94;
      const active = this.state.speedSetting === i;
      drawWoodPanel(ctx, bx, 626, 84, 48, 14, {
        fill: active ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
        shadowOffset: active ? 2 : 3,
        borderWidth: 2.6,
      });
      drawCrispText(ctx, lbl, bx + 42, 650, { size: 16, weight: 800, font: FONT_DISPLAY, color: INK });
    });

    drawWoodPanel(ctx, 446, 626, 102, 48, 14, {
      fill: POK_PALETTE.terracotta,
      shadowOffset: 3,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, 'Còi tàu', 497, 650, { size: 16, weight: 800, font: FONT_DISPLAY, color: '#FFFDF7' });

    TRAIN_CAR_POOL.forEach((car: { kind: TrainCarKind; label: string; color: string }, i) => {
      const cx = 610 + i * 114;
      drawWoodPanel(ctx, cx, 626, 104, 48, 14, { fill: car.color, shadowOffset: 3, borderWidth: 2.4 });
      drawCrispText(ctx, `+ ${car.label.replace('Toa ', '')}`, cx + 52, 650, {
        size: 14,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
      });
    });

    drawWoodPanel(ctx, 1076, 626, 92, 48, 14, {
      fill: POK_PALETTE.feltRose,
      shadowOffset: 3,
      borderWidth: 2.4,
    });
    drawCrispText(ctx, '- Bớt', 1122, 650, { size: 15, weight: 800, font: FONT_DISPLAY, color: INK });
  }
}
