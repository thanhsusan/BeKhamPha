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
  getVehiclePhysicsStats,
  sampleTerrainY,
  sampleTwoWheelPose,
} from '../data/vehicleWorldData';
import {
  FONT_DISPLAY,
  INK,
  TownActionIconKey,
  drawCrispText,
  drawCustomVehicle,
  drawRoundedCard,
  drawRubberDuck,
  drawSmoothCloud,
  drawTownActionIcon,
  roundRectPath,
} from '../graphics/painter';
import { drawStarPath } from '../engine/particles';

const BIOME_ICONS: TownActionIconKey[] = [
  'biome_sunny',
  'biome_beach',
  'biome_candy',
  'biome_night',
];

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
  private airAngle = 0;
  private airAngVel = 0;
  private prevGroundY = 516;
  private prevSlope = 0;
  private suspY = 0;
  private suspVy = 0;
  private pitchOffset = 0;
  private pitchVel = 0;
  private turboTimer = 0;
  private muddy = false;
  private washFoamTimer = 0;
  private hornBounce = 0;
  private raceStars = 0;
  private finished = false;
  private dustTimer = 0;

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
    return 'Giữ nút chạy để lái xe, bấm nhảy qua dốc nha!';
  }

  private resetRace(speakIntro = false): void {
    this.trackLength = getTrackLength(this.level);
    this.objects = generateTrackObjects(this.trackLength, this.level);
    this.worldX = 120;
    this.speed = 0;
    this.airY = 0;
    this.airVy = 0;
    this.wheelSpin = 0;
    this.airAngle = 0;
    this.airAngVel = 0;
    const pose = sampleTwoWheelPose(this.worldX, this.biomeIdx, 66);
    this.prevGroundY = pose.groundY;
    this.prevSlope = pose.pitch;
    this.suspY = 0;
    this.suspVy = 0;
    this.pitchOffset = 0;
    this.pitchVel = 0;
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
      narration.speak('Giữ nút chạy để lái xe, bấm nhảy qua dốc nha!', {
        clipId: 'town_drive_intro',
        priority: 'intro',
      });
    }
  }

  private triggerJump(boost = false): void {
    if (this.finished) return;
    const stats = getVehiclePhysicsStats(this.getVehicle());
    if (this.airY >= -6) {
      this.airVy = -(stats.jumpVel + (boost ? 75 : 0));
      this.airAngVel = -0.75;
      this.suspVy = -110;
      soundEngine.playBoing();
      const gy = sampleTwoWheelPose(this.worldX, this.biomeIdx, 66).groundY;
      this.app.particles.puffDust(258, gy + 6, 4);
      this.app.particles.puffDust(322, gy + 6, 4);
      if (boost) {
        this.turboTimer = Math.max(this.turboTimer, 1.2);
        this.app.particles.burstStars(290, gy - 24, 6);
      }
    } else if (boost && this.turboTimer <= 0.1) {
      this.turboTimer = 1.1;
      soundEngine.playRocketLaunch();
    }
  }

  private honkHorn(): void {
    const cfg = this.getVehicle();
    this.hornBounce = 1;
    this.suspVy -= 95;
    if (cfg.body === 'fire' || cfg.roof === 'siren') soundEngine.playFireSiren();
    else if (cfg.body === 'ice_cream') soundEngine.playIceCreamJingle();
    else soundEngine.playCarHorn();
    this.app.particles.emitFloatingText(
      295,
      sampleTwoWheelPose(this.worldX, this.biomeIdx, 66).groundY + this.airY - 98,
      'BÍP BÍP!',
      '#FFD166'
    );
  }

  update(dt: number): void {
    const cfg = this.getVehicle();
    const stats = getVehiclePhysicsStats(cfg);

    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.washFoamTimer > 0) this.washFoamTimer = Math.max(0, this.washFoamTimer - dt);
    if (this.hornBounce > 0) this.hornBounce = Math.max(0, this.hornBounce - dt * 3.5);

    // Damped spring suspension always runs smoothly!
    const suspAcc = -stats.springStiffness * this.suspY - stats.springDamping * this.suspVy;
    this.suspVy += suspAcc * dt;
    this.suspY += this.suspVy * dt;
    this.suspY = Math.max(-13, Math.min(13, this.suspY));

    // Damped chassis wheelie/brake pitch
    const pitchAcc = -85 * this.pitchOffset - 11.5 * this.pitchVel;
    this.pitchVel += pitchAcc * dt;
    this.pitchOffset += this.pitchVel * dt;
    this.pitchOffset = Math.max(-0.22, Math.min(0.22, this.pitchOffset));

    if (this.finished) {
      this.speed *= Math.pow(0.08, dt);
      return;
    }

    const mudMult = this.muddy ? stats.mudGrip : 1;
    const maxFwd = (this.turboTimer > 0 ? stats.maxSpeed + 185 : stats.maxSpeed) * mudMult;
    const prevSpeed = this.speed;
    if (this.holdingGas || this.turboTimer > 0) {
      this.speed = Math.min(maxFwd, this.speed + (this.turboTimer > 0 ? stats.accel + 240 : stats.accel) * dt);
    } else if (this.holdingBrake) {
      this.speed = Math.max(-190, this.speed - 480 * dt);
    } else {
      this.speed *= Math.pow(0.2, dt);
      if (Math.abs(this.speed) < 8) this.speed = 0;
    }

    // Acceleration/braking pitch feel (wheelie tilt!)
    const accelRatio = Math.max(-1, Math.min(1, (this.speed - prevSpeed) / Math.max(0.008, dt) / 480));
    this.pitchVel -= accelRatio * 1.9 * dt;

    // Two-wheel slope feel
    const prevPose = sampleTwoWheelPose(this.worldX, this.biomeIdx, 66);
    if (this.airY >= -2 && Math.abs(this.speed) > 10) {
      this.speed -= Math.sin(prevPose.pitch) * 110 * dt;
    }

    this.worldX = Math.max(60, Math.min(this.trackLength + 120, this.worldX + this.speed * dt));
    this.wheelSpin += (this.speed / (cfg.wheel === 'monster' ? 32 : 26)) * dt;

    const newPose = sampleTwoWheelPose(this.worldX, this.biomeIdx, 66);
    const groundDelta = newPose.groundY - this.prevGroundY;
    const slopeDelta = newPose.pitch - this.prevSlope;

    // Natural crest launch & gentle suspension bump on steep rollers
    if (this.airY >= -1 && this.airVy >= 0) {
      if (this.speed > 260 && groundDelta > 1.8 && slopeDelta > 0.015) {
        this.airVy = -Math.min(260, this.speed * 0.42);
        this.airAngle = newPose.pitch;
        this.airAngVel = -0.35;
      } else {
        this.suspVy += groundDelta * 18;
      }
    }

    // Vertical jump & landing spring physics
    if (this.airY < 0 || this.airVy < 0) {
      this.airVy += 1160 * dt;
      this.airY += this.airVy * dt;
      this.airAngle += this.airAngVel * dt;
      // Gently level toward horizon while descending
      this.airAngVel += (newPose.pitch - this.airAngle) * 3.2 * dt;
      this.airAngVel *= Math.pow(0.28, dt);

      if (this.airY >= 0) {
        const impact = Math.max(0, this.airVy);
        this.airY = 0;
        this.airVy = 0;
        this.airAngle = newPose.pitch;
        this.airAngVel = 0;
        this.suspVy += Math.min(340, impact * 0.48);
        this.app.particles.puffDust(258, newPose.rearY + 6, 4);
        this.app.particles.puffDust(322, newPose.frontY + 6, 4);
        if (impact > 180) {
          soundEngine.playWoodClack(Math.min(0.45, impact / 950), 0.78);
        }
      }
    }

    // Tire dust trail when accelerating fast on ground
    this.dustTimer -= dt;
    if (this.airY >= -2 && Math.abs(this.speed) > 190 && this.dustTimer <= 0) {
      this.dustTimer = this.turboTimer > 0 ? 0.06 : 0.14;
      this.app.particles.puffDust(248, newPose.rearY + 6, 2);
      if (this.turboTimer > 0) {
        this.app.particles.emitFlame(226, newPose.rearY - 12);
      }
    }

    this.prevGroundY = newPose.groundY;
    this.prevSlope = newPose.pitch;

    // Track object interactions
    const carY = newPose.groundY + this.airY - 22;
    const screenCarX = 290;
    for (const obj of this.objects) {
      if (obj.collected) continue;
      const dx = obj.x - this.worldX;
      if (Math.abs(dx) > 58) continue;

      const objY = sampleTerrainY(obj.x, this.biomeIdx) + obj.yOffset;
      if (obj.kind === 'ramp' && !obj.triggered && this.airY >= -12 && this.speed > 90) {
        obj.triggered = true;
        this.airVy = -(stats.jumpVel + 125);
        this.airAngle = -0.28;
        this.airAngVel = -1.6;
        this.suspVy = -140;
        this.turboTimer = Math.max(this.turboTimer, 1.0);
        soundEngine.playBoing();
        this.app.particles.burstStars(screenCarX, carY - 12, 8);
        this.app.particles.emitFloatingText(screenCarX + 20, carY - 64, 'VÚT LÊN!', '#FFB703');
      } else if (obj.kind === 'mud' && !obj.triggered && this.airY >= -14) {
        obj.triggered = true;
        this.muddy = true;
        this.suspVy += 110;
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
          this.turboTimer = 2.2;
          this.pitchVel -= 1.6;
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

  private renderBiomeScenery(ctx: CanvasRenderingContext2D, time: number): void {
    const biome = DRIVE_BIOMES[this.biomeIdx];

    if (biome.id === 'sunny') {
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(1120, 178, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSmoothCloud(ctx, ((220 - this.worldX * 0.08) % 1560 + 1560) % 1560 - 120, 180, 0.88);
      drawSmoothCloud(ctx, ((840 - this.worldX * 0.06) % 1560 + 1560) % 1560 - 120, 204, 0.72);
    } else if (biome.id === 'beach') {
      ctx.fillStyle = '#FFE082';
      ctx.beginPath();
      ctx.arc(1080, 182, 34, 0, Math.PI * 2);
      ctx.fill();
      // Sparkling ocean band
      ctx.fillStyle = '#48CAE4';
      ctx.fillRect(-120, 346, LOGICAL_W + 240, 150);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      for (let i = 0; i < 8; i++) {
        const wx = ((i * 210 - this.worldX * 0.14) % 1560 + 1560) % 1560 - 100;
        ctx.fillRect(wx, 368 + (i % 3) * 20, 48, 4);
      }
      drawSmoothCloud(ctx, ((340 - this.worldX * 0.07) % 1560 + 1560) % 1560 - 120, 176, 0.84);
    } else if (biome.id === 'candy') {
      // Soft distant rainbow arch
      const rColors = ['#FF9EBB', '#FFD166', '#8CE99A', '#9CE3FF'];
      rColors.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 14;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(640, 420, 340 - i * 16, Math.PI, Math.PI * 2);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      drawSmoothCloud(ctx, ((260 - this.worldX * 0.07) % 1560 + 1560) % 1560 - 120, 186, 0.9);
    } else {
      // Starfield & moon
      ctx.fillStyle = '#FFE599';
      for (let i = 0; i < 28; i++) {
        const sx = (i * 193 + 40) % LOGICAL_W;
        const sy = (i * 79 + 90) % 270;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8 + Math.sin(time * 3 + i) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(1090, 184, 30, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layer 2: Far parallax hills (0.2x)
    ctx.fillStyle = biome.hillColor;
    ctx.beginPath();
    ctx.moveTo(-120, LOGICAL_H + 80);
    for (let sx = -120; sx <= LOGICAL_W + 140; sx += 40) {
      const wx = sx + this.worldX * 0.2;
      const hy = 380 + Math.sin(wx * 0.004) * 34 + Math.cos(wx * 0.0085) * 18;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(LOGICAL_W + 140, LOGICAL_H + 80);
    ctx.closePath();
    ctx.fill();

    // Layer 3: Midground signature props (0.45x)
    for (let i = 0; i < 6; i++) {
      const px = ((i * 310 - this.worldX * 0.45) % 1860 + 1860) % 1860 - 160;
      const py = 438 + Math.sin((px + this.worldX * 0.45) * 0.005) * 18;

      if (biome.id === 'sunny') {
        if (i % 2 === 0) {
          // Spinning windmill
          ctx.fillStyle = '#FFF3D6';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(px - 18, py + 18);
          ctx.lineTo(px - 10, py - 46);
          ctx.lineTo(px + 10, py - 46);
          ctx.lineTo(px + 18, py + 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.save();
          ctx.translate(px, py - 44);
          ctx.rotate(time * 1.4 + i);
          ctx.fillStyle = '#FF758F';
          for (let b = 0; b < 4; b++) {
            ctx.rotate(Math.PI * 0.5);
            roundRectPath(ctx, -4, -34, 8, 30, 3);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        } else {
          // Cozy cottage
          ctx.fillStyle = '#FFFDF7';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          roundRectPath(ctx, px - 22, py - 18, 44, 34, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#E07A5F';
          ctx.beginPath();
          ctx.moveTo(px - 28, py - 16);
          ctx.lineTo(px, py - 42);
          ctx.lineTo(px + 28, py - 16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (biome.id === 'beach') {
        // Palm tree silhouette
        ctx.strokeStyle = '#9E611E';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(px, py + 24);
        ctx.quadraticCurveTo(px + 10, py - 24, px - 4, py - 58);
        ctx.stroke();
        ctx.fillStyle = '#52B788';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        for (const a of [-0.9, -0.35, 0.35, 0.95]) {
          ctx.save();
          ctx.translate(px - 4, py - 58);
          ctx.rotate(a + Math.sin(time * 2 + i) * 0.05);
          ctx.beginPath();
          ctx.ellipse(18, 0, 20, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (biome.id === 'candy') {
        // Giant swirling lollipop
        ctx.fillStyle = '#FFFDF7';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(px - 4, py - 42, 8, 66);
        ctx.strokeRect(px - 4, py - 42, 8, 66);
        ctx.fillStyle = i % 2 === 0 ? '#FF9EBB' : '#72EFDD';
        ctx.beginPath();
        ctx.arc(px, py - 52, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#FFFDF7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py - 52, 13, 0, Math.PI * 1.4);
        ctx.stroke();
      } else {
        // Lit city skyline towers
        const h = 70 + (i % 3) * 34;
        ctx.fillStyle = '#233B5D';
        ctx.strokeStyle = '#15253B';
        ctx.lineWidth = 2;
        roundRectPath(ctx, px - 28, py + 24 - h, 56, h, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE082';
        for (let r = 0; r < Math.floor(h / 24); r++) {
          ctx.fillRect(px - 16, py + 32 - h + r * 20, 10, 10);
          ctx.fillRect(px + 6, py + 32 - h + r * 20, 10, 10);
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const biome = DRIVE_BIOMES[this.biomeIdx];
    fillFullBackdrop(ctx, biome.skyTop, biome.skyBot);
    this.renderBiomeScenery(ctx, time);

    // Foreground Terrain & Paved Asphalt Road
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

    // Shoulder curbing
    ctx.strokeStyle = biome.isNight ? '#64748B' : '#FFFDF7';
    ctx.lineWidth = 42;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let sx = -120; sx <= LOGICAL_W + 140; sx += 22) {
      const ry = sampleTerrainY(camLeft + sx, this.biomeIdx) + 12;
      if (sx === -120) ctx.moveTo(sx, ry);
      else ctx.lineTo(sx, ry);
    }
    ctx.stroke();

    // Thick asphalt road surface
    ctx.strokeStyle = biome.roadColor;
    ctx.lineWidth = 34;
    ctx.stroke();

    // Dashed yellow center stripe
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

    // Roadside glowing streetlamps in Night biome
    if (biome.isNight) {
      for (let lx = 260; lx <= this.trackLength; lx += 380) {
        const sx = lx - camLeft;
        if (sx < -60 || sx > LOGICAL_W + 60) continue;
        const gy = sampleTerrainY(lx, this.biomeIdx);
        ctx.fillStyle = '#475569';
        ctx.fillRect(sx - 3, gy - 88, 6, 92);
        ctx.fillStyle = 'rgba(255, 232, 130, 0.25)';
        ctx.beginPath();
        ctx.arc(sx, gy - 88, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF5B8';
        ctx.beginPath();
        ctx.arc(sx, gy - 88, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Checkered Twin-Post Finish Arch
    const finishSX = this.trackLength - camLeft;
    if (finishSX > -120 && finishSX < LOGICAL_W + 140) {
      const fy = sampleTerrainY(this.trackLength, this.biomeIdx);
      ctx.fillStyle = '#3B312B';
      ctx.fillRect(finishSX - 6, fy - 146, 12, 150);
      ctx.fillRect(finishSX + 74, fy - 146, 12, 150);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 5; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#FFFFFF' : '#3B312B';
          ctx.fillRect(finishSX + 6 + col * 14, fy - 142 + row * 14, 14, 14);
        }
      }
      drawCrispText(ctx, 'ĐÍCH ★', finishSX + 41, fy - 160, {
        size: 18,
        font: FONT_DISPLAY,
        color: '#E63946',
      });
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
        ctx.moveTo(sx - 46, sy + 6);
        ctx.lineTo(sx + 40, sy - 28);
        ctx.lineTo(sx + 40, sy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Animated boost chevron on ramp
        ctx.strokeStyle = '#FFFDF7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy - 2);
        ctx.lineTo(sx + 10, sy - 10);
        ctx.lineTo(sx + 4, sy + 2);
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
        // Upgraded shimmering foam roller arch
        ctx.fillStyle = '#7BDFF2';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        roundRectPath(ctx, sx - 46, sy - 120, 14, 124, 5);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, sx + 32, sy - 120, 14, 124, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(144, 224, 239, 0.45)';
        ctx.fillRect(sx - 30, sy - 108, 60, 108);
        const spin = Math.sin(time * 8) * 3;
        ctx.fillStyle = '#FF9EBB';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(sx - 24 + spin, sy - 86 + i * 26, 12, 0, Math.PI * 2);
          ctx.arc(sx + 24 - spin, sy - 86 + i * 26, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        drawRoundedCard(ctx, sx - 54, sy - 138, 108, 28, 10, '#7BDFF2', INK, 3);
        drawCrispText(ctx, 'RỬA XE', sx, sy - 124, { size: 13, font: FONT_DISPLAY, color: INK });
      } else if (obj.kind === 'duck') {
        drawRubberDuck(
          ctx,
          sx,
          sy - 8 + (obj.triggered ? -Math.abs(Math.sin(time * 14)) * 22 : 0),
          0.78,
          obj.triggered ? 0.5 : 0
        );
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
        drawRoundedCard(ctx, -20, -24, 40, 48, 12, '#FF595E', INK, 3);
        drawTownActionIcon(ctx, 'turbo_train', 0, 0, 28, time);
        ctx.restore();
      } else if (obj.kind === 'icecream') {
        ctx.save();
        ctx.translate(sx, sy + Math.sin(time * 4.5 + obj.id) * 5);
        drawTownActionIcon(ctx, 'station_ice', 0, 0, 36, time);
        ctx.restore();
      }
    }

    // Player's Custom Vehicle with dual-wheel pitch & live spring suspension!
    const pose = sampleTwoWheelPose(this.worldX, this.biomeIdx, 66);
    const angle = this.airY < -2 ? this.airAngle : pose.pitch;
    const hop = Math.sin(this.hornBounce * Math.PI) * 14;
    const shadowScale = Math.max(0.32, Math.min(1, 1 + this.airY / 260));

    ctx.save();
    ctx.translate(290, pose.groundY + this.airY - 22 - hop);
    ctx.rotate(angle);
    drawCustomVehicle(ctx, this.getVehicle(), 0, 0, 1.06, time, {
      wheelSpin: this.wheelSpin,
      headlights: biome.isNight,
      turbo: this.turboTimer > 0,
      muddy: this.muddy,
      suspY: this.suspY,
      chassisPitch: this.pitchOffset,
      shadowScale,
    });
    ctx.restore();

    // Top Illustrated Biome Selector (x=104..552)
    DRIVE_BIOMES.forEach((b, idx) => {
      const bx = 104 + idx * 112;
      const active = idx === this.biomeIdx;
      drawRoundedCard(
        ctx,
        bx,
        92,
        106,
        48,
        14,
        active ? '#FFD166' : 'rgba(255,253,247,0.94)',
        active ? '#E09F3E' : INK,
        active ? 4 : 2
      );
      drawTownActionIcon(ctx, BIOME_ICONS[idx], bx + 20, 116, 24, time);
      drawCrispText(ctx, b.label, bx + 66, 117, { size: 12.5, font: FONT_DISPLAY, color: INK });
    });

    // Live Progress Bar featuring mini player car!
    const pct = Math.max(0, Math.min(1, (this.worldX - 120) / Math.max(1, this.trackLength - 120)));
    drawRoundedCard(ctx, 560, 92, 476, 48, 16, 'rgba(255,253,247,0.95)', INK, 3);
    ctx.fillStyle = '#EAE0CC';
    roundRectPath(ctx, 580, 110, 356, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#6BCB77';
    roundRectPath(ctx, 580, 110, Math.max(16, 356 * pct), 14, 7);
    ctx.fill();
    drawTownActionIcon(ctx, 'flag', 944, 116, 22, time);
    drawCustomVehicle(ctx, this.getVehicle(), 586 + 344 * pct, 112, 0.28, time, {
      wheelSpin: this.wheelSpin,
      shadowScale: 0.3,
    });
    drawCrispText(ctx, `★ ${this.raceStars}`, 998, 117, { size: 16, font: FONT_DISPLAY, color: '#E07A22' });

    // Bottom Illustrated Touch Pedals (clear of Bibo!)
    drawRoundedCard(ctx, 118, 616, 134, 74, 22, this.holdingBrake ? '#FF8A80' : '#FFADAD', INK, this.holdingBrake ? 2 : 5);
    drawTownActionIcon(ctx, 'reverse', 152, 653, 28, time);
    drawCrispText(ctx, 'LÙI', 202, 654, { size: 22, font: FONT_DISPLAY, color: INK });

    drawRoundedCard(ctx, 266, 616, 130, 74, 22, '#FFE599', INK, 5);
    drawTownActionIcon(ctx, 'horn', 300, 653, 28, time);
    drawCrispText(ctx, 'CÒI', 350, 654, { size: 22, font: FONT_DISPLAY, color: INK });

    drawRoundedCard(ctx, 410, 616, 154, 74, 22, '#FFD166', INK, 5);
    drawTownActionIcon(ctx, 'jump_boost', 446, 653, 30, time);
    drawCrispText(ctx, 'NHẢY', 506, 654, { size: 21, font: FONT_DISPLAY, color: INK });

    drawRoundedCard(ctx, 972, 616, 276, 74, 24, this.holdingGas ? '#4EBA62' : '#6BCB77', INK, this.holdingGas ? 2 : 6);
    drawTownActionIcon(ctx, 'gas', 1032, 653, 34, time);
    drawCrispText(ctx, 'CHẠY!', 1134, 654, { size: 28, font: FONT_DISPLAY, color: '#16301B' });

    if (this.finished) {
      drawRoundedCard(ctx, 420, 264, 440, 220, 30, 'rgba(255,253,247,0.97)', '#2A9D8F', 8);
      drawTownActionIcon(ctx, 'flag', 640, 304, 34, time);
      drawCrispText(ctx, 'VỀ ĐÍCH RỒI!', 640, 348, { size: 32, font: FONT_DISPLAY, color: '#E63946' });
      drawCrispText(ctx, `Nhặt được ${this.raceStars} ngôi sao trên đường!`, 640, 386, {
        size: 19,
        font: FONT_DISPLAY,
        color: INK,
      });
      drawRoundedCard(ctx, 515, 414, 250, 56, 18, '#6BCB77', INK, 4);
      drawCrispText(ctx, 'Chặng tiếp', 626, 443, { size: 21, font: FONT_DISPLAY, color: '#16301B' });
      drawTownActionIcon(ctx, 'arrow_right', 718, 442, 20, time);
    }
  }

  onPointerDown(ev: PointerEventData): void {
    if (this.finished && ev.x >= 515 && ev.x <= 765 && ev.y >= 414 && ev.y <= 470) {
      soundEngine.playPop(1.2);
      this.biomeIdx = (this.biomeIdx + 1) % DRIVE_BIOMES.length;
      this.resetRace(true);
      return;
    }

    if (ev.y >= 90 && ev.y <= 144) {
      for (let i = 0; i < DRIVE_BIOMES.length; i++) {
        const bx = 104 + i * 112;
        if (ev.x >= bx && ev.x <= bx + 106) {
          this.biomeIdx = i;
          soundEngine.playPop(1.05 + i * 0.08);
          this.resetRace(true);
          return;
        }
      }
    }

    if (ev.y >= 612 && ev.y <= 698) {
      if (ev.x >= 118 && ev.x <= 252) {
        this.holdingBrake = true;
        this.brakePointerId = ev.id;
        return;
      }
      if (ev.x >= 266 && ev.x <= 396) {
        this.honkHorn();
        return;
      }
      if (ev.x >= 410 && ev.x <= 564) {
        this.triggerJump(true);
        return;
      }
      if (ev.x >= 972 && ev.x <= 1248) {
        this.holdingGas = true;
        this.gasPointerId = ev.id;
        return;
      }
    }

    if (Math.hypot(ev.x - 290, ev.y - (sampleTwoWheelPose(this.worldX, this.biomeIdx, 66).groundY + this.airY - 22)) <= 76) {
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
