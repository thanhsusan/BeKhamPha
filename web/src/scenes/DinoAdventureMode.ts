import { GameApp, PointerEventData, fillFullBackdrop } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  ADVENTURE_BIOMES,
  DinoPartnerState,
  DinoTrackItem,
  generateAdventureItems,
  getAdventureLength,
  getDinoSpecies,
  sampleDinoTerrainSlope,
  sampleDinoTerrainY,
} from '../data/dinoWorldData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawDinoEgg,
  drawDinoFoodItem,
  drawDinoSpecies,
  drawPterodactyl,
  drawRoundedCard,
  drawSmoothCloud,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';
import { drawStarPath } from '../engine/particles';

export class DinoAdventureMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private getPartner: () => DinoPartnerState;

  private biomeIdx = 0;
  private trackLength = 2800;
  private items: DinoTrackItem[] = [];

  private worldX = 140;
  private speed = 0;
  private airY = 0;
  private airVy = 0;
  private flipAngle = 0;
  private turboTimer = 0;
  private dirty = false;
  private eggsFound = 0;
  private eggsTotal = 4;
  private starsFound = 0;
  private finished = false;
  private finishTimer = 0;
  private bounceAnim = 0;

  private holdingRun = false;
  private runPointerId: number | null = null;

  private pteroX = 960;
  private pteroBonusReady = true;

  private readonly dinoScreenX = 320;
  private timers: number[] = [];

  constructor(getPartner: () => DinoPartnerState) {
    this.getPartner = getPartner;
  }

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    this.resetRun(speakIntro);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.resetRun(false);
  }

  exit(): void {
    this.clearTimers();
    this.holdingRun = false;
    this.runPointerId = null;
  }

  getRepeatInstruction(): string {
    return 'Giữ nút CHẠY để khủng long phiêu lưu, bấm NHẢY nhặt trứng vàng và về tổ nha!';
  }

  private clearTimers(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
  }

  private resetRun(speakIntro = false): void {
    this.trackLength = getAdventureLength(this.level);
    this.items = generateAdventureItems(this.trackLength, this.level);
    this.eggsTotal = this.items.filter((i) => i.kind === 'egg').length;
    this.worldX = 140;
    this.speed = 0;
    this.airY = 0;
    this.airVy = 0;
    this.flipAngle = 0;
    this.turboTimer = 0;
    this.dirty = !this.getPartner().clean;
    this.eggsFound = 0;
    this.starsFound = 0;
    this.finished = false;
    this.finishTimer = 0;
    this.holdingRun = false;
    this.runPointerId = null;
    this.pteroX = 960;
    this.pteroBonusReady = true;

    if (speakIntro) {
      const biome = ADVENTURE_BIOMES[this.biomeIdx];
      narration.speak(`Phiêu lưu ${biome.name}! Giữ nút chạy để cứu trứng vàng nha!`, {
        priority: 'intro',
      });
    }
  }

  private triggerJumpAndRoar(): void {
    if (this.finished) return;
    if (this.airY < 16) {
      this.airVy = 610;
      soundEngine.playBoing();
      soundEngine.playDinoRoar();
    } else {
      soundEngine.playDinoRoar();
    }
    this.bounceAnim = 18;
    // Roar-smash any rock directly ahead!
    for (const item of this.items) {
      if (item.kind === 'rock' && !item.collected) {
        const dist = item.x - this.worldX;
        if (dist > -30 && dist < 170) {
          item.collected = true;
          soundEngine.playCrunch();
          this.app.particles.burstConfetti(
            this.dinoScreenX + dist,
            sampleDinoTerrainY(item.x, this.biomeIdx) - 24,
            16
          );
          this.starsFound += 1;
        }
      }
    }
  }

  update(dt: number): void {
    this.bounceAnim = Math.max(0, this.bounceAnim - dt * 60);
    this.pteroX -= dt * 78;
    if (this.pteroX < -120) {
      this.pteroX = LOGICAL_W + 120;
      this.pteroBonusReady = true;
    }

    if (this.finished) {
      this.finishTimer += dt;
      return;
    }

    // Turbo countdown
    if (this.turboTimer > 0) {
      this.turboTimer = Math.max(0, this.turboTimer - dt);
    }

    // Forward motion
    const targetSpeed = this.holdingRun || this.turboTimer > 0
      ? this.turboTimer > 0
        ? 430
        : this.dirty
          ? 245
          : 315
      : 0;
    const accel = targetSpeed > this.speed ? 620 : 780;
    if (this.speed < targetSpeed) {
      this.speed = Math.min(targetSpeed, this.speed + accel * dt);
    } else {
      this.speed = Math.max(targetSpeed, this.speed - accel * dt);
    }

    this.worldX = Math.min(this.trackLength, this.worldX + this.speed * dt);

    // Jump gravity
    if (this.airY > 0 || this.airVy > 0) {
      this.airVy -= 1460 * dt;
      this.airY += this.airVy * dt;
      if (this.airY <= 0) {
        this.airY = 0;
        this.airVy = 0;
        this.flipAngle = 0;
      }
    }
    if (this.flipAngle > 0) {
      this.flipAngle = Math.max(0, this.flipAngle - dt * Math.PI * 2.8);
    }

    const groundY = sampleDinoTerrainY(this.worldX, this.biomeIdx);
    const dinoFootY = groundY - this.airY;

    // Item collisions
    for (const item of this.items) {
      const dx = item.x - this.worldX;
      if (Math.abs(dx) > 95) continue;

      if (item.kind === 'egg' && !item.collected) {
        const iy = sampleDinoTerrainY(item.x, this.biomeIdx) + item.yOffset;
        if (Math.abs(dx) < 62 && Math.abs(dinoFootY - 38 - iy) < 88) {
          item.collected = true;
          this.eggsFound += 1;
          soundEngine.playEggCrack();
          soundEngine.playPop(1.15);
          this.app.particles.burstStars(this.dinoScreenX + dx, iy, 12);
          this.app.particles.spawn({
            x: this.dinoScreenX + dx,
            y: iy - 28,
            vy: -70,
            size: 24,
            color: '#FFB703',
            maxLife: 0.85,
            gravity: 0,
            kind: 'floatText',
            text: '+1 Trứng',
          });
        }
      } else if (item.kind === 'star' && !item.collected) {
        const iy = sampleDinoTerrainY(item.x, this.biomeIdx) + item.yOffset;
        if (Math.abs(dx) < 62 && Math.abs(dinoFootY - 40 - iy) < 86) {
          item.collected = true;
          this.starsFound += 1;
          soundEngine.playPop(1.25);
          this.app.particles.burstStars(this.dinoScreenX + dx, iy, 8);
        }
      } else if (item.kind === 'mushroom' && !item.triggered && this.airY < 28 && Math.abs(dx) < 46) {
        item.triggered = true;
        this.airVy = 820;
        this.flipAngle = Math.PI * 2;
        soundEngine.playBoing();
        soundEngine.playGiggle();
        this.app.particles.burstConfetti(this.dinoScreenX + dx, groundY - 24, 14);
      } else if (item.kind === 'chili' && !item.collected && Math.abs(dx) < 58 && this.airY < 110) {
        item.collected = true;
        this.turboTimer = 2.6;
        soundEngine.playRocketLaunch();
        this.app.particles.burstConfetti(this.dinoScreenX + dx, groundY - 50, 18);
        narration.speak('Ớt siêu cay! Chạy vèo vèo!', { priority: 'chatter' });
      } else if (item.kind === 'mud' && !item.triggered && Math.abs(dx) < 48 && this.airY < 22) {
        item.triggered = true;
        this.dirty = true;
        soundEngine.playSplash();
        soundEngine.playGiggle();
        this.app.particles.spawn({
          x: this.dinoScreenX,
          y: groundY - 24,
          vy: -60,
          size: 22,
          color: '#8D5A2B',
          maxLife: 0.9,
          gravity: 0,
          kind: 'floatText',
          text: 'Dính bùn rồi!',
        });
      } else if (item.kind === 'waterfall' && !item.triggered && Math.abs(dx) < 58) {
        item.triggered = true;
        if (this.dirty) {
          this.dirty = false;
          this.starsFound += 1;
        }
        soundEngine.playWashFoam();
        for (let i = 0; i < 10; i++) {
          this.app.particles.spawn({
            x: this.dinoScreenX + (Math.random() - 0.5) * 60,
            y: groundY - 60 - Math.random() * 60,
            vx: (Math.random() - 0.5) * 90,
            vy: -40 - Math.random() * 80,
            size: 11 + Math.random() * 8,
            color: '#E0F7FA',
            maxLife: 0.75,
            gravity: -20,
            kind: 'bubble',
          });
        }
      } else if (item.kind === 'rock' && !item.collected && Math.abs(dx) < 44 && this.airY < 46) {
        item.collected = true;
        if (this.turboTimer > 0) {
          this.starsFound += 1;
          soundEngine.playCrunch();
          this.app.particles.burstConfetti(this.dinoScreenX + dx, groundY - 24, 18);
        } else {
          this.airVy = 360;
          soundEngine.playBoing();
          this.app.particles.burstStars(this.dinoScreenX + dx, groundY - 28, 6);
        }
      }
    }

    // Finish line — Nest Celebration!
    if (this.worldX >= this.trackLength) {
      this.finished = true;
      this.speed = 0;
      this.holdingRun = false;
      store.addStars('dino', 3);
      store.recordWorldWin('dino', 1);
      soundEngine.playSuccessFanfare();
      soundEngine.playPartyHorn();
      this.app.particles.burstConfetti(640, 260, 38);
      narration.speak(`Tuyệt vời! Con đã cứu được ${this.eggsFound} quả trứng vàng về tổ!`, {
        priority: 'essential',
      });
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const biome = ADVENTURE_BIOMES[this.biomeIdx];
    const camX = this.worldX - this.dinoScreenX;

    // Sky
    fillFullBackdrop(ctx, biome.skyTop, biome.skyBottom);

    // Sun / Moon
    ctx.fillStyle = biome.id === 'lagoon' ? '#FFF6D6' : '#FFE680';
    ctx.beginPath();
    ctx.arc(980, 178, 46, 0, Math.PI * 2);
    ctx.fill();

    // Parallax clouds
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 380 - camX * 0.14) % 1540 + 1540) % 1540 - 120;
      drawSmoothCloud(ctx, cx, 138 + (i % 2) * 34, 0.85 + (i % 2) * 0.18);
    }

    // Far parallax hills
    ctx.fillStyle = biome.hillFar;
    ctx.beginPath();
    ctx.moveTo(-120, LOGICAL_H);
    for (let sx = -120; sx <= LOGICAL_W + 120; sx += 80) {
      const wx = sx + camX * 0.25;
      const hy = 408 + Math.sin(wx * 0.0028) * 58 + Math.cos(wx * 0.006) * 20;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(LOGICAL_W + 120, LOGICAL_H + 80);
    ctx.lineTo(-120, LOGICAL_H + 80);
    ctx.closePath();
    ctx.fill();

    // Near parallax hills
    ctx.fillStyle = biome.hillNear;
    ctx.beginPath();
    ctx.moveTo(-120, LOGICAL_H);
    for (let sx = -120; sx <= LOGICAL_W + 120; sx += 60) {
      const wx = sx + camX * 0.5;
      const hy = 456 + Math.sin(wx * 0.0042 + 1.1) * 42;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(LOGICAL_W + 120, LOGICAL_H + 80);
    ctx.lineTo(-120, LOGICAL_H + 80);
    ctx.closePath();
    ctx.fill();

    // Ambient pterodactyl
    drawPterodactyl(ctx, this.pteroX, 178 + Math.sin(time * 2.2) * 12, 0.72, time, null);
    if (this.pteroBonusReady) {
      ctx.save();
      ctx.translate(this.pteroX, 208 + Math.sin(time * 2.2) * 12);
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      drawStarPath(ctx, 13);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Playable terrain curve
    ctx.fillStyle = verticalGrad(ctx, 440, LOGICAL_H, biome.groundTop, 14, -22);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-120, LOGICAL_H + 80);
    for (let sx = -120; sx <= LOGICAL_W + 120; sx += 24) {
      ctx.lineTo(sx, sampleDinoTerrainY(sx + camX, this.biomeIdx));
    }
    ctx.lineTo(LOGICAL_W + 120, LOGICAL_H + 80);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // World items
    for (const item of this.items) {
      const sx = item.x - camX;
      if (sx < -140 || sx > LOGICAL_W + 140) continue;
      const gy = sampleDinoTerrainY(item.x, this.biomeIdx);

      if (item.kind === 'egg' && !item.collected) {
        const bob = Math.sin(time * 3.8 + item.id) * 6;
        drawDinoEgg(ctx, sx, gy + item.yOffset + bob, 0.68, 0, item.color ?? '#FFD166');
      } else if (item.kind === 'star' && !item.collected) {
        ctx.save();
        ctx.translate(sx, gy + item.yOffset + Math.sin(time * 5 + item.id) * 4);
        ctx.rotate(time * 1.4 + item.id);
        ctx.fillStyle = '#FFD166';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        drawStarPath(ctx, 18);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (item.kind === 'mushroom') {
        ctx.save();
        ctx.translate(sx, gy);
        const sq = item.triggered ? 0.72 + Math.sin(time * 14) * 0.1 : 1;
        ctx.scale(1 / sq, sq);
        ctx.fillStyle = '#FFF5DC';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        roundRectPath(ctx, -13, -24, 26, 26, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EF476F';
        ctx.beginPath();
        ctx.ellipse(0, -24, 34, 20, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(-14, -33, 5, 0, Math.PI * 2);
        ctx.arc(8, -36, 6, 0, Math.PI * 2);
        ctx.arc(20, -29, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (item.kind === 'chili' && !item.collected) {
        drawDinoFoodItem(ctx, 'chili', sx, gy + item.yOffset + Math.sin(time * 4) * 5, 1.15);
      } else if (item.kind === 'mud') {
        ctx.fillStyle = '#7F5539';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(sx, gy + 6, 48, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#9C6644';
        ctx.beginPath();
        ctx.ellipse(sx - 12, gy + 3, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'waterfall') {
        // Shimmering rainbow waterfall wash gate!
        ctx.save();
        ctx.globalAlpha = 0.72;
        const cols = ['#74C0FC', '#B197FC', '#8CE99A', '#FFE066'];
        cols.forEach((c, idx) => {
          ctx.fillStyle = c;
          ctx.fillRect(sx - 28 + idx * 14, gy - 175, 14, 178);
        });
        ctx.restore();
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(sx - 18, gy - 4, 12, 0, Math.PI * 2);
        ctx.arc(sx + 6, gy - 2, 15, 0, Math.PI * 2);
        ctx.arc(sx + 24, gy - 5, 11, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'rock' && !item.collected) {
        ctx.fillStyle = '#8D99AE';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx - 28, gy + 6);
        ctx.lineTo(sx - 18, gy - 32);
        ctx.lineTo(sx + 6, gy - 40);
        ctx.lineTo(sx + 28, gy - 12);
        ctx.lineTo(sx + 26, gy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#74C69D';
        ctx.beginPath();
        ctx.ellipse(sx - 4, gy - 30, 14, 6, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Finish Line — Giant Warm Nest & Flag
    const finishSx = this.trackLength - camX;
    if (finishSx > -160 && finishSx < LOGICAL_W + 180) {
      const fgy = sampleDinoTerrainY(this.trackLength, this.biomeIdx);
      ctx.save();
      ctx.translate(finishSx, fgy);
      ctx.fillStyle = '#7D5A38';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillRect(-6, -152, 12, 152);
      ctx.strokeRect(-6, -152, 12, 152);
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(6, -148);
      ctx.lineTo(74, -124);
      ctx.lineTo(6, -100);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Giant nest
      ctx.fillStyle = '#C98E4B';
      ctx.beginPath();
      ctx.ellipse(0, 6, 86, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < Math.min(this.eggsFound, 4); i++) {
        drawDinoEgg(ctx, -36 + i * 24, -14, 0.42, this.finished ? 2 : 0, '#FFD166');
      }
      ctx.restore();
    }

    // Player dinosaur (shared partner from Nursery!)
    const partner = this.getPartner();
    const spec = getDinoSpecies(partner.species);
    const groundY = sampleDinoTerrainY(this.worldX, this.biomeIdx);
    const slope = sampleDinoTerrainSlope(this.worldX, this.biomeIdx);
    const runBob = this.speed > 10 && this.airY < 4 ? Math.abs(Math.sin(time * 13)) * 12 : 0;
    const scale = partner.growth === 1 ? 0.96 : partner.growth === 2 ? 1.08 : 1.18;

    ctx.save();
    ctx.translate(this.dinoScreenX, groundY - 38 * scale - this.airY - runBob - this.bounceAnim * 0.4);
    ctx.rotate(slope * 0.45 + this.flipAngle);
    drawDinoSpecies(ctx, partner.species, 0, 0, scale, time * (this.speed > 10 ? 2 : 1), 0, {
      hat: partner.hat,
      shades: partner.shades,
      dirty: this.dirty,
      happy: this.finished || this.turboTimer > 0,
      spicy: this.turboTimer > 0,
      color: spec.color,
    });
    ctx.restore();

    // Top HUD: Biome switcher, Egg/Star counters, Progress bar (all clear of Level pill!)
    drawRoundedCard(ctx, 20, 88, 194, 48, 18, '#FFFDF7', INK, 4);
    drawCrispText(ctx, biome.name, 117, 112, {
      size: 17,
      weight: 700,
      font: FONT_DISPLAY,
      color: INK,
    });

    drawRoundedCard(ctx, 224, 88, 224, 48, 18, '#FFF8E8', INK, 4);
    drawDinoEgg(ctx, 250, 112, 0.34, 0, '#FFD166');
    drawCrispText(ctx, `${this.eggsFound}/${this.eggsTotal}`, 292, 113, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#C97B1A',
    });
    ctx.save();
    ctx.translate(360, 112);
    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    drawStarPath(ctx, 13);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawCrispText(ctx, `${this.starsFound}`, 398, 113, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#C97B1A',
    });

    // Progress bar (x=462..1026)
    const barX = 464;
    const barY = 98;
    const barW = 562;
    const barH = 26;
    drawRoundedCard(ctx, barX, barY, barW, barH, 13, '#FFFDF7', INK, 3);
    const pct = Math.max(0, Math.min(1, (this.worldX - 140) / (this.trackLength - 140)));
    if (pct > 0.01) {
      ctx.fillStyle = '#6BCB77';
      roundRectPath(ctx, barX + 3, barY + 3, (barW - 6) * pct, barH - 6, 10);
      ctx.fill();
    }
    ctx.fillStyle = '#FF9F1C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(barX + 10 + (barW - 20) * pct, barY + barH * 0.5, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bottom-left quick replay (right of Bibo!)
    drawRoundedCard(ctx, 124, 636, 148, 56, 20, '#FFFDF7', INK, 4);
    drawCrispText(ctx, 'Chạy Lại', 198, 665, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#7D5A38',
    });

    // Touch-friendly Jump & Run buttons (bottom-right)
    const jumpDown = this.airY > 10;
    ctx.save();
    ctx.translate(1012, 626);
    ctx.fillStyle = jumpDown ? '#FFC857' : '#FFB703';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawCrispText(ctx, 'NHẢY', 0, -4, {
      size: 22,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });
    drawCrispText(ctx, '& GẦM', 0, 18, {
      size: 14,
      weight: 700,
      font: FONT_BODY,
      color: '#FFFDF7',
    });
    ctx.restore();

    ctx.save();
    ctx.translate(1168, 626);
    const runScale = this.holdingRun ? 0.94 : 1;
    ctx.scale(runScale, runScale);
    ctx.fillStyle = this.holdingRun ? '#2D9B6E' : '#52B788';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawCrispText(ctx, 'CHẠY', 0, 2, {
      size: 26,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });
    ctx.restore();

    // Finish Celebration Overlay
    if (this.finished) {
      ctx.fillStyle = 'rgba(28, 38, 34, 0.35)';
      ctx.fillRect(-120, -80, LOGICAL_W + 240, LOGICAL_H + 160);
      drawRoundedCard(ctx, 320, 172, 640, 368, 32, '#FFFDF7', INK, 6);
      drawCrispText(ctx, 'VỀ TỔ AN TOÀN!', 640, 232, {
        size: 38,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#2D6A4F',
      });
      drawDinoSpecies(
        ctx,
        partner.species,
        640,
        336 + Math.sin(this.finishTimer * 6) * 8,
        1.15,
        time,
        0,
        { hat: partner.hat, shades: partner.shades, happy: true, color: spec.color }
      );
      drawCrispText(
        ctx,
        `Cứu được ${this.eggsFound}/${this.eggsTotal} trứng vàng • +${this.starsFound + 3} sao!`,
        640,
        420,
        {
          size: 22,
          weight: 700,
          font: FONT_BODY,
          color: '#C97B1A',
        }
      );

      drawRoundedCard(ctx, 378, 456, 232, 62, 22, '#FFD166', INK, 4);
      drawCrispText(ctx, 'Chơi Lại', 494, 488, {
        size: 23,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      drawRoundedCard(ctx, 670, 456, 232, 62, 22, '#52B788', INK, 4);
      drawCrispText(ctx, 'Vùng Đất Mới', 786, 488, {
        size: 23,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
      });
    }
  }

  onPointerDown(ev: PointerEventData): void {
    if (this.finished) {
      if (ev.x >= 378 && ev.x <= 610 && ev.y >= 456 && ev.y <= 518) {
        soundEngine.playPop();
        this.resetRun(false);
        return;
      }
      if (ev.x >= 670 && ev.x <= 902 && ev.y >= 456 && ev.y <= 518) {
        this.biomeIdx = (this.biomeIdx + 1) % ADVENTURE_BIOMES.length;
        soundEngine.playPop();
        this.resetRun(true);
        return;
      }
      return;
    }

    // Biome toggle pill
    if (ev.x >= 20 && ev.x <= 214 && ev.y >= 88 && ev.y <= 136) {
      this.biomeIdx = (this.biomeIdx + 1) % ADVENTURE_BIOMES.length;
      soundEngine.playPop();
      this.resetRun(true);
      return;
    }

    // Quick replay
    if (ev.x >= 124 && ev.x <= 272 && ev.y >= 636 && ev.y <= 692) {
      soundEngine.playPop();
      this.resetRun(false);
      return;
    }

    // RUN button
    if (Math.hypot(ev.x - 1168, ev.y - 626) <= 78) {
      this.holdingRun = true;
      this.runPointerId = ev.id;
      return;
    }

    // JUMP & ROAR button
    if (Math.hypot(ev.x - 1012, ev.y - 626) <= 70) {
      this.triggerJumpAndRoar();
      return;
    }

    // Tap flying pterodactyl for bonus star!
    if (this.pteroBonusReady && Math.hypot(ev.x - this.pteroX, ev.y - 186) < 72) {
      this.pteroBonusReady = false;
      this.starsFound += 2;
      soundEngine.playPterodactylCry();
      this.app.particles.burstStars(this.pteroX, 195, 14);
      return;
    }

    // Tapping anywhere in the upper playfield jumps too (kid-friendly!)
    if (ev.y > 140 && ev.y < 590) {
      this.triggerJumpAndRoar();
    }
  }

  onPointerMove(_ev: PointerEventData): void {
    // No continuous drag required in Adventure mode.
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.runPointerId === ev.id) {
      this.holdingRun = false;
      this.runPointerId = null;
    }
  }
}
