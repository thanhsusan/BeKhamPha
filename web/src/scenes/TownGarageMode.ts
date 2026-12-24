import { GameApp, PointerEventData, fillFullBackdrop, fillFullGround } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { store } from '../state/store';
import {
  CustomVehicleConfig,
  VEHICLE_BODIES,
  VEHICLE_DECALS,
  VEHICLE_PAINTS,
  VEHICLE_ROOFS,
  VEHICLE_WHEELS,
  randomFunnyVehicle,
} from '../data/vehicleWorldData';
import {
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawCustomVehicle,
  drawGarageOptionIcon,
  drawRoundedCard,
  drawRubberDuck,
  drawSmoothCloud,
  drawTownActionIcon,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';

export class TownGarageMode {
  private app!: GameApp;
  private getVehicle: () => CustomVehicleConfig;
  private setVehicle: (cfg: CustomVehicleConfig) => void;
  private onDriveOut: () => void;

  private liftTarget = 0;
  private liftPos = 0;
  private suspY = 0;
  private suspVy = 0;
  private testDriving = false;
  private testX = 0;
  private sprayTimer = 0;
  private duckPop = 0;

  constructor(
    getVehicle: () => CustomVehicleConfig,
    setVehicle: (cfg: CustomVehicleConfig) => void,
    onDriveOut: () => void
  ) {
    this.getVehicle = getVehicle;
    this.setVehicle = setVehicle;
    this.onDriveOut = onDriveOut;
  }

  enter(app: GameApp, speakIntro = false): void {
    this.app = app;
    this.testDriving = false;
    this.testX = 0;
    this.sprayTimer = 0;
    this.duckPop = 0;
    this.suspY = -6;
    this.suspVy = 90;
    if (speakIntro) {
      narration.speak('Chọn kiểu xe, màu sơn, bánh xe rồi bấm lái ra đường nha!', {
        clipId: 'town_garage_intro',
        priority: 'intro',
      });
    }
  }

  exit(): void {
    this.testDriving = false;
    this.testX = 0;
  }

  getRepeatInstruction(): string {
    return 'Chọn kiểu xe, màu sơn, bánh xe rồi bấm lái ra đường nha!';
  }

  private bounceCar(impulse = 190): void {
    this.suspVy += impulse;
  }

  update(dt: number): void {
    this.liftPos += (this.liftTarget - this.liftPos) * Math.min(1, dt * 6);
    const acc = -190 * this.suspY - 12 * this.suspVy;
    this.suspVy += acc * dt;
    this.suspY = Math.max(-14, Math.min(14, this.suspY + this.suspVy * dt));

    if (this.sprayTimer > 0) this.sprayTimer = Math.max(0, this.sprayTimer - dt);
    if (this.duckPop > 0) this.duckPop = Math.max(0, this.duckPop - dt * 2.2);

    if (this.testDriving) {
      this.testX += 780 * dt;
      if (this.testX > 920) {
        this.testDriving = false;
        this.testX = 0;
        this.bounceCar(160);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#DCEBF8', '#FAF2E1', '#EAF3FC');

    // Sunlit workshop bay window with drifting cloud outside
    drawRoundedCard(ctx, 430, 102, 420, 146, 22, '#BAE6FD', INK, 4);
    drawSmoothCloud(ctx, 560 + Math.sin(time * 0.35) * 40, 166, 0.56);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(640, 102);
    ctx.lineTo(640, 248);
    ctx.moveTo(430, 175);
    ctx.lineTo(850, 175);
    ctx.stroke();

    // Decorative red rolling toolbox & hanging tool pegboard silhouettes
    drawRoundedCard(ctx, 372, 444, 68, 76, 10, '#EF476F', INK, 3);
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(382, 458, 48, 8);
    ctx.fillRect(382, 476, 48, 8);
    ctx.fillRect(382, 494, 48, 8);

    // Checkered tiled workshop floor
    fillFullGround(ctx, 518, '#E6DCCC', INK);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 16; col++) {
        if ((row + col) % 2 === 0) {
          ctx.fillStyle = 'rgba(130, 118, 106, 0.16)';
          ctx.fillRect(col * 84, 518 + row * 48, 84, 48);
        }
      }
    }

    // Hydraulic car lift with hazard stripes
    const liftY = 446 - this.liftPos * 74;
    ctx.fillStyle = verticalGrad(ctx, liftY, 558, '#94A3B8', 18, -24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, 616, liftY + 20, 48, 558 - liftY, 6);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 466, liftY + 10, 348, 22, 8);
    ctx.fillStyle = '#FFB703';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3B312B';
    for (let hx = 480; hx < 792; hx += 42) {
      ctx.fillRect(hx, liftY + 12, 16, 18);
    }

    // Giant Live Custom Vehicle Preview with spring bounce!
    const cfg = this.getVehicle();
    const carDrawX = this.testDriving
      ? this.testX < 460
        ? 640 + this.testX * 1.5
        : -240 + (this.testX - 460) * 1.9
      : 640;
    const carDrawY = this.testDriving ? 464 : liftY - 56;
    drawCustomVehicle(ctx, cfg, carDrawX, carDrawY, 1.96, time, {
      wheelSpin: this.testDriving ? time * 18 : time * 1.2,
      headlights: cfg.body === 'police' || cfg.roof === 'siren',
      turbo: this.testDriving,
      suspY: this.suspY,
      chassisPitch: this.testDriving ? -0.1 : 0,
    });

    // Repaint spray mist glow
    if (this.sprayTimer > 0) {
      ctx.save();
      ctx.globalAlpha = this.sprayTimer * 0.55;
      ctx.fillStyle = cfg.paint === 'rainbow' ? '#FF9EBB' : cfg.paint;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(
          640 + Math.sin(time * 16 + i * 1.4) * 90,
          carDrawY + Math.cos(time * 14 + i) * 38,
          24,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.duckPop > 0.05) {
      drawRubberDuck(ctx, 640, liftY - 182 - Math.sin(this.duckPop * Math.PI) * 38, 1.08, 0.3);
    }

    // LEFT PANEL: Body (5 illustrated cards) + Paint (6 glossy swatches)
    drawRoundedCard(ctx, 18, 92, 330, 506, 24, 'rgba(255,253,247,0.96)', INK, 4);
    drawCrispText(ctx, 'KIỂU XE', 183, 118, { size: 17, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_BODIES.forEach((b, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = i === 4 ? 109 : 34 + col * 154;
      const by = 136 + row * 72;
      const active = cfg.body === b.id;
      drawRoundedCard(ctx, bx, by, 146, 64, 16, active ? '#FFD166' : '#FFFDF9', active ? '#E07A22' : INK, active ? 4 : 2);
      drawGarageOptionIcon(ctx, 'body', b.id, bx + 73, by + 26, 1.02, time);
      drawCrispText(ctx, b.label, bx + 73, by + 51, { size: 12.5, font: FONT_DISPLAY, color: INK });
    });

    drawCrispText(ctx, 'MÀU SƠN', 183, 374, { size: 17, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_PAINTS.forEach((p, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const px = 34 + col * 102;
      const py = 396 + row * 88;
      const active = cfg.paint === p.id;
      drawRoundedCard(ctx, px, py, 94, 78, 18, active ? '#FFE599' : '#FFFDF9', active ? '#E63946' : INK, active ? 4 : 2);
      if (p.id === 'rainbow') {
        const rg = ctx.createLinearGradient(px + 24, py + 12, px + 70, py + 52);
        rg.addColorStop(0, '#FF595E');
        rg.addColorStop(0.5, '#FFD166');
        rg.addColorStop(1, '#5AA9E6');
        ctx.fillStyle = rg;
      } else {
        ctx.fillStyle = p.swatch;
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px + 47, py + 32, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(px + 41, py + 26, 6, 0, Math.PI * 2);
      ctx.fill();
      drawCrispText(ctx, p.label, px + 47, py + 64, { size: 11.5, font: FONT_DISPLAY, color: INK });
    });

    // RIGHT PANEL: Wheels (4) + Roof (6) + Decal (5) — ALL illustrated!
    drawRoundedCard(ctx, 932, 122, 330, 476, 24, 'rgba(255,253,247,0.96)', INK, 4);
    drawCrispText(ctx, 'BÁNH XE', 1097, 144, { size: 16, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_WHEELS.forEach((w, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 948 + col * 154;
      const by = 160 + row * 64;
      const active = cfg.wheel === w.id;
      drawRoundedCard(ctx, bx, by, 146, 56, 15, active ? '#7BDFF2' : '#FFFDF9', INK, active ? 4 : 2);
      drawGarageOptionIcon(ctx, 'wheel', w.id, bx + 36, by + 28, 1.0, time);
      drawCrispText(ctx, w.label, bx + 96, by + 29, { size: 13.5, font: FONT_DISPLAY, color: INK });
    });

    drawCrispText(ctx, 'PHỤ KIỆN NÓC', 1097, 304, { size: 16, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_ROOFS.forEach((r, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = 948 + col * 102;
      const by = 320 + row * 68;
      const active = cfg.roof === r.id;
      drawRoundedCard(ctx, bx, by, 94, 60, 15, active ? '#FFCCE1' : '#FFFDF9', INK, active ? 4 : 2);
      drawGarageOptionIcon(ctx, 'roof', r.id, bx + 47, by + 22, 0.95, time);
      drawCrispText(ctx, r.label, bx + 47, by + 48, { size: 10.5, font: FONT_DISPLAY, color: INK });
    });

    drawCrispText(ctx, 'TRANG TRÍ', 1097, 468, { size: 16, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_DECALS.forEach((d, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = i < 3 ? 948 + col * 102 : 998 + (i - 3) * 106;
      const by = 482 + row * 56;
      const active = cfg.decal === d.id;
      drawRoundedCard(ctx, bx, by, 94, 50, 14, active ? '#D8F3DC' : '#FFFDF9', INK, active ? 4 : 2);
      drawGarageOptionIcon(ctx, 'decal', d.id, bx + 47, by + 18, 0.88, time);
      drawCrispText(ctx, d.label, bx + 47, by + 39, { size: 10.5, font: FONT_DISPLAY, color: INK });
    });

    // Bottom Workshop Illustrated Action Bar (clear of Bibo on left!)
    const barBtns = [
      { x: 122, w: 196, label: this.liftTarget > 0.5 ? 'Hạ cầu' : 'Nâng cầu', bg: '#FFE599', icon: (this.liftTarget > 0.5 ? 'lift_down' : 'lift_up') as 'lift_up' | 'lift_down' },
      { x: 332, w: 184, label: 'Bấm còi', bg: '#8ECAE6', icon: 'horn' as const },
      { x: 530, w: 204, label: 'Độ ngẫu nhiên', bg: '#FFCCE1', icon: 'dice' as const },
      { x: 748, w: 194, label: 'Chạy thử!', bg: '#7BDFF2', icon: 'flag' as const },
      { x: 956, w: 292, label: 'Lái ra đường!', bg: '#6BCB77', icon: 'drive_go' as const },
    ];
    for (const b of barBtns) {
      drawRoundedCard(ctx, b.x, 616, b.w, 72, 20, b.bg, INK, 5);
      drawTownActionIcon(ctx, b.icon, b.x + 34, 652, 30, time);
      drawCrispText(ctx, b.label, b.x + 58 + (b.w - 66) * 0.5, 653, {
        size: 18.5,
        font: FONT_DISPLAY,
        color: INK,
      });
    }
  }

  onPointerDown(ev: PointerEventData): void {
    const cfg = { ...this.getVehicle() };

    // Left panel: Body cards
    for (let i = 0; i < VEHICLE_BODIES.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = i === 4 ? 109 : 34 + col * 154;
      const by = 136 + row * 72;
      if (ev.x >= bx && ev.x <= bx + 146 && ev.y >= by && ev.y <= by + 64) {
        cfg.body = VEHICLE_BODIES[i].id;
        this.setVehicle(cfg);
        this.bounceCar(220);
        soundEngine.playSnap();
        this.app.particles.burstStars(640, 360, 8);
        return;
      }
    }

    // Left panel: Paint swatches
    for (let i = 0; i < VEHICLE_PAINTS.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const px = 34 + col * 102;
      const py = 396 + row * 88;
      if (ev.x >= px && ev.x <= px + 94 && ev.y >= py && ev.y <= py + 78) {
        cfg.paint = VEHICLE_PAINTS[i].id;
        this.setVehicle(cfg);
        this.sprayTimer = 0.75;
        this.bounceCar(140);
        soundEngine.playWashFoam();
        this.app.particles.burstConfetti(640, 360, 12);
        return;
      }
    }

    // Right panel: Wheels
    for (let i = 0; i < VEHICLE_WHEELS.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 948 + col * 154;
      const by = 160 + row * 64;
      if (ev.x >= bx && ev.x <= bx + 146 && ev.y >= by && ev.y <= by + 56) {
        cfg.wheel = VEHICLE_WHEELS[i].id;
        this.setVehicle(cfg);
        this.bounceCar(250);
        soundEngine.playPop(1.2);
        this.app.particles.burstStars(640, 410, 6);
        return;
      }
    }

    // Right panel: Roofs
    for (let i = 0; i < VEHICLE_ROOFS.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = 948 + col * 102;
      const by = 320 + row * 68;
      if (ev.x >= bx && ev.x <= bx + 94 && ev.y >= by && ev.y <= by + 60) {
        cfg.roof = VEHICLE_ROOFS[i].id;
        this.setVehicle(cfg);
        this.bounceCar(180);
        soundEngine.playPop(1.3);
        this.app.particles.burstStars(640, 290, 8);
        return;
      }
    }

    // Right panel: Decals
    for (let i = 0; i < VEHICLE_DECALS.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = i < 3 ? 948 + col * 102 : 998 + (i - 3) * 106;
      const by = 482 + row * 56;
      if (ev.x >= bx && ev.x <= bx + 94 && ev.y >= by && ev.y <= by + 50) {
        cfg.decal = VEHICLE_DECALS[i].id;
        this.setVehicle(cfg);
        this.bounceCar(140);
        soundEngine.playGiggle();
        return;
      }
    }

    // Bottom Workshop Buttons
    if (ev.y >= 612 && ev.y <= 694) {
      if (ev.x >= 122 && ev.x <= 318) {
        this.liftTarget = this.liftTarget > 0.5 ? 0 : 1;
        this.bounceCar(120);
        soundEngine.playBoing();
        return;
      }
      if (ev.x >= 332 && ev.x <= 516) {
        if (cfg.body === 'fire' || cfg.roof === 'siren') soundEngine.playFireSiren();
        else if (cfg.body === 'ice_cream') soundEngine.playIceCreamJingle();
        else soundEngine.playCarHorn();
        this.duckPop = 1;
        this.bounceCar(175);
        this.app.particles.emitFloatingText(640, 240, 'BÍP BÍP!', '#FFD166');
        return;
      }
      if (ev.x >= 530 && ev.x <= 734) {
        this.setVehicle(randomFunnyVehicle());
        this.duckPop = 1;
        this.bounceCar(260);
        soundEngine.playGiggle();
        soundEngine.playPartyHorn();
        this.app.particles.burstConfetti(640, 320, 20);
        this.app.particles.emitFloatingText(640, 230, 'XE SIÊU BỰA!', '#FF758F');
        return;
      }
      if (ev.x >= 748 && ev.x <= 942) {
        this.testDriving = true;
        this.testX = 0;
        soundEngine.playRocketLaunch();
        store.addStars('town', 1);
        this.app.particles.burstStars(640, 400, 12);
        return;
      }
      if (ev.x >= 956 && ev.x <= 1248) {
        soundEngine.playPartyHorn();
        this.onDriveOut();
        return;
      }
    }

    // Tap the car on lift to bounce & honk!
    if (Math.hypot(ev.x - 640, ev.y - (446 - this.liftPos * 74 - 56)) < 120) {
      this.bounceCar(210);
      soundEngine.playBoing();
    }
  }

  onPointerMove(_ev: PointerEventData): void {}
  onPointerUp(_ev: PointerEventData): void {}
}
