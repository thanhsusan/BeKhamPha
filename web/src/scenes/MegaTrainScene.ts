import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawContactShadow,
  drawGlossySphere,
  drawMontessoriCharacter,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import { StaticLayerCache } from '../graphics/spriteCache';
import {
  CROSSING_PROGRESS,
  TRAIN_CAR_POOL,
  TrainCarKind,
  TrainState,
  addTrainCar,
  boardPassenger,
  createTrainState,
  findNearestTrackProgress,
  getTrainPositions,
  relightCampfire,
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
  private backdropCache = new StaticLayerCache();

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
    this.backdropCache.clear();
  }

  getRepeatInstruction(): string {
    return 'Tàu hỏa thị trấn gỗ! Con ghép thêm toa, kéo còi rồi cho tàu lăn bánh nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_train';
  }

  private getChimneyWorldPos(): { x: number; y: number } {
    const head = sampleTrackSpline(this.state.progress);
    const localX = 18;
    const localY = -4;
    return {
      x: head.x + Math.cos(head.angle) * localX - Math.sin(head.angle) * localY,
      y: head.y + Math.sin(head.angle) * localX + Math.cos(head.angle) * localY,
    };
  }

  update(dt: number): void {
    const res = stepTrainState(this.state, dt);
    if (res.passedWash) {
      soundEngine.playWashFoam();
      const washPt = sampleTrackSpline(0.62);
      this.app.particles.emitFoam(washPt.x, washPt.y - 10, 10);
    }

    if ((this.state.speedSetting > 0 && !this.state.waitingAtCrossing) || this.state.whistleTimer > 0) {
      this.smokeTimer += dt;
      if (this.smokeTimer > (this.state.whistleTimer > 0 ? 0.08 : 0.28)) {
        this.smokeTimer = 0;
        const ch = this.getChimneyWorldPos();
        this.app.particles.emitSteam(ch.x, ch.y, 1);
      }
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Speed lever buttons
    const speeds: Array<0 | 1 | 2> = [0, 1, 2];
    for (let i = 0; i < 3; i++) {
      const bx = 148 + i * 94;
      if (ev.x >= bx && ev.x <= bx + 84 && ev.y >= 624 && ev.y <= 676) {
        this.state.speedSetting = speeds[i];
        soundEngine.playToggleClick(speeds[i] > 0);
        return;
      }
    }

    // 2. Whistle cord pull
    if (ev.x >= 446 && ev.x <= 548 && ev.y >= 624 && ev.y <= 676) {
      this.state.whistleTimer = 0.9;
      soundEngine.playTrainWhistle();
      const ch = this.getChimneyWorldPos();
      this.app.particles.emitSteam(ch.x, ch.y, 3);
      return;
    }

    // 3. Add / remove train cars
    for (let i = 0; i < TRAIN_CAR_POOL.length; i++) {
      const cx = 610 + i * 114;
      if (ev.x >= cx && ev.x <= cx + 104 && ev.y >= 624 && ev.y <= 676) {
        if (addTrainCar(this.state, TRAIN_CAR_POOL[i].kind)) {
          soundEngine.playSnap();
        } else {
          soundEngine.playGentleTryAgain();
        }
        return;
      }
    }
    if (ev.x >= 1076 && ev.x <= 1168 && ev.y >= 624 && ev.y <= 676) {
      if (removeTrainCar(this.state)) {
        soundEngine.playPop(0.85);
      }
      return;
    }

    // 4. Waiting passengers at station
    const waitingPositions: Array<[number, number]> = [
      [584, 488],
      [638, 488],
      [692, 488],
    ];
    for (let i = 0; i < this.state.passengersWaiting.length; i++) {
      const [px, py] = waitingPositions[i] ?? waitingPositions[0];
      if (Math.hypot(ev.x - px, ev.y - py) <= 32) {
        const who = this.state.passengersWaiting[i];
        if (boardPassenger(this.state, who)) {
          soundEngine.playPop(1.25);
        }
        return;
      }
    }

    // 5. Railroad crossing gate toggle
    const crossPt = sampleTrackSpline(CROSSING_PROGRESS);
    if (Math.hypot(ev.x - crossPt.x, ev.y - crossPt.y) <= 68) {
      this.state.crossingDown = !this.state.crossingDown;
      soundEngine.playBellChime(this.state.crossingDown ? 2 : 5, 0.2);
      this.app.particles.emitChimeRing(crossPt.x, crossPt.y - 36, POK_PALETTE.ochre);
      return;
    }

    // 6. Windmill spin impulse
    if (Math.hypot(ev.x - 352, ev.y - 344) <= 68) {
      this.state.windmillVel = Math.min(10, this.state.windmillVel + 4.8);
      soundEngine.playBrushSand();
      return;
    }

    // 7. Campfire toggle (relight if put out) or water spray tower!
    if (Math.hypot(ev.x - 512, ev.y - 356) <= 42) {
      if (!this.state.campfireLit) {
        relightCampfire(this.state);
        soundEngine.playToggleClick(true);
      } else {
        triggerWaterSpray(this.state);
        soundEngine.playSplash();
        for (let i = 0; i < 9; i++) {
          this.app.particles.emitWater(520, 344, (Math.random() - 0.5) * 90, -60 - Math.random() * 50);
        }
      }
      return;
    }
    if (Math.hypot(ev.x - 636, ev.y - 322) <= 72) {
      triggerWaterSpray(this.state);
      soundEngine.playSplash();
      for (let i = 0; i < 10; i++) {
        this.app.particles.emitWater(600, 318, (Math.random() - 0.5) * 140, -80 - Math.random() * 50);
      }
      return;
    }

    // 8. Duck in river pond
    if (Math.hypot(ev.x - 842, ev.y - 394) <= 44) {
      soundEngine.playSqueakDuck();
      this.app.particles.emitRipple(842, 394, POK_PALETTE.slateBlue);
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
    this.app.drawStaticLayer(ctx, this.backdropCache, String(this.state.speedSetting), (octx) => {
      fillLinenBackdrop(octx, b, 'morning');

      // Outer walnut diorama playtable with 2.5D thickness
      drawContactShadow(octx, 640, 614, 540, 18, 0.2);
      drawWoodPanel(octx, 94, 88, 1092, 522, 36, {
        fill: POK_PALETTE.walnut,
        shadowOffset: 8,
        depth: 7,
        borderWidth: 3.6,
      });

      // Multi-layered meadow felt terrain
      const meadowG = octx.createRadialGradient(640, 330, 80, 640, 360, 560);
      meadowG.addColorStop(0, '#E2E9CF');
      meadowG.addColorStop(0.65, '#CFDBC0');
      meadowG.addColorStop(1, '#BAC9AA');
      octx.save();
      octx.fillStyle = meadowG;
      octx.strokeStyle = INK;
      octx.lineWidth = 2.6;
      roundRectPath(octx, 114, 108, 1052, 482, 28);
      octx.fill();
      octx.stroke();

      // Soft sculpted rolling hills in center
      octx.fillStyle = '#C2D2AE';
      octx.beginPath();
      octx.ellipse(356, 368, 96, 56, -0.1, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#C8D6B5';
      octx.beginPath();
      octx.ellipse(620, 344, 128, 62, 0.05, 0, Math.PI * 2);
      octx.fill();

      // Pond water base oval
      const wg = octx.createRadialGradient(846, 384, 16, 846, 392, 130);
      wg.addColorStop(0, '#B9D9EB');
      wg.addColorStop(1, '#7FB0CF');
      octx.fillStyle = wg;
      octx.strokeStyle = INK;
      octx.lineWidth = 2.2;
      octx.beginPath();
      octx.ellipse(846, 392, 122, 62, -0.08, 0, Math.PI * 2);
      octx.fill();
      octx.stroke();
      octx.restore();

      this.drawWoodenTrees(octx);
      this.drawTrack(octx);

      // Static village buildings (windmill tower, water tower tank, campfire logs, station)
      drawContactShadow(octx, 352, 418, 36, 9, 0.2);
      drawWoodPanel(octx, 326, 328, 52, 86, 12, { fill: POK_PALETTE.paper, shadowOffset: 3, depth: 3, borderWidth: 2.5 });
      drawWoodPanel(octx, 560, 294, 28, 38, 6, { fill: POK_PALETTE.slateBlue, shadowOffset: 2, depth: 2, borderWidth: 2.2 });
      drawWoodPanel(octx, 492, 356, 40, 10, 4, { fill: POK_PALETTE.walnutDeep, shadowOffset: 0, depth: 0, borderWidth: 2 });

      // Cozy Red-roofed Station platform & pillars
      drawWoodPanel(octx, 540, 444, 196, 68, 12, { fill: POK_PALETTE.woodLight, shadowOffset: 3, depth: 4, borderWidth: 2.6 });
      drawWoodPanel(octx, 580, 432, 8, 16, 2, { fill: POK_PALETTE.walnut, shadowOffset: 0, depth: 0, borderWidth: 1.8 });
      drawWoodPanel(octx, 688, 432, 8, 16, 2, { fill: POK_PALETTE.walnut, shadowOffset: 0, depth: 0, borderWidth: 1.8 });
      octx.fillStyle = POK_PALETTE.terracotta;
      octx.strokeStyle = INK;
      octx.lineWidth = 2.4;
      octx.beginPath();
      octx.moveTo(568, 434);
      octx.lineTo(708, 434);
      octx.lineTo(692, 412);
      octx.lineTo(584, 412);
      octx.closePath();
      octx.fill();
      octx.stroke();
      drawCrispText(octx, 'Nhà Ga', 638, 424, { size: 13, weight: 800, color: '#FFFDF7' });

      this.drawControlsBar(octx);
    });

    this.drawRiverAndPond(ctx, time);
    this.drawVillageProps(ctx, time);
    this.drawTrainCars(ctx, time);
    this.drawCarWashArch(ctx, time);
    this.drawCrossingGate(ctx, time);
  }

  private drawRiverAndPond(ctx: CanvasRenderingContext2D, time: number): void {
    ctx.save();
    // Soft water ripple line
    ctx.strokeStyle = 'rgba(255,253,247,0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(846, 392, 92 + Math.sin(time * 2) * 4, 42 + Math.sin(time * 2) * 2, -0.08, 0.2, 2.2);
    ctx.stroke();

    // Little wooden sailboat + rubber duck
    const bob = Math.sin(time * 2.3) * 3;
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(898, 358 + bob);
    ctx.lineTo(918, 382 + bob);
    ctx.lineTo(898, 382 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawWoodPanel(ctx, 882, 382 + bob, 36, 12, 6, { fill: POK_PALETTE.terracotta, shadowOffset: 0, depth: 0, borderWidth: 2 });

    ctx.fillStyle = POK_PALETTE.ochre;
    ctx.beginPath();
    ctx.ellipse(836, 398 + bob, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(846, 388 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawWoodenTrees(ctx: CanvasRenderingContext2D): void {
    const spots: Array<[number, number, number]> = [
      [238, 304, 0.85],
      [442, 288, 0.78],
      [744, 294, 0.82],
      [294, 424, 0.84],
      [996, 342, 0.74],
    ];
    for (const [tx, ty, sc] of spots) {
      drawContactShadow(ctx, tx, ty + 20 * sc, 20 * sc, 6 * sc, 0.18);
      drawWoodPanel(ctx, tx - 5 * sc, ty + 4 * sc, 10 * sc, 18 * sc, 3, {
        fill: POK_PALETTE.walnut,
        shadowOffset: 0,
        depth: 0,
        borderWidth: 2,
      });
      drawGlossySphere(ctx, tx, ty - 6 * sc, 18 * sc, POK_PALETTE.sageDark, 'rubber');
      drawGlossySphere(ctx, tx, ty - 16 * sc, 13 * sc, POK_PALETTE.sage, 'rubber');
    }
  }

  private drawTrack(ctx: CanvasRenderingContext2D): void {
    const steps = 120;
    ctx.save();
    // Wooden railbed shadow
    ctx.strokeStyle = 'rgba(60,44,28,0.16)';
    ctx.lineWidth = 42;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = sampleTrackSpline(i / steps);
      if (i === 0) ctx.moveTo(p.x, p.y + 4);
      else ctx.lineTo(p.x, p.y + 4);
    }
    ctx.closePath();
    ctx.stroke();

    // Sleepers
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
    // 1. Rotating windmill blades
    ctx.save();
    ctx.translate(352, 344);
    ctx.rotate(this.state.windmillAngle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      drawWoodPanel(ctx, -7, -56, 14, 52, 5, { fill: POK_PALETTE.terracotta, shadowOffset: 0, depth: 0, borderWidth: 2 });
    }
    drawGlossySphere(ctx, 0, 0, 10, POK_PALETTE.ochre, 'wood');
    ctx.restore();

    // 2. Blooming Garden Flowers + Flickering Campfire
    const bloom = this.state.flowerBloom;
    for (let i = 0; i < 5; i++) {
      const fx = 576 + i * 32;
      const fy = 342 + (i % 2) * 16;
      const r = 6 + bloom * 9;
      ctx.fillStyle = i % 2 === 0 ? POK_PALETTE.rose : POK_PALETTE.ochre;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(fx, fy, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.state.campfireLit) {
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(498, 358);
      ctx.quadraticCurveTo(512, 316 + Math.sin(time * 9) * 5, 526, 358);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.beginPath();
      ctx.moveTo(504, 358);
      ctx.quadraticCurveTo(512, 334 + Math.sin(time * 12) * 3, 520, 358);
      ctx.closePath();
      ctx.fill();
    }

    // Arcing water spray jet connected to water tower!
    if (this.state.waterSprayTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 152, 193, 0.85)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -time * 110;
      ctx.beginPath();
      ctx.moveTo(574, 304);
      ctx.quadraticCurveTo(540, 260, 512, 352);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(574, 304);
      ctx.quadraticCurveTo(618, 262, 650, 342);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Waiting passengers on station platform
    const waitPos: Array<[number, number]> = [
      [584, 486],
      [638, 486],
      [692, 486],
    ];
    this.state.passengersWaiting.forEach((p, idx) => {
      const [px, py] = waitPos[idx] ?? waitPos[0];
      drawMontessoriCharacter(ctx, p, px, py, 44, { time, happy: true });
    });
  }

  private drawCrossingGate(ctx: CanvasRenderingContext2D, time: number): void {
    const pt = sampleTrackSpline(CROSSING_PROGRESS);
    const gx = pt.x - 36;
    const gy = pt.y - 34;

    drawWoodPanel(ctx, gx - 10, gy - 12, 20, 56, 6, { fill: POK_PALETTE.woodDark, shadowOffset: 2, depth: 2, borderWidth: 2.2 });

    // Signal lights blinking when crossing gate is down
    const blinkA = this.state.crossingDown && Math.sin(time * 8) > 0;
    const blinkB = this.state.crossingDown && Math.sin(time * 8) <= 0;
    ctx.fillStyle = blinkA ? '#E05246' : '#8A7668';
    ctx.beginPath();
    ctx.arc(gx - 6, gy - 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = blinkB ? '#E05246' : '#8A7668';
    ctx.beginPath();
    ctx.arc(gx + 6, gy - 2, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Gate arm: open = vertical (-1.32 rad), closed = horizontal (0 rad) blocking across rails!
    const armAngle = -1.32 * (1 - this.state.crossingAngle);
    ctx.save();
    ctx.translate(gx, gy + 10);
    ctx.rotate(armAngle);
    drawWoodPanel(ctx, -4, -7, 88, 14, 5, {
      fill: POK_PALETTE.cream,
      shadowOffset: 1,
      depth: 2,
      borderWidth: 2.2,
    });
    ctx.fillStyle = POK_PALETTE.terracotta;
    ctx.fillRect(14, -5, 14, 10);
    ctx.fillRect(42, -5, 14, 10);
    ctx.fillRect(70, -5, 10, 10);
    ctx.restore();
  }

  private drawCarWashArch(ctx: CanvasRenderingContext2D, time: number): void {
    const pt = sampleTrackSpline(0.62);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    drawWoodPanel(ctx, -46, -64, 92, 26, 10, {
      fill: POK_PALETTE.slateBlue,
      shadowOffset: 3,
      depth: 3,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, 'Rửa xe', 0, -51, { size: 13, weight: 800, color: '#FFFDF7' });
    for (const bx of [-34, 34]) {
      ctx.save();
      ctx.translate(bx, -22);
      ctx.rotate(time * (this.state.washActive > 0.1 ? 8 : 1.5));
      drawGlossySphere(ctx, 0, 0, 12, '#FFFDF7', 'rubber');
      ctx.strokeStyle = POK_PALETTE.slateBlue;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 8);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawTrainCars(ctx: CanvasRenderingContext2D, time: number): void {
    const units = getTrainPositions(this.state);
    // Coupling bars between connected cars
    ctx.save();
    ctx.strokeStyle = POK_PALETTE.brassDark;
    ctx.lineWidth = 5;
    for (let i = 0; i < units.length - 1; i++) {
      ctx.beginPath();
      ctx.moveTo(units[i].x, units[i].y);
      ctx.lineTo(units[i + 1].x, units[i + 1].y);
      ctx.stroke();
    }
    ctx.restore();

    let paxIdx = 0;
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i];
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.rotate(u.angle);
      if (u.kind === 'loco') {
        // 2.5D wooden steam locomotive
        drawWoodPanel(ctx, -38, -22, 76, 44, 11, {
          fill: POK_PALETTE.terracotta,
          shadowOffset: 3,
          depth: 4,
          borderWidth: 2.8,
        });
        // Cab roof
        drawWoodPanel(ctx, -34, -18, 28, 36, 7, { fill: POK_PALETTE.terracottaDark, shadowOffset: 0, depth: 0, borderWidth: 2.2 });
        ctx.fillStyle = POK_PALETTE.feltYellow;
        roundRectPath(ctx, -28, -11, 16, 22, 4);
        ctx.fill();
        ctx.stroke();
        // Rounded boiler nose
        drawWoodPanel(ctx, -2, -16, 36, 32, 12, { fill: POK_PALETTE.slateBlueDark, shadowOffset: 0, depth: 2, borderWidth: 2.2 });
        // Brass smokestack chimney
        drawGlossySphere(ctx, 18, -4, 9.5, POK_PALETTE.brass, 'wood');
        ctx.fillStyle = POK_PALETTE.ink;
        ctx.beginPath();
        ctx.arc(18, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Front cowcatcher headlight glow
        drawGlossySphere(ctx, 36, 0, 5.5, POK_PALETTE.ochre, 'glass');
      } else {
        const spec = TRAIN_CAR_POOL.find((c) => c.kind === u.kind) ?? TRAIN_CAR_POOL[0];
        drawWoodPanel(ctx, -29, -18, 58, 36, 9, {
          fill: spec.color,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.5,
        });
        if (u.kind === 'passenger' && paxIdx < this.state.passengersOnBoard.length) {
          const pax = this.state.passengersOnBoard[paxIdx++];
          drawMontessoriCharacter(ctx, pax, 0, -2, 30, { time, happy: true });
        } else if (u.kind === 'timber') {
          drawWoodPanel(ctx, -21, -10, 42, 8, 4, { fill: POK_PALETTE.woodLight, shadowOffset: 0, depth: 0, borderWidth: 2 });
          drawWoodPanel(ctx, -21, 2, 42, 8, 4, { fill: POK_PALETTE.woodLight, shadowOffset: 0, depth: 0, borderWidth: 2 });
        } else if (u.kind === 'water') {
          drawGlossySphere(ctx, 0, 0, 14, '#8BC2E8', 'glass');
        } else if (u.kind === 'pets') {
          drawMontessoriCharacter(ctx, 'bibo', 0, -2, 26, { time, happy: true });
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
      drawWoodPanel(ctx, bx, 624, 84, 48, 14, {
        fill: active ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
        shadowOffset: active ? 2 : 3,
        depth: active ? 2 : 4,
        borderWidth: 2.5,
      });
      drawCrispText(ctx, lbl, bx + 42, 648, { size: 16, weight: 800, font: FONT_DISPLAY, color: INK });
    });

    drawWoodPanel(ctx, 446, 624, 102, 48, 14, {
      fill: POK_PALETTE.terracotta,
      shadowOffset: 3,
      depth: 4,
      borderWidth: 2.5,
    });
    drawCrispText(ctx, 'Còi tàu', 497, 648, { size: 16, weight: 800, font: FONT_DISPLAY, color: '#FFFDF7' });

    TRAIN_CAR_POOL.forEach((car: { kind: TrainCarKind; label: string; color: string }, i) => {
      const cx = 610 + i * 114;
      drawWoodPanel(ctx, cx, 624, 104, 48, 14, { fill: car.color, shadowOffset: 3, depth: 4, borderWidth: 2.4 });
      drawCrispText(ctx, `+ ${car.label.replace('Toa ', '')}`, cx + 52, 648, {
        size: 14,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
      });
    });

    drawWoodPanel(ctx, 1076, 624, 92, 48, 14, {
      fill: POK_PALETTE.feltRose,
      shadowOffset: 3,
      depth: 4,
      borderWidth: 2.4,
    });
    drawCrispText(ctx, '- Bớt', 1122, 648, { size: 15, weight: 800, font: FONT_DISPLAY, color: INK });
  }
}
