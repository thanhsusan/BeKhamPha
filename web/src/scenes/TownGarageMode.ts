import { GameApp, PointerEventData, fillFullBackdrop, fillFullGround } from '../engine/appShell';
import { LOGICAL_W } from '../engine/physics';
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
  drawRoundedCard,
  drawRubberDuck,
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
    if (speakIntro) {
      narration.speak('Xưởng độ xe siêu ngầu nè! Chạm chọn đồ rồi lái thử nha!', { priority: 'intro' });
    }
  }

  exit(): void {
    this.testDriving = false;
    this.testX = 0;
  }

  getRepeatInstruction(): string {
    return 'Chọn kiểu xe, màu sơn, bánh khổng lồ và nóc xe rồi bấm Lái ra đường nha!';
  }

  update(dt: number): void {
    this.liftPos += (this.liftTarget - this.liftPos) * Math.min(1, dt * 6);
    if (this.sprayTimer > 0) this.sprayTimer = Math.max(0, this.sprayTimer - dt);
    if (this.duckPop > 0) this.duckPop = Math.max(0, this.duckPop - dt * 2.2);

    if (this.testDriving) {
      this.testX += 760 * dt;
      if (this.testX > 920) {
        this.testDriving = false;
        this.testX = 0;
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#E2EEF8', '#FAF3E3', '#EEF5FB');

    // Subtle garage wall pegboard panels & sunny bay window
    drawRoundedCard(ctx, 450, 108, 380, 126, 20, '#CFEFFF', INK, 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(640, 108);
    ctx.lineTo(640, 234);
    ctx.moveTo(450, 171);
    ctx.lineTo(830, 171);
    ctx.stroke();

    // Checkered workshop floor
    fillFullGround(ctx, 520, '#E8DFD1', INK);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 16; col++) {
        if ((row + col) % 2 === 0) {
          ctx.fillStyle = 'rgba(130, 120, 110, 0.14)';
          ctx.fillRect(col * 84, 520 + row * 48, 84, 48);
        }
      }
    }

    // Center Hydraulic Car Lift
    const liftY = 442 - this.liftPos * 74;
    ctx.fillStyle = verticalGrad(ctx, liftY, 560, '#94A3B8', 18, -24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, 616, liftY + 20, 48, 560 - liftY, 6);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 470, liftY + 12, 340, 20, 8);
    ctx.fillStyle = '#FFB703';
    ctx.fill();
    ctx.stroke();

    // Giant Live Custom Vehicle Preview!
    const cfg = this.getVehicle();
    const carDrawX = this.testDriving ? (this.testX < 460 ? 640 + this.testX * 1.5 : -240 + (this.testX - 460) * 1.9) : 640;
    const carDrawY = this.testDriving ? 464 : liftY - 58;
    drawCustomVehicle(ctx, cfg, carDrawX, carDrawY, 1.9, time, {
      wheelSpin: this.testDriving ? time * 18 : time * 1.4,
      headlights: cfg.body === 'police' || cfg.roof === 'siren',
      turbo: this.testDriving,
    });

    if (this.duckPop > 0.05) {
      drawRubberDuck(ctx, 640, liftY - 178 - Math.sin(this.duckPop * Math.PI) * 34, 1.05, 0.3);
    }

    // Left Column: Body (5) + Paint (6)
    drawRoundedCard(ctx, 100, 102, 246, 502, 24, 'rgba(255,253,247,0.95)', INK, 4);
    drawCrispText(ctx, 'KIỂU XE', 223, 128, { size: 17, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_BODIES.forEach((b, i) => {
      const y = 148 + i * 44;
      const active = cfg.body === b.id;
      drawRoundedCard(ctx, 118, y, 210, 38, 12, active ? '#FFD166' : '#FFFDF9', INK, active ? 4 : 2);
      drawCrispText(ctx, b.label, 223, y + 20, { size: 15, font: FONT_DISPLAY, color: INK });
    });

    drawCrispText(ctx, 'MÀU SƠN', 223, 392, { size: 17, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_PAINTS.forEach((p, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const px = 122 + col * 70;
      const py = 414 + row * 78;
      const active = cfg.paint === p.id;
      drawRoundedCard(ctx, px, py, 60, 62, 16, active ? '#FFE599' : '#FFFDF9', active ? '#E63946' : INK, active ? 4 : 2);
      if (p.id === 'rainbow') {
        const rg = ctx.createLinearGradient(px + 10, py + 12, px + 50, py + 44);
        rg.addColorStop(0, '#FF595E');
        rg.addColorStop(0.5, '#FFD166');
        rg.addColorStop(1, '#5AA9E6');
        ctx.fillStyle = rg;
      } else {
        ctx.fillStyle = p.swatch;
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px + 30, py + 28, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, p.label, px + 30, py + 53, { size: 10.5, font: FONT_DISPLAY, color: INK });
    });

    // Right Column: Wheels (4) + Roof (6) + Decal (5)
    drawRoundedCard(ctx, 934, 118, 246, 486, 24, 'rgba(255,253,247,0.95)', INK, 4);
    drawCrispText(ctx, 'BÁNH XE', 1057, 142, { size: 16, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_WHEELS.forEach((w, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 950 + col * 110;
      const by = 160 + row * 42;
      const active = cfg.wheel === w.id;
      drawRoundedCard(ctx, bx, by, 102, 36, 11, active ? '#7BDFF2' : '#FFFDF9', INK, active ? 3 : 2);
      drawCrispText(ctx, w.label, bx + 51, by + 19, { size: 13.5, font: FONT_DISPLAY, color: INK });
    });

    drawCrispText(ctx, 'PHỤ KIỆN NÓC', 1057, 264, { size: 16, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_ROOFS.forEach((r, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 950 + col * 110;
      const by = 282 + row * 42;
      const active = cfg.roof === r.id;
      drawRoundedCard(ctx, bx, by, 102, 36, 11, active ? '#FFCCE1' : '#FFFDF9', INK, active ? 3 : 2);
      drawCrispText(ctx, r.label, bx + 51, by + 19, { size: 13, font: FONT_DISPLAY, color: INK });
    });

    drawCrispText(ctx, 'TRANG TRÍ', 1057, 428, { size: 16, font: FONT_DISPLAY, color: '#6D5D52' });
    VEHICLE_DECALS.forEach((d, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 950 + col * 110;
      const by = 446 + row * 42;
      const active = cfg.decal === d.id;
      drawRoundedCard(ctx, bx, by, 102, 36, 11, active ? '#D8F3DC' : '#FFFDF9', INK, active ? 3 : 2);
      drawCrispText(ctx, d.label, bx + 51, by + 19, { size: 13.5, font: FONT_DISPLAY, color: INK });
    });

    // Bottom Workshop Action Bar (clear of Bibo on left!)
    const barBtns = [
      { x: 140, w: 146, label: this.liftTarget > 0.5 ? 'Hạ cầu' : 'Nâng cầu', bg: '#FFE599' },
      { x: 300, w: 146, label: 'Bấm còi', bg: '#8ECAE6' },
      { x: 460, w: 168, label: 'Độ Hài 🎲', bg: '#FFCCE1' },
      { x: 642, w: 168, label: 'Chạy thử!', bg: '#7BDFF2' },
      { x: 824, w: 230, label: 'Lái ra đường! >', bg: '#6BCB77' },
    ];
    for (const b of barBtns) {
      drawRoundedCard(ctx, b.x, 628, b.w, 58, 18, b.bg, INK, 5);
      drawCrispText(ctx, b.label, b.x + b.w * 0.5, 658, { size: 17.5, font: FONT_DISPLAY, color: INK });
    }
    void LOGICAL_W;
  }

  onPointerDown(ev: PointerEventData): void {
    const cfg = { ...this.getVehicle() };

    // Left column: Body buttons
    if (ev.x >= 118 && ev.x <= 328) {
      for (let i = 0; i < VEHICLE_BODIES.length; i++) {
        const y = 148 + i * 44;
        if (ev.y >= y && ev.y <= y + 38) {
          cfg.body = VEHICLE_BODIES[i].id;
          this.setVehicle(cfg);
          soundEngine.playSnap();
          this.app.particles.burstStars(640, 360, 8);
          return;
        }
      }
    }

    // Left column: Paint swatches
    for (let i = 0; i < VEHICLE_PAINTS.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const px = 122 + col * 70;
      const py = 414 + row * 78;
      if (ev.x >= px && ev.x <= px + 60 && ev.y >= py && ev.y <= py + 62) {
        cfg.paint = VEHICLE_PAINTS[i].id;
        this.setVehicle(cfg);
        this.sprayTimer = 0.7;
        soundEngine.playWashFoam();
        this.app.particles.burstConfetti(640, 360, 12);
        return;
      }
    }

    // Right column: Wheels
    for (let i = 0; i < VEHICLE_WHEELS.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 950 + col * 110;
      const by = 160 + row * 42;
      if (ev.x >= bx && ev.x <= bx + 102 && ev.y >= by && ev.y <= by + 36) {
        cfg.wheel = VEHICLE_WHEELS[i].id;
        this.setVehicle(cfg);
        soundEngine.playPop(1.2);
        this.app.particles.burstStars(640, 410, 6);
        return;
      }
    }

    // Right column: Roof accessories
    for (let i = 0; i < VEHICLE_ROOFS.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 950 + col * 110;
      const by = 282 + row * 42;
      if (ev.x >= bx && ev.x <= bx + 102 && ev.y >= by && ev.y <= by + 36) {
        cfg.roof = VEHICLE_ROOFS[i].id;
        this.setVehicle(cfg);
        soundEngine.playPop(1.3);
        this.app.particles.burstStars(640, 290, 8);
        return;
      }
    }

    // Right column: Decals
    for (let i = 0; i < VEHICLE_DECALS.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 950 + col * 110;
      const by = 446 + row * 42;
      if (ev.x >= bx && ev.x <= bx + 102 && ev.y >= by && ev.y <= by + 36) {
        cfg.decal = VEHICLE_DECALS[i].id;
        this.setVehicle(cfg);
        soundEngine.playGiggle();
        return;
      }
    }

    // Bottom Workshop Buttons
    if (ev.y >= 624 && ev.y <= 692) {
      if (ev.x >= 140 && ev.x <= 286) {
        this.liftTarget = this.liftTarget > 0.5 ? 0 : 1;
        soundEngine.playBoing();
        return;
      }
      if (ev.x >= 300 && ev.x <= 446) {
        if (cfg.body === 'fire' || cfg.roof === 'siren') soundEngine.playFireSiren();
        else if (cfg.body === 'ice_cream') soundEngine.playIceCreamJingle();
        else soundEngine.playCarHorn();
        this.duckPop = 1;
        this.app.particles.emitFloatingText(640, 240, 'BÍP BÍP!', '#FFD166');
        return;
      }
      if (ev.x >= 460 && ev.x <= 628) {
        this.setVehicle(randomFunnyVehicle());
        this.duckPop = 1;
        soundEngine.playGiggle();
        soundEngine.playPartyHorn();
        this.app.particles.burstConfetti(640, 320, 20);
        this.app.particles.emitFloatingText(640, 230, 'XE SIÊU BỰA!', '#FF758F');
        return;
      }
      if (ev.x >= 642 && ev.x <= 810) {
        this.testDriving = true;
        this.testX = 0;
        soundEngine.playRocketLaunch();
        store.addStars('town', 1);
        this.app.particles.burstStars(640, 400, 12);
        return;
      }
      if (ev.x >= 824 && ev.x <= 1054) {
        soundEngine.playPartyHorn();
        this.onDriveOut();
        return;
      }
    }
  }

  onPointerMove(_ev: PointerEventData): void {}
  onPointerUp(_ev: PointerEventData): void {}
}
