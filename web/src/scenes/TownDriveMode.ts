import { GameApp, PointerEventData, fillFullBackdrop } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  CustomVehicleConfig,
  DRIVE_BIOMES,
  TrackObject,
  generateTrackObjects,
  getTrackLength,
  sampleTerrainSlope,
  sampleTerrainY,
} from '../data/vehicleWorldData';
import {
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawCustomVehicle,
  drawRoundedCard,
  drawRubberDuck,
  drawSmoothCloud,
  roundRectPath,
} from '../graphics/painter';
import { drawStarPath } from '../engine/particles';

export class TownDriveMode {
  private app!: GameApp;
  private getVehicle: () => CustomVehicleConfig;
  private level: DifficultyLevel = 1;
  private biomeIdx = 0;
  private trackLength = 2600;
  private objects: TrackObject[] = [];

  private worldX = 120;
  private speed = 0;
  private airY = 0;
  private airVy = 0;
  private wheelSpin = 0;
  private flipAngle = 0;
  private turboTimer = 0;
  private muddy = false;
  private washFoamTimer = 0;
  private hornBounce = 0;
  private raceStars = 0;
  private finished = false;

  private holdingGas = false;
  private holdingBrake = false;
  private gasPointerId: number | null = null;
  private brakePointerId: number | null = null;

  constructor(getVehicle: () => CustomVehicleConfig) {
    this.getVehicle = getVehicle;
  }

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    this.resetRace(speakIntro);
  }

  exit(): void {
    this.holdingGas = false;
    this.holdingBrake = false;
    this.gasPointerId = null;
    this.brakePointerId = null;
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.resetRace(false);
  }

  getRepeatInstruction(): string {
    return 'Giữ nút CHẠY để lái xe vượt đồi, bấm NHẢY bật dốc và về đích nhận cúp nha!';
  }

  private resetRace(speakIntro = false): void {
    this.trackLength = getTrackLength(this.level);
    this.objects = generateTrackObjects(this.trackLength, this.level);
    this.worldX = 120;
    this.speed = 0;
    this.airY = 0;
    this.airVy = 0;
    this.wheelSpin = 0;
    this.flipAngle = 0;
    this.turboTimer = 0;
    this.muddy = false;
    this.washFoamTimer = 0;
    this.hornBounce = 0;
    this.raceStars = 0;
    this.finished = false;
    this.holdingGas = false;
    this.holdingBrake = false;
    this.gasPointerId = null;
    this.brakePointerId = null;

    if (speakIntro && this.app) {
      narration.speak(`Lái xe ở ${DRIVE_BIOMES[this.biomeIdx].label} thôi nào!`, { priority: 'intro' });
    }
  }

  private triggerJump(boost = false): void {
    if (this.finished) return;
    if (this.airY >= -4) {
      this.airVy = boost ? -520 : -430;
      soundEngine.playBoing();
      if (boost) {
        this.turboTimer = Math.max(this.turboTimer, 1.2);
        this.app.particles.burstStars(290, sampleTerrainY(this.worldX, this.biomeIdx) - 24, 6);
      }
    } else if (boost && this.turboTimer <= 0.1) {
      this.turboTimer = 1.1;
      soundEngine.playRocketLaunch();
    }
  }

  private honkHorn(): void {
    const cfg = this.getVehicle();
    this.hornBounce = 1;
    if (cfg.body === 'fire' || cfg.roof === 'siren') soundEngine.playFireSiren();
    else if (cfg.body === 'ice_cream') soundEngine.playIceCreamJingle();
    else soundEngine.playCarHorn();
    this.app.particles.emitFloatingText(295, sampleTerrainY(this.worldX, this.biomeIdx) + this.airY - 96, 'BÍP BÍP!', '#FFD166');
  }

  update(dt: number): void {
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.washFoamTimer > 0) this.washFoamTimer = Math.max(0, this.washFoamTimer - dt);
    if (this.hornBounce > 0) this.hornBounce = Math.max(0, this.hornBounce - dt * 3.5);

    if (this.finished) {
      this.speed *= Math.pow(0.08, dt);
      return;
    }

    const maxFwd = this.turboTimer > 0 ? 540 : 355;
    if (this.holdingGas || this.turboTimer > 0) {
      this.speed = Math.min(maxFwd, this.speed + (this.turboTimer > 0 ? 680 : 420) * dt);
    } else if (this.holdingBrake) {
      this.speed = Math.max(-180, this.speed - 440 * dt);
    } else {
      this.speed *= Math.pow(0.18, dt);
      if (Math.abs(this.speed) < 8) this.speed = 0;
    }

    // Gentle slope feel
    const slope = sampleTerrainSlope(this.worldX, this.biomeIdx);
    if (this.airY >= -2 && Math.abs(this.speed) > 10) {
      this.speed -= Math.sin(slope) * 90 * dt;
    }

    this.worldX = Math.max(60, Math.min(this.trackLength + 120, this.worldX + this.speed * dt));
    this.wheelSpin += (this.speed / 28) * dt;

    // Vertical jump & ramp physics
    if (this.airY < 0 || this.airVy < 0) {
      this.airVy += 1180 * dt;
      this.airY += this.airVy * dt;
      this.flipAngle = Math.min(0.45, Math.max(-0.32, this.airVy * -0.0007));
      if (this.airY >= 0) {
        this.airY = 0;
        this.airVy = 0;
        this.flipAngle = 0;
        this.app.particles.puffDust(290, sampleTerrainY(this.worldX, this.biomeIdx) + 8, 5);
      }
    } else {
      this.flipAngle = 0;
    }

    // Interact with track objects
    const carY = sampleTerrainY(this.worldX, this.biomeIdx) + this.airY - 22;
    const screenCarX = 290;
    for (const obj of this.objects) {
      if (obj.collected) continue;
      const dx = obj.x - this.worldX;
      if (Math.abs(dx) > 58) continue;

      const objY = sampleTerrainY(obj.x, this.biomeIdx) + obj.yOffset;
      if (obj.kind === 'ramp' && !obj.triggered && this.airY >= -10 && this.speed > 90) {
        obj.triggered = true;
        this.airVy = -540;
        this.turboTimer = Math.max(this.turboTimer, 0.9);
        soundEngine.playBoing();
        this.app.particles.burstStars(screenCarX, carY - 12, 8);
        this.app.particles.emitFloatingText(screenCarX + 20, carY - 64, 'VÚT LÊN!', '#FFB703');
      } else if (obj.kind === 'mud' && !obj.triggered && this.airY >= -12) {
        obj.triggered = true;
        this.muddy = true;
        soundEngine.playSplash();
        this.app.particles.emitFloatingText(screenCarX, carY - 58, 'BẨN QUÁ!', '#8D5B32');
      } else if (obj.kind === 'carwash' && !obj.triggered) {
        obj.triggered = true;
        this.washFoamTimer = 2.0;
        soundEngine.playWashFoam();
        soundEngine.playGiggle();
        if (this.muddy) {
          this.muddy = false;
          this.raceStars += 1;
          store.addStars('town', 1);
          this.app.particles.emitFloatingText(screenCarX, carY - 68, 'SẠCH BÓNG! ★', '#2A9D8F');
        } else {
          this.app.particles.emitFloatingText(screenCarX, carY - 64, 'THƠM PHỨC!', '#4ECDC4');
        }
        this.app.particles.burstStars(screenCarX, carY - 24, 10);
      } else if (obj.kind === 'duck' && !obj.triggered && this.airY >= -24) {
        obj.triggered = true;
        soundEngine.playSqueakDuck();
        this.app.particles.emitFloatingText(screenCarX + 12, carY - 64, 'CHÍT CHÍT!', '#FFD166');
      } else if (
        (obj.kind === 'star' || obj.kind === 'icecream' || obj.kind === 'turbo') &&
        Math.hypot(dx, carY - objY) < 76
      ) {
        obj.collected = true;
        if (obj.kind === 'turbo') {
          this.turboTimer = 2.0;
          soundEngine.playRocketLaunch();
          this.app.particles.burstConfetti(screenCarX, carY - 12, 12);
          this.app.particles.emitFloatingText(screenCarX, carY - 62, 'TĂNG TỐC!', '#FF595E');
        } else if (obj.kind === 'icecream') {
          soundEngine.playIceCreamJingle();
          this.app.particles.burstHearts(screenCarX, carY - 20, 6);
          this.app.particles.emitFloatingText(screenCarX, carY - 62, 'KEM MÁT!', '#FF758F');
        } else {
          soundEngine.playPop(1.3);
          this.app.particles.burstStars(screenCarX, carY - 20, 8);
        }
        this.raceStars += 1;
        store.addStars('town', 1);
      }
    }

    // Check Finish Line!
    if (this.worldX >= this.trackLength && !this.finished) {
      this.finished = true;
      this.holdingGas = false;
      this.holdingBrake = false;
      soundEngine.playPartyHorn();
      this.app.particles.burstConfetti(640, 260, 34);
      store.recordWorldWin('town', 1);
      void narration.celebrate('Về đích rồi! Tay lái siêu đỉnh luôn!');
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const biome = DRIVE_BIOMES[this.biomeIdx];
    fillFullBackdrop(ctx, biome.skyTop, biome.skyBot);

    // Sky decorations (sun / stars & clouds)
    if (biome.isNight) {
      ctx.fillStyle = '#FFE599';
      for (let i = 0; i < 26; i++) {
        const sx = (i * 193 + 40) % LOGICAL_W;
        const sy = (i * 79 + 90) % 280;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8 + Math.sin(time * 3 + i) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(1110, 178, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSmoothCloud(ctx, ((200 - this.worldX * 0.08) % (LOGICAL_W + 260)) + (this.worldX * 0.08 > 200 ? 1280 : 0), 182, 0.85);
      drawSmoothCloud(ctx, 740 - ((this.worldX * 0.06) % 900) + 200, 198, 0.72);
    }

    // Parallax far rolling hills
    ctx.fillStyle = biome.hillColor;
    ctx.beginPath();
    ctx.moveTo(-120, LOGICAL_H + 80);
    for (let sx = -120; sx <= LOGICAL_W + 140; sx += 40) {
      const wx = sx + this.worldX * 0.25;
      const hy = 385 + Math.sin(wx * 0.004) * 34 + Math.cos(wx * 0.0085) * 18;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(LOGICAL_W + 140, LOGICAL_H + 80);
    ctx.closePath();
    ctx.fill();

    // Foreground Terrain & Asphalt Road Surface
    const camLeft = this.worldX - 290;
    ctx.fillStyle = biome.groundColor;
    ctx.beginPath();
    ctx.moveTo(-120, LOGICAL_H + 80);
    for (let sx = -120; sx <= LOGICAL_W + 140; sx += 24) {
      ctx.lineTo(sx, sampleTerrainY(camLeft + sx, this.biomeIdx));
    }
    ctx.lineTo(LOGICAL_W + 140, LOGICAL_H + 80);
    ctx.closePath();
    ctx.fill();

    // Thick shaded asphalt road ribbon along terrain contour
    ctx.strokeStyle = biome.roadColor;
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let sx = -120; sx <= LOGICAL_W + 140; sx += 22) {
      const ry = sampleTerrainY(camLeft + sx, this.biomeIdx) + 12;
      if (sx === -120) ctx.moveTo(sx, ry);
      else ctx.lineTo(sx, ry);
    }
    ctx.stroke();

    // Dashed yellow center stripe moving smoothly with worldX
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 4;
    ctx.setLineDash([28, 30]);
    ctx.lineDashOffset = this.worldX * 1.0;
    ctx.beginPath();
    for (let sx = -120; sx <= LOGICAL_W + 140; sx += 28) {
      const ry = sampleTerrainY(camLeft + sx, this.biomeIdx) + 14;
      if (sx === -120) ctx.moveTo(sx, ry);
      else ctx.lineTo(sx, ry);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Finish Line Checkered Arch!
    const finishSX = this.trackLength - camLeft;
    if (finishSX > -120 && finishSX < LOGICAL_W + 140) {
      const fy = sampleTerrainY(this.trackLength, this.biomeIdx);
      ctx.fillStyle = '#3B312B';
      ctx.fillRect(finishSX - 6, fy - 140, 12, 145);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 5; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#FFFFFF' : '#3B312B';
          ctx.fillRect(finishSX + 6 + col * 14, fy - 138 + row * 14, 14, 14);
        }
      }
      drawCrispText(ctx, 'ĐÍCH ★', finishSX + 41, fy - 156, { size: 17, font: FONT_DISPLAY, color: '#E63946' });
    }

    // Track Objects
    for (const obj of this.objects) {
      if (obj.collected) continue;
      const sx = obj.x - camLeft;
      if (sx < -120 || sx > LOGICAL_W + 140) continue;
      const sy = sampleTerrainY(obj.x, this.biomeIdx) + obj.yOffset;

      if (obj.kind === 'ramp') {
        ctx.fillStyle = '#FFB703';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx - 44, sy + 6);
        ctx.lineTo(sx + 38, sy - 26);
        ctx.lineTo(sx + 38, sy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (obj.kind === 'mud') {
        ctx.fillStyle = '#7F5539';
        ctx.strokeStyle = '#4A2C1B';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 8, 56, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (obj.kind === 'carwash') {
        ctx.fillStyle = '#7BDFF2';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        roundRectPath(ctx, sx - 44, sy - 116, 14, 120, 5);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, sx + 30, sy - 116, 14, 120, 5);
        ctx.fill();
        ctx.stroke();
        const spin = this.washFoamTimer > 0 ? Math.sin(time * 24) * 5 : 0;
        ctx.fillStyle = '#FF9EBB';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(sx - 24 + spin, sy - 86 + i * 26, 12, 0, Math.PI * 2);
          ctx.arc(sx + 24 - spin, sy - 86 + i * 26, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        drawRoundedCard(ctx, sx - 52, sy - 134, 104, 28, 10, '#7BDFF2', INK, 3);
        drawCrispText(ctx, 'RỬA XE', sx, sy - 120, { size: 13, font: FONT_DISPLAY, color: INK });
      } else if (obj.kind === 'duck') {
        drawRubberDuck(ctx, sx, sy - 8 + (obj.triggered ? -Math.abs(Math.sin(time * 14)) * 22 : 0), 0.78, obj.triggered ? 0.5 : 0);
      } else if (obj.kind === 'star') {
        ctx.save();
        ctx.translate(sx, sy + Math.sin(time * 5 + obj.id) * 6);
        ctx.fillStyle = '#FFD166';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        drawStarPath(ctx, 18);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (obj.kind === 'turbo') {
        ctx.save();
        ctx.translate(sx, sy + Math.sin(time * 6 + obj.id) * 5);
        drawRoundedCard(ctx, -18, -22, 36, 44, 10, '#FF595E', INK, 2);
        drawCrispText(ctx, '⚡', 0, 1, { size: 22, font: FONT_DISPLAY, color: '#FFE066' });
        ctx.restore();
      } else if (obj.kind === 'icecream') {
        ctx.save();
        ctx.translate(sx, sy + Math.sin(time * 4.5 + obj.id) * 5);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillStyle = '#E0A458';
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(9, 0);
        ctx.lineTo(0, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FF9EBB';
        ctx.beginPath();
        ctx.arc(0, -6, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Player's Custom Vehicle on terrain!
    const baseTerrainY = sampleTerrainY(this.worldX, this.biomeIdx);
    const slope = this.airY < -4 ? -this.flipAngle : sampleTerrainSlope(this.worldX, this.biomeIdx);
    const hop = Math.sin(this.hornBounce * Math.PI) * 14;
    ctx.save();
    ctx.translate(290, baseTerrainY + this.airY - 22 - hop);
    ctx.rotate(slope);
    drawCustomVehicle(ctx, this.getVehicle(), 0, 0, 1.05, time, {
      wheelSpin: this.wheelSpin,
      headlights: biome.isNight,
      turbo: this.turboTimer > 0,
      muddy: this.muddy,
    });
    ctx.restore();

    // Top Biome Selector (x = 104..544) & Progress Bar (x = 560..1036), clear of Level pill!
    DRIVE_BIOMES.forEach((b, idx) => {
      const bx = 104 + idx * 112;
      const active = idx === this.biomeIdx;
      drawRoundedCard(ctx, bx, 96, 104, 44, 14, active ? '#FFD166' : 'rgba(255,253,247,0.92)', INK, active ? 4 : 2);
      drawCrispText(ctx, b.label, bx + 52, 119, { size: 13.5, font: FONT_DISPLAY, color: INK });
    });

    const pct = Math.max(0, Math.min(1, (this.worldX - 120) / Math.max(1, this.trackLength - 120)));
    drawRoundedCard(ctx, 560, 96, 476, 44, 16, 'rgba(255,253,247,0.94)', INK, 3);
    ctx.fillStyle = '#EAE0CC';
    roundRectPath(ctx, 582, 112, 370, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#6BCB77';
    roundRectPath(ctx, 582, 112, Math.max(14, 370 * pct), 14, 7);
    ctx.fill();
    drawCrispText(ctx, `★ ${this.raceStars}`, 994, 119, { size: 16, font: FONT_DISPLAY, color: '#E07A22' });

    // Bottom Touch Pedals (y = 618..692, right of Bibo!)
    drawRoundedCard(ctx, 118, 618, 134, 72, 22, this.holdingBrake ? '#FF8A80' : '#FFADAD', INK, this.holdingBrake ? 2 : 5);
    drawCrispText(ctx, 'LÙI', 185, 655, { size: 22, font: FONT_DISPLAY, color: INK });

    drawRoundedCard(ctx, 268, 618, 128, 72, 22, '#FFE599', INK, 5);
    drawCrispText(ctx, 'CÒI!', 332, 655, { size: 22, font: FONT_DISPLAY, color: INK });

    drawRoundedCard(ctx, 412, 618, 154, 72, 22, '#FFD166', INK, 5);
    drawCrispText(ctx, 'NHẢY ⚡', 489, 655, { size: 21, font: FONT_DISPLAY, color: INK });

    drawRoundedCard(ctx, 968, 618, 276, 72, 24, this.holdingGas ? '#4EBA62' : '#6BCB77', INK, this.holdingGas ? 2 : 6);
    drawCrispText(ctx, 'CHẠY! ▶', 1106, 655, { size: 26, font: FONT_DISPLAY, color: '#16301B' });

    if (this.finished) {
      drawRoundedCard(ctx, 420, 264, 440, 220, 30, 'rgba(255,253,247,0.97)', '#2A9D8F', 8);
      drawCrispText(ctx, 'VỀ ĐÍCH RỒI! 🏆', 640, 326, { size: 32, font: FONT_DISPLAY, color: '#E63946' });
      drawCrispText(ctx, `Nhặt được ${this.raceStars} ngôi sao trên đường!`, 640, 372, {
        size: 19,
        font: FONT_DISPLAY,
        color: INK,
      });
      drawRoundedCard(ctx, 515, 408, 250, 56, 18, '#6BCB77', INK, 4);
      drawCrispText(ctx, 'Chặng tiếp >', 640, 437, { size: 21, font: FONT_DISPLAY, color: '#16301B' });
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // Finish modal Next button
    if (this.finished && ev.x >= 515 && ev.x <= 765 && ev.y >= 408 && ev.y <= 464) {
      soundEngine.playPop(1.2);
      this.biomeIdx = (this.biomeIdx + 1) % DRIVE_BIOMES.length;
      this.resetRace(true);
      return;
    }

    // Biome selector row
    if (ev.y >= 92 && ev.y <= 144) {
      for (let i = 0; i < DRIVE_BIOMES.length; i++) {
        const bx = 104 + i * 112;
        if (ev.x >= bx && ev.x <= bx + 104) {
          this.biomeIdx = i;
          soundEngine.playPop(1.05 + i * 0.08);
          this.resetRace(true);
          return;
        }
      }
    }

    // Bottom Touch Pedals
    if (ev.y >= 614 && ev.y <= 698) {
      if (ev.x >= 118 && ev.x <= 252) {
        this.holdingBrake = true;
        this.brakePointerId = ev.id;
        return;
      }
      if (ev.x >= 268 && ev.x <= 396) {
        this.honkHorn();
        return;
      }
      if (ev.x >= 412 && ev.x <= 566) {
        this.triggerJump(true);
        return;
      }
      if (ev.x >= 968 && ev.x <= 1244) {
        this.holdingGas = true;
        this.gasPointerId = ev.id;
        return;
      }
    }

    // Kid-friendly shortcut: tap car to honk, or tap/hold road ahead to drive!
    if (Math.hypot(ev.x - 290, ev.y - (sampleTerrainY(this.worldX, this.biomeIdx) + this.airY - 22)) <= 72) {
      this.honkHorn();
      return;
    }
    if (ev.y > 160 && ev.y < 610 && ev.x > 420) {
      this.holdingGas = true;
      this.gasPointerId = ev.id;
    }
  }

  onPointerMove(_ev: PointerEventData): void {}

  onPointerUp(ev: PointerEventData): void {
    if (ev.id === this.gasPointerId) {
      this.holdingGas = false;
      this.gasPointerId = null;
    }
    if (ev.id === this.brakePointerId) {
      this.holdingBrake = false;
      this.brakePointerId = null;
    }
  }
}
