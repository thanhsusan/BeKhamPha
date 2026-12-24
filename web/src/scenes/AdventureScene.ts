import { GameApp, PointerEventData, Scene, fillFullBackdrop, fillFullGround } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { getVehiclePhysicsStats } from '../data/vehicleWorldData';
import {
  ADVENTURE_CHAPTERS,
  AdventureSave,
  QuestKind,
  RoadProp,
  generateRoadProps,
  getChapterRoadLength,
  getChapterStopPositions,
  loadAdventureSave,
  sampleAdventureTerrainY,
  sampleAdventureWheelPose,
  saveAdventureSave,
} from '../adventure/adventureData';
import { AdventureQuestController } from '../adventure/adventureQuests';
import { PitStopOverlay } from '../adventure/pitStopOverlay';
import { drawHeartPath, drawStarPath } from '../engine/particles';
import {
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawCustomVehicle,
  drawDinoEgg,
  drawDinoSpecies,
  drawFamilyMember,
  drawGarageOptionIcon,
  drawRoundedCard,
  drawRubberDuck,
  drawSmoothCloud,
  drawTownActionIcon,
  roundRectPath,
} from '../graphics/painter';

type AdventurePhase = 'title' | 'driving' | 'quest' | 'chapter_clear';

export class AdventureScene implements Scene {
  id = 'adventure' as const;
  title = 'Hành Trình Khám Phá';
  hideBackButton = true;
  levelWorldId = 'town' as const;

  private app!: GameApp;
  private save: AdventureSave = loadAdventureSave();
  private level: DifficultyLevel = 1;
  private phase: AdventurePhase = 'title';
  private chapterIdx = 0;
  private roadLength = 2800;
  private stopXs: [number, number] = [950, 1960];
  private stopSolved: [boolean, boolean] = [false, false];
  private finaleSolved = false;
  private props: RoadProp[] = [];

  // Vehicle driving physics state
  private worldX = 140;
  private speed = 0;
  private airY = 0;
  private airVy = 0;
  private wheelSpin = 0;
  private suspY = 0;
  private suspVy = 0;
  private pitchOffset = 0;
  private pitchVel = 0;
  private prevGroundY = 530;
  private prevSlope = 0;
  private muddy = false;
  private washFoamTimer = 0;
  private turboTimer = 0;
  private hornBounce = 0;
  private dustTimer = 0;
  private chapterStars = 0;

  // Input flags
  private holdingGas = false;
  private holdingRev = false;
  private gasPointerId: number | null = null;
  private revPointerId: number | null = null;
  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;

  // Sub-controllers
  private questCtrl: AdventureQuestController;
  private pitStop: PitStopOverlay;
  private activeStopIdx: number | 'finale' = 0;

  constructor() {
    this.chapterIdx = this.save.chapterIdx;
    this.questCtrl = new AdventureQuestController((doneKind) => this.handleQuestComplete(doneKind));
    this.pitStop = new PitStopOverlay({
      onChange: () => saveAdventureSave(this.save),
      onClose: () => {
        saveAdventureSave(this.save);
      },
    });

    this.keyDownHandler = (e: KeyboardEvent) => {
      if (this.phase !== 'driving' || this.pitStop.isOpen()) return;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.holdingGas = true;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.holdingRev = true;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        this.triggerJump(false);
      }
    };
    this.keyUpHandler = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.holdingGas = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.holdingRev = false;
    };
  }

  enter(app: GameApp): void {
    this.app = app;
    this.save = loadAdventureSave();
    this.chapterIdx = Math.max(0, Math.min(ADVENTURE_CHAPTERS.length - 1, this.save.chapterIdx));
    this.level = store.getWorldLevel('town');
    this.phase = 'title';
    this.loadChapter(this.chapterIdx, false);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.keyDownHandler);
      window.addEventListener('keyup', this.keyUpHandler);
    }
    narration.speak('Chào con nha! Bấm nút xanh để lái xe đi phiêu lưu cùng bạn khủng long nào!', {
      clipId: 'adv_title_intro',
      priority: 'intro',
    });
  }

  exit(): void {
    this.holdingGas = false;
    this.holdingRev = false;
    this.gasPointerId = null;
    this.revPointerId = null;
    this.questCtrl.cancel();
    this.pitStop.hide();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keyDownHandler);
      window.removeEventListener('keyup', this.keyUpHandler);
    }
  }

  onBack(): boolean {
    if (this.pitStop.isOpen()) {
      this.pitStop.hide();
      return true;
    }
    return false;
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    if (this.phase === 'driving' || this.phase === 'title') {
      this.loadChapter(this.chapterIdx, false);
    }
  }

  getRepeatInstruction(): string {
    if (this.pitStop.isOpen()) {
      return 'Trạm độ xe nè! Chọn kiểu xe, bánh xe và bạn khủng long rồi bấm lái tiếp nha!';
    }
    if (this.phase === 'title') {
      return 'Chào con nha! Bấm nút xanh để lái xe đi phiêu lưu cùng bạn khủng long nào!';
    }
    if (this.phase === 'quest') {
      return this.questCtrl.getRepeatInfo().text;
    }
    if (this.phase === 'chapter_clear') {
      return 'Hoan hô! Qua chặng rồi! Tặng con quà mới, mình đi tiếp nha!';
    }
    return 'Giữ nút chạy để lái xe, bấm nhảy qua dốc và gom ngôi sao nha!';
  }

  getRepeatClipId(): string | undefined {
    if (this.pitStop.isOpen()) return 'adv_pitstop_intro';
    if (this.phase === 'title') return 'adv_title_intro';
    if (this.phase === 'quest') return this.questCtrl.getRepeatInfo().clipId;
    if (this.phase === 'chapter_clear') return 'adv_chapter_clear';
    return 'adv_drive_tip';
  }

  private loadChapter(idx: number, speakIntro: boolean): void {
    this.chapterIdx = Math.max(0, Math.min(ADVENTURE_CHAPTERS.length - 1, idx));
    this.save.chapterIdx = this.chapterIdx;
    saveAdventureSave(this.save);

    this.roadLength = getChapterRoadLength(this.level);
    this.stopXs = getChapterStopPositions(this.roadLength);
    this.stopSolved = [false, false];
    this.finaleSolved = false;
    this.props = generateRoadProps(this.roadLength, this.chapterIdx, this.level, this.stopXs);

    this.worldX = 150;
    this.speed = 0;
    this.airY = 0;
    this.airVy = 0;
    this.wheelSpin = 0;
    this.suspY = 0;
    this.suspVy = 0;
    this.pitchOffset = 0;
    this.pitchVel = 0;
    const pose = sampleAdventureWheelPose(this.worldX, this.chapterIdx, this.stopXs, this.roadLength);
    this.prevGroundY = pose.groundY;
    this.prevSlope = pose.pitch;
    this.muddy = false;
    this.washFoamTimer = 0;
    this.turboTimer = 0;
    this.hornBounce = 0;
    this.chapterStars = 0;
    this.holdingGas = false;
    this.holdingRev = false;
    this.gasPointerId = null;
    this.revPointerId = null;
    this.questCtrl.cancel();

    if (speakIntro) {
      const ch = ADVENTURE_CHAPTERS[this.chapterIdx];
      narration.speak(ch.introText, { clipId: ch.introClipId, priority: 'intro' });
    }
  }

  private triggerJump(boost = false): void {
    if (this.phase !== 'driving' || this.pitStop.isOpen()) return;
    const stats = getVehiclePhysicsStats(this.save.vehicle);
    if (this.airY >= -6) {
      this.airVy = -(stats.jumpVel + (boost ? 70 : 0));
      this.suspVy = -115;
      soundEngine.playBoing();
      const camX = this.getCameraX();
      const gy = sampleAdventureTerrainY(this.worldX, this.chapterIdx, this.stopXs, this.roadLength);
      this.app.particles.puffDust(this.worldX - camX, gy - 6, 7);
    }
  }

  private handleQuestComplete(kind: QuestKind): void {
    this.phase = 'driving';
    if (this.activeStopIdx === 'finale' || kind === 'family_camp') {
      this.finaleSolved = true;
      this.triggerChapterClear();
      return;
    }
    this.stopSolved[this.activeStopIdx] = true;
    // Gentle boost past cleared obstacle
    this.speed = 260;
    this.turboTimer = 0.7;
    this.worldX = Math.max(this.worldX, this.stopXs[this.activeStopIdx] + 24);
    this.chapterStars += 2;
    this.app.particles.burstStars(this.worldX - this.getCameraX(), 430, 14);
  }

  private triggerChapterClear(): void {
    this.phase = 'chapter_clear';
    this.holdingGas = false;
    this.holdingRev = false;
    this.speed = 0;

    const ch = ADVENTURE_CHAPTERS[this.chapterIdx];
    if (!this.save.completedChapters.includes(this.chapterIdx)) {
      this.save.completedChapters.push(this.chapterIdx);
    }
    if (ch.rewardUnlock.dino && !this.save.rescuedDinos.includes(ch.rewardUnlock.dino)) {
      this.save.rescuedDinos.push(ch.rewardUnlock.dino);
    }
    if (ch.rewardUnlock.paint) {
      this.save.vehicle.paint = ch.rewardUnlock.paint;
    }
    if (ch.rewardUnlock.wheel) {
      this.save.vehicle.wheel = ch.rewardUnlock.wheel;
    }
    if (ch.rewardUnlock.hat) {
      this.save.dinoHat = ch.rewardUnlock.hat;
    }
    if (ch.hasFamilyCampFinale) {
      this.save.tripsCompleted += 1;
    }
    saveAdventureSave(this.save);
    store.recordWorldWin('town', 2);

    this.app.particles.burstConfetti(640, 260, 40);
    narration.speak('Hoan hô! Qua chặng rồi! Tặng con quà mới, mình đi tiếp nha!', {
      clipId: 'adv_chapter_clear',
      priority: 'intro',
    });
  }

  private getCameraX(): number {
    return Math.max(0, Math.min(this.roadLength - LOGICAL_W + 180, this.worldX - 360));
  }

  update(dt: number): void {
    this.pitStop.update(dt);
    if (this.hornBounce > 0) this.hornBounce = Math.max(0, this.hornBounce - dt * 3.5);
    if (this.washFoamTimer > 0) this.washFoamTimer = Math.max(0, this.washFoamTimer - dt);

    if (this.pitStop.isOpen()) return;

    if (this.phase === 'quest') {
      this.questCtrl.update(dt);
      return;
    }

    if (this.phase !== 'driving') {
      // Gentle idle suspension breathing on title / clear screen
      this.suspY = Math.sin(this.app.time * 3.2) * 2.2;
      return;
    }

    const stats = getVehiclePhysicsStats(this.save.vehicle);
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);

    const inMud = this.props.some((p) => p.kind === 'mud' && Math.abs(p.x - this.worldX) < 70);
    const targetMax =
      (this.turboTimer > 0 ? stats.maxSpeed * 1.48 : stats.maxSpeed) *
      (inMud ? stats.mudGrip : 1);

    if (this.holdingGas) {
      this.speed = Math.min(targetMax, this.speed + stats.accel * dt * (this.turboTimer > 0 ? 1.5 : 1));
    } else if (this.holdingRev) {
      this.speed = Math.max(-180, this.speed - stats.accel * 0.9 * dt);
    } else {
      // Smooth rolling drag
      const drag = Math.exp(-dt * 2.8);
      this.speed *= drag;
      if (Math.abs(this.speed) < 6) this.speed = 0;
    }

    this.worldX = Math.max(85, Math.min(this.roadLength - 110, this.worldX + this.speed * dt));
    this.wheelSpin += (this.speed * dt) / 22;

    // Two-wheel spring suspension physics
    const pose = sampleAdventureWheelPose(this.worldX, this.chapterIdx, this.stopXs, this.roadLength);
    const groundDelta = pose.groundY - this.prevGroundY;
    const slopeDelta = pose.pitch - this.prevSlope;
    this.prevGroundY = pose.groundY;
    this.prevSlope = pose.pitch;

    if (this.airY < 0 || this.airVy < 0) {
      this.airVy += 1080 * dt;
      this.airY += this.airVy * dt;
      if (this.airY >= 0) {
        const impact = Math.min(260, Math.abs(this.airVy) * 0.45);
        this.airY = 0;
        this.airVy = 0;
        this.suspVy += impact;
        soundEngine.playWoodClack(0.45, 0.72);
        this.app.particles.puffDust(this.worldX - this.getCameraX(), pose.groundY, 8);
      }
    } else {
      this.suspVy += (groundDelta * 14 - this.suspY * stats.springStiffness - this.suspVy * stats.springDamping) * dt;
      this.suspY = Math.max(-14, Math.min(14, this.suspY + this.suspVy * dt));
      this.pitchVel += (slopeDelta * 12 - this.pitchOffset * 90 - this.pitchVel * 11) * dt;
      this.pitchOffset = Math.max(-0.22, Math.min(0.22, this.pitchOffset + this.pitchVel * dt));
    }

    // Tire dust & mud splashes
    if (this.airY >= -2 && Math.abs(this.speed) > 95) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.1;
        this.app.particles.puffDust(this.worldX - this.getCameraX() - 36, pose.groundY - 4, 2);
      }
    }

    // Check road props
    const camX = this.getCameraX();
    for (const p of this.props) {
      if (p.collected) continue;
      const py = sampleAdventureTerrainY(p.x, this.chapterIdx, this.stopXs, this.roadLength) + p.yOffset;
      const carY = pose.groundY + this.airY - 26;

      if (p.kind === 'ramp' && !p.triggered && Math.abs(p.x - this.worldX) < 42 && this.speed > 75 && this.airY >= -6) {
        p.triggered = true;
        this.triggerJump(true);
      } else if (p.kind === 'star' && Math.hypot(p.x - this.worldX, py - carY) < 62) {
        p.collected = true;
        this.chapterStars += 1;
        store.recordWorldWin('town', 1);
        soundEngine.playMarimba(4 + (this.chapterStars % 4), 0.25);
        this.app.particles.burstStars(p.x - camX, py, 8);
      } else if (p.kind === 'duck' && !p.triggered && Math.abs(p.x - this.worldX) < 54 && this.airY >= -24) {
        p.triggered = true;
        this.hornBounce = 0.9;
        soundEngine.playSqueakDuck();
        this.app.particles.burstStars(p.x - camX, py - 24, 6);
      } else if (p.kind === 'turbo' && Math.hypot(p.x - this.worldX, py - carY) < 62) {
        p.collected = true;
        this.turboTimer = 2.0;
        this.speed = Math.max(this.speed, stats.maxSpeed * 1.38);
        soundEngine.playPartyHorn();
        for (let k = 0; k < 5; k++) this.app.particles.emitFlame(this.worldX - camX - 42, carY + 8);
      } else if (p.kind === 'mud' && !p.triggered && Math.abs(p.x - this.worldX) < 50 && this.airY >= -16) {
        p.triggered = true;
        this.muddy = true;
        soundEngine.playSplash();
      } else if (p.kind === 'waterfall' && Math.abs(p.x - this.worldX) < 58) {
        if (this.muddy || this.washFoamTimer <= 0) {
          this.muddy = false;
          this.washFoamTimer = 1.6;
          soundEngine.playWashFoam();
          this.app.particles.burstStars(this.worldX - camX, carY - 12, 8);
        }
      }
    }

    // Auto-stop smoothly at unsolved roadside quests
    for (let i = 0; i < 2; i++) {
      if (!this.stopSolved[i] && this.worldX >= this.stopXs[i] - 128) {
        this.worldX = this.stopXs[i] - 128;
        this.speed = 0;
        this.holdingGas = false;
        this.holdingRev = false;
        this.gasPointerId = null;
        this.revPointerId = null;
        this.activeStopIdx = i;
        this.phase = 'quest';
        const qKind = ADVENTURE_CHAPTERS[this.chapterIdx].stops[i];
        this.questCtrl.startQuest(qKind, this.level, this.app, this.save);
        return;
      }
    }

    // Check chapter finish line
    if (this.worldX >= this.roadLength - 180) {
      this.worldX = this.roadLength - 180;
      this.speed = 0;
      this.holdingGas = false;
      this.holdingRev = false;
      const ch = ADVENTURE_CHAPTERS[this.chapterIdx];
      if (ch.hasFamilyCampFinale && !this.finaleSolved) {
        this.activeStopIdx = 'finale';
        this.phase = 'quest';
        this.questCtrl.startQuest('family_camp', this.level, this.app, this.save);
      } else {
        this.triggerChapterClear();
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const ch = ADVENTURE_CHAPTERS[this.chapterIdx];
    const camX = this.getCameraX();

    // 1. Sky backdrop
    fillFullBackdrop(ctx, ch.skyTop, ch.skyBot, ch.skyMid);

    // Sun / Moon & Stars
    if (ch.isNight) {
      ctx.save();
      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath();
      ctx.arc(980, 146, 36, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 157 - camX * 0.05) % 1360 + 1360) % 1360 - 40;
        const sy = 90 + (i % 5) * 44;
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2 + Math.sin(time * 3 + i) * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(960, 152, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 224, 102, 0.28)';
      ctx.beginPath();
      ctx.arc(960, 152, 64 + Math.sin(time * 2) * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Parallax Layer 1: Clouds
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 310 + time * 10 - camX * 0.1) % 1560 + 1560) % 1560 - 140;
      const cy = 128 + (i % 3) * 44;
      drawSmoothCloud(ctx, cx, cy, 0.72 + (i % 2) * 0.2, { tint: ch.isNight ? '#4A5D7A' : '#FFFFFF' });
    }

    // Parallax Layer 2: Far hills
    ctx.save();
    ctx.fillStyle = ch.farHill;
    ctx.beginPath();
    ctx.moveTo(-140, 740);
    for (let sx = -140; sx <= 1440; sx += 48) {
      const wx = sx + camX * 0.2;
      const hy = 415 + Math.sin(wx * 0.0034) * 52 + Math.cos(wx * 0.0068) * 20;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(1440, 740);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Parallax Layer 3: Near hills + chapter silhouettes
    ctx.save();
    ctx.fillStyle = ch.nearHill;
    ctx.beginPath();
    ctx.moveTo(-140, 740);
    for (let sx = -140; sx <= 1440; sx += 40) {
      const wx = sx + camX * 0.45;
      const hy = 468 + Math.sin(wx * 0.0052 + 1.1) * 32;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(1440, 740);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Decorative roadside chapter trees/lollipops/palms
    for (let wx = 120; wx < this.roadLength + 200; wx += 290) {
      const sx = wx - camX * 0.65;
      if (sx < -120 || sx > 1400) continue;
      this.drawChapterSceneryProp(ctx, ch.index, sx, 466 + Math.sin(wx * 0.01) * 10, time);
    }

    // Terrain fill + asphalt road strip
    fillFullGround(ctx, 560, ch.groundColor);
    ctx.save();
    ctx.fillStyle = ch.groundColor;
    ctx.beginPath();
    ctx.moveTo(-140, 760);
    for (let sx = -140; sx <= 1440; sx += 24) {
      const ry = sampleAdventureTerrainY(sx + camX, this.chapterIdx, this.stopXs, this.roadLength);
      ctx.lineTo(sx, ry - 4);
    }
    ctx.lineTo(1440, 760);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = ch.roadColor;
    ctx.lineWidth = 44;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let sx = -140; sx <= 1440; sx += 24) {
      const ry = sampleAdventureTerrainY(sx + camX, this.chapterIdx, this.stopXs, this.roadLength);
      if (sx === -140) ctx.moveTo(sx, ry + 16);
      else ctx.lineTo(sx, ry + 16);
    }
    ctx.stroke();

    // Dashed yellow center stripe
    ctx.strokeStyle = '#FFE08A';
    ctx.lineWidth = 4;
    ctx.setLineDash([20, 22]);
    ctx.beginPath();
    for (let sx = -140; sx <= 1440; sx += 24) {
      const ry = sampleAdventureTerrainY(sx + camX, this.chapterIdx, this.stopXs, this.roadLength);
      if (sx === -140) ctx.moveTo(sx, ry + 18);
      else ctx.lineTo(sx, ry + 18);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Draw road props
    for (const p of this.props) {
      if (p.collected) continue;
      const sx = p.x - camX;
      if (sx < -120 || sx > 1400) continue;
      const gy = sampleAdventureTerrainY(p.x, this.chapterIdx, this.stopXs, this.roadLength);
      this.drawRoadProp(ctx, p, sx, gy, time);
    }

    // Draw roadside quest gates & landmarks at stop1X, stop2X
    for (let i = 0; i < 2; i++) {
      const sx = this.stopXs[i] - camX;
      if (sx < -220 || sx > 1500) continue;
      const gy = sampleAdventureTerrainY(this.stopXs[i], this.chapterIdx, this.stopXs, this.roadLength);
      this.drawStopLandmark(ctx, ch.stops[i], sx, gy, this.stopSolved[i], time);
    }

    // Draw chapter finish gate / family home
    const fx = this.roadLength - 90 - camX;
    if (fx > -240 && fx < 1500) {
      const fy = sampleAdventureTerrainY(this.roadLength - 90, this.chapterIdx, this.stopXs, this.roadLength);
      this.drawFinishLandmark(ctx, ch.hasFamilyCampFinale, fx, fy, time);
    }

    // Draw Dino Co-Pilot trotting behind vehicle!
    const dinoWorldX = this.worldX - 106;
    const dY = sampleAdventureTerrainY(dinoWorldX, this.chapterIdx, this.stopXs, this.roadLength);
    const dBounce = Math.abs(Math.sin(time * (Math.abs(this.speed) > 20 ? 11 : 3))) * (Math.abs(this.speed) > 20 ? 16 : 4);
    drawDinoSpecies(ctx, this.save.dino, dinoWorldX - camX, dY - 26, 0.56, time, dBounce, {
      hat: this.save.dinoHat,
      shades: this.save.dinoShades,
      happy: this.hornBounce > 0.1 || this.turboTimer > 0,
    });

    // Draw Kid's Customizable Adventure Vehicle
    const pose = sampleAdventureWheelPose(this.worldX, this.chapterIdx, this.stopXs, this.roadLength);
    const vx = this.worldX - camX;
    const vy = pose.groundY + this.airY - 22 - Math.sin(this.hornBounce * Math.PI) * 14;
    drawCustomVehicle(ctx, this.save.vehicle, vx, vy, 1.04, time, {
      wheelSpin: this.wheelSpin,
      headlights: ch.isNight || this.phase === 'title',
      turbo: this.turboTimer > 0,
      muddy: this.muddy,
      suspY: this.suspY,
      chassisPitch: pose.pitch + this.pitchOffset,
      shadowScale: Math.max(0.45, 1 + this.airY / 260),
    });

    if (this.washFoamTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(vx - 35 + i * 14, vy - 18 + Math.sin(time * 8 + i) * 12, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Top-left Pit-Stop Button & Top Adventure Map Strip (always visible outside modal)
    this.renderTopAdventureHud(ctx, time);

    // Phase-specific overlays
    if (this.phase === 'title') {
      this.renderTitleOverlay(ctx, time);
    } else if (this.phase === 'driving' && !this.pitStop.isOpen()) {
      this.renderDrivingControls(ctx, time);
    } else if (this.phase === 'quest') {
      this.questCtrl.render(ctx, this.save, time);
    } else if (this.phase === 'chapter_clear') {
      this.renderChapterClearOverlay(ctx, time);
    }

    // In-place Pit Stop Overlay
    if (this.pitStop.isOpen()) {
      this.pitStop.render(ctx, this.save, time);
    }
  }

  private drawChapterSceneryProp(
    ctx: CanvasRenderingContext2D,
    chIdx: number,
    x: number,
    y: number,
    time: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    if (chIdx === 0) {
      // Prehistoric fern/palm tree
      ctx.fillStyle = '#8D5B32';
      roundRectPath(ctx, -8, -56, 16, 62, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#52B788';
      ctx.beginPath();
      ctx.ellipse(0, -64, 34, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (chIdx === 1) {
      // Beach umbrella / palm
      ctx.fillStyle = '#B57D40';
      ctx.fillRect(-4, -52, 8, 56);
      ctx.fillStyle = '#FF595E';
      ctx.beginPath();
      ctx.arc(0, -52, 32, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (chIdx === 2) {
      // Giant lollipop tree!
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(-5, -56, 10, 60);
      ctx.strokeRect(-5, -56, 10, 60);
      ctx.fillStyle = '#FF8FAB';
      ctx.beginPath();
      ctx.arc(0, -72, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Glowing warm lantern post
      ctx.fillStyle = '#3B312B';
      ctx.fillRect(-4, -64, 8, 68);
      ctx.fillStyle = 'rgba(255, 224, 102, 0.32)';
      ctx.beginPath();
      ctx.arc(0, -68, 22 + Math.sin(time * 4 + x) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -68, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawRoadProp(ctx: CanvasRenderingContext2D, p: RoadProp, x: number, gy: number, time: number): void {
    const y = gy + p.yOffset;
    if (p.kind === 'ramp') {
      ctx.save();
      ctx.fillStyle = '#FFB703';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 42, gy + 10);
      ctx.lineTo(x + 42, gy + 10);
      ctx.lineTo(x + 42, gy - 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'star') {
      ctx.save();
      ctx.translate(x, y + Math.sin(time * 4 + p.id) * 6);
      drawStarPath(ctx, 20);
      ctx.fillStyle = '#FFD166';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'duck') {
      drawRubberDuck(ctx, x, gy - 12, 0.85, p.triggered ? 0.35 : 0);
    } else if (p.kind === 'turbo') {
      ctx.save();
      ctx.fillStyle = '#FF595E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, '⚡', x, y + 1, { size: 22, weight: 800, font: FONT_DISPLAY, color: '#FFD166' });
      ctx.restore();
    } else if (p.kind === 'mud') {
      ctx.save();
      ctx.fillStyle = '#7A5230';
      ctx.strokeStyle = '#52341C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, gy + 16, 62, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'waterfall') {
      ctx.save();
      ctx.fillStyle = 'rgba(76, 201, 240, 0.65)';
      roundRectPath(ctx, x - 34, gy - 150, 68, 174, 18);
      ctx.fill();
      ctx.fillStyle = '#FFFDF7';
      drawRoundedCard(ctx, x - 44, gy - 166, 88, 28, 10, '#4ECDC4', INK, 3);
      drawCrispText(ctx, 'RỬA XE', x, gy - 151, { size: 12, weight: 800, font: FONT_DISPLAY, color: INK });
      ctx.restore();
    }
  }

  private drawStopLandmark(
    ctx: CanvasRenderingContext2D,
    kind: QuestKind,
    x: number,
    gy: number,
    solved: boolean,
    time: number
  ): void {
    // Wooden archway
    ctx.save();
    ctx.fillStyle = solved ? '#6BCB77' : '#FFB703';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    roundRectPath(ctx, x - 14, gy - 164, 28, 172, 8);
    ctx.fill();
    ctx.stroke();

    drawRoundedCard(ctx, x - 86, gy - 208, 172, 54, 18, solved ? '#D8F3DC' : '#FFF1B8', INK, 4);
    drawCrispText(
      ctx,
      solved ? 'ĐÃ MỞ CỔNG ✓' : kind === 'dino_feed' ? 'CỔNG KHỦNG LONG' : kind === 'letter_gate' ? 'CẦU CHỮ CÁI' : kind === 'math_bridge' ? 'CẦU BÁU VẬT' : kind === 'fossil_dig' ? 'BÃI KHO BÁU' : kind === 'fire_rescue' ? 'CỨU HỎA!' : kind === 'word_train' ? 'GA GHÉP TỪ' : kind === 'dino_clinic' ? 'TRẠM BÁC SĨ' : 'CÂN QUÀ VỀ NHÀ',
      x,
      gy - 180,
      { size: 14, weight: 800, font: FONT_DISPLAY, color: solved ? '#2A9D8F' : '#B54836' }
    );
    ctx.restore();

    if (!solved) {
      if (kind === 'dino_feed' || kind === 'dino_clinic') {
        drawDinoSpecies(ctx, 'longneck', x + 38, gy - 32, 0.56, time, 0);
      } else if (kind === 'fossil_dig') {
        drawDinoEgg(ctx, x + 28, gy - 22, 0.88, 1, '#FFD166');
      } else if (kind === 'fire_rescue') {
        ctx.save();
        ctx.fillStyle = '#FF595E';
        ctx.beginPath();
        ctx.arc(x + 18, gy - 26, 26 + Math.sin(time * 12) * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        drawRubberDuck(ctx, x + 34, gy - 14, 0.9, 0);
      }
    }
  }

  private drawFinishLandmark(
    ctx: CanvasRenderingContext2D,
    isHomeFinale: boolean,
    x: number,
    gy: number,
    time: number
  ): void {
    if (isHomeFinale) {
      drawRoundedCard(ctx, x - 96, gy - 168, 192, 168, 22, '#FFF3D6', INK, 5);
      ctx.save();
      ctx.fillStyle = '#F26B5B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 114, gy - 162);
      ctx.lineTo(x, gy - 238);
      ctx.lineTo(x + 114, gy - 162);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawFamilyMember(ctx, 'dad', x - 44, gy - 22, 0.62, true, time);
      drawFamilyMember(ctx, 'mom', x + 44, gy - 22, 0.62, true, time);
    } else {
      drawRoundedCard(ctx, x - 62, gy - 166, 124, 52, 16, '#6BCB77', INK, 4);
      drawCrispText(ctx, 'ĐÍCH CHẶNG ★', x, gy - 139, {
        size: 14,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
        outlineColor: INK,
        outlineWidth: 3,
      });
      ctx.save();
      ctx.fillStyle = '#8D5B32';
      ctx.fillRect(x - 52, gy - 118, 10, 128);
      ctx.fillRect(x + 42, gy - 118, 10, 128);
      ctx.restore();
    }
  }

  private renderTopAdventureHud(ctx: CanvasRenderingContext2D, time: number): void {
    // 1. Top-Left Pit-Stop Garage Button (x=18..86, y=16..76)
    drawRoundedCard(ctx, 18, 16, 68, 60, 20, '#FFE599', INK, 4);
    drawGarageOptionIcon(ctx, 'body', this.save.vehicle.body, 52, 46, 0.62, time);

    // 2. Unified Adventure Map Strip (x=102..978, y=16..76)
    drawRoundedCard(ctx, 102, 16, 876, 60, 22, 'rgba(255, 253, 247, 0.94)', INK, 4);

    // Connecting dashed trail line
    ctx.save();
    ctx.strokeStyle = '#C8B9A6';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(210, 42);
    ctx.lineTo(868, 42);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ADVENTURE_CHAPTERS.forEach((ch, idx) => {
      const cx = 210 + idx * 219;
      const done = this.save.completedChapters.includes(idx);
      const active = idx === this.chapterIdx;
      ctx.save();
      ctx.fillStyle = active ? '#FFD166' : done ? '#6BCB77' : '#F3E9D8';
      ctx.strokeStyle = active ? '#E07A22' : INK;
      ctx.lineWidth = active ? 3.5 : 2.6;
      ctx.beginPath();
      ctx.arc(cx, 38, active ? 19 : 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawCrispText(ctx, done ? '✓' : String(idx + 1), cx, 39, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: done ? '#FFFDF7' : INK,
      });
      drawCrispText(ctx, ch.shortTitle, cx, 64, {
        size: 12,
        weight: 800,
        font: FONT_DISPLAY,
        color: active ? '#B54836' : '#6C5D52',
      });
    });

    // Mini live road progress bar at very bottom of map strip
    const barX = 140;
    const barW = 800;
    const barY = 76;
    const prog = Math.max(0, Math.min(1, this.worldX / this.roadLength));
    ctx.save();
    ctx.fillStyle = 'rgba(59,49,43,0.22)';
    roundRectPath(ctx, barX, barY, barW, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#6BCB77';
    roundRectPath(ctx, barX, barY, Math.max(10, barW * prog), 8, 4);
    ctx.fill();
    for (let i = 0; i < 2; i++) {
      const sx = barX + (this.stopXs[i] / this.roadLength) * barW;
      ctx.fillStyle = this.stopSolved[i] ? '#6BCB77' : '#FFB703';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, barY + 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderDrivingControls(ctx: CanvasRenderingContext2D, time: number): void {
    // Left controls (safely clear of Bibo x<=98, y>=622)
    drawRoundedCard(ctx, 122, 602, 92, 88, 24, this.holdingRev ? '#FFB703' : '#FFE599', INK, 5);
    drawTownActionIcon(ctx, 'reverse', 168, 646, 0.92, time);

    drawRoundedCard(ctx, 228, 608, 86, 82, 24, '#BDE0FE', INK, 5);
    drawTownActionIcon(ctx, 'horn', 271, 649, 0.88, time);

    // Right controls: Jump + Big Green Gas pedal
    drawRoundedCard(ctx, 954, 598, 110, 92, 26, '#FFD166', INK, 5);
    drawTownActionIcon(ctx, 'jump_boost', 1009, 644, 0.96, time);

    drawRoundedCard(
      ctx,
      1082,
      this.holdingGas ? 582 : 576,
      168,
      116,
      30,
      this.holdingGas ? '#48B55B' : '#6BCB77',
      INK,
      this.holdingGas ? 3 : 6
    );
    drawTownActionIcon(ctx, 'gas', 1166, 624, 1.05, time);
    drawCrispText(ctx, 'CHẠY', 1166, 668, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
      outlineColor: INK,
      outlineWidth: 3.5,
    });
  }

  private renderTitleOverlay(ctx: CanvasRenderingContext2D, time: number): void {
    const ch = ADVENTURE_CHAPTERS[this.chapterIdx];
    const bob = Math.sin(time * 3.2) * 5;
    drawRoundedCard(ctx, 320, 154 + bob, 640, 210, 34, 'rgba(255, 248, 232, 0.94)', '#E07A22', 8);

    drawCrispText(ctx, 'HÀNH TRÌNH KHÁM PHÁ', 640, 206 + bob, {
      size: 40,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
      outlineColor: '#FFFDF7',
      outlineWidth: 5,
    });

    const child = store.getState().childName.trim() || 'Bé yêu';
    drawCrispText(ctx, `Chào ${child}! • ${ch.shortTitle} (${this.chapterIdx + 1}/4)`, 640, 254 + bob, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#2A9D8F',
    });

    // ONE huge green Play CTA
    drawRoundedCard(ctx, 440, 286 + bob, 400, 62, 24, '#6BCB77', INK, 6);
    drawTownActionIcon(ctx, 'drive_go', 494, 317 + bob, 0.9, time);
    drawCrispText(ctx, 'CHƠI NGAY ▶', 664, 318 + bob, {
      size: 28,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
      outlineColor: INK,
      outlineWidth: 4,
    });
  }

  private renderChapterClearOverlay(ctx: CanvasRenderingContext2D, time: number): void {
    const ch = ADVENTURE_CHAPTERS[this.chapterIdx];
    const isLast = this.chapterIdx === ADVENTURE_CHAPTERS.length - 1;
    ctx.save();
    ctx.fillStyle = 'rgba(26, 32, 46, 0.42)';
    ctx.fillRect(-160, -100, 1600, 920);
    ctx.restore();

    drawRoundedCard(ctx, 290, 174, 700, 412, 34, '#FFF8E8', '#FFD166', 8);
    drawCrispText(ctx, isLast ? 'HOÀN THÀNH CHUYẾN PHIÊU LƯU!' : `QUA ${ch.shortTitle.toUpperCase()}!`, 640, 224, {
      size: 30,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    // Reward stars & heart
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(540 + i * 100, 288 + Math.sin(time * 5 + i) * 5);
      drawStarPath(ctx, i === 1 ? 34 : 26);
      ctx.fillStyle = '#FFD166';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    if (ch.hasFamilyCampFinale) {
      ctx.save();
      ctx.translate(640, 366);
      drawHeartPath(ctx, 26);
      ctx.fillStyle = '#FF6B8A';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    drawCrispText(ctx, ch.rewardLabel, 640, 422, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#2A9D8F',
    });

    drawRoundedCard(ctx, 412, 470, 456, 78, 26, '#6BCB77', INK, 6);
    drawCrispText(ctx, isLast ? 'CHUYẾN PHIÊU LƯU MỚI ▶' : 'ĐI CHẶNG TIẾP THEO ▶', 640, 510, {
      size: 26,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
      outlineColor: INK,
      outlineWidth: 4,
    });
  }

  onPointerDown(ev: PointerEventData): void {
    if (this.pitStop.isOpen()) {
      this.pitStop.onPointerDown(ev, this.save, this.app);
      return;
    }

    // 1. Top-Left Pit-Stop button
    if (ev.x >= 18 && ev.x <= 86 && ev.y >= 16 && ev.y <= 76) {
      soundEngine.playPop(1.1);
      this.holdingGas = false;
      this.holdingRev = false;
      this.pitStop.show();
      return;
    }

    // 2. Top Map Strip chapter quick-jump (4 dots)
    if (ev.y >= 16 && ev.y <= 76 && ev.x >= 120 && ev.x <= 960) {
      for (let i = 0; i < ADVENTURE_CHAPTERS.length; i++) {
        const cx = 210 + i * 219;
        if (Math.abs(ev.x - cx) <= 68) {
          soundEngine.playMarimba(i + 2, 0.25);
          this.phase = 'driving';
          this.loadChapter(i, true);
          return;
        }
      }
    }

    // 3. Phase-specific handling
    if (this.phase === 'title') {
      if (ev.x >= 420 && ev.x <= 860 && ev.y >= 260 && ev.y <= 370) {
        soundEngine.playCarHorn();
        this.phase = 'driving';
        const ch = ADVENTURE_CHAPTERS[this.chapterIdx];
        narration.speak(ch.introText, { clipId: ch.introClipId, priority: 'intro' });
      }
      return;
    }

    if (this.phase === 'chapter_clear') {
      if (ev.x >= 412 && ev.x <= 868 && ev.y >= 470 && ev.y <= 548) {
        soundEngine.playCarHorn();
        const nextIdx = (this.chapterIdx + 1) % ADVENTURE_CHAPTERS.length;
        this.phase = 'driving';
        this.loadChapter(nextIdx, true);
      }
      return;
    }

    if (this.phase === 'quest') {
      this.questCtrl.onPointerDown(ev);
      return;
    }

    // Driving controls
    if (ev.x >= 1074 && ev.x <= 1264 && ev.y >= 564 && ev.y <= 708) {
      this.holdingGas = true;
      this.gasPointerId = ev.id;
      return;
    }
    if (ev.x >= 944 && ev.x <= 1072 && ev.y >= 584 && ev.y <= 708) {
      this.triggerJump(false);
      return;
    }
    if (ev.x >= 112 && ev.x <= 220 && ev.y >= 590 && ev.y <= 704) {
      this.holdingRev = true;
      this.revPointerId = ev.id;
      return;
    }
    if (ev.x >= 224 && ev.x <= 320 && ev.y >= 598 && ev.y <= 702) {
      this.hornBounce = 1;
      soundEngine.playCarHorn();
      this.app.particles.burstStars(this.worldX - this.getCameraX(), 460, 6);
      return;
    }

    // Tapping anywhere in sky/road gently jumps or honks for toddlers
    if (ev.y > 140 && ev.y < 560) {
      this.hornBounce = 0.7;
      soundEngine.playCarHorn();
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.pitStop.isOpen()) return;
    if (this.phase === 'quest') {
      this.questCtrl.onPointerMove(ev);
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.gasPointerId === ev.id) {
      this.holdingGas = false;
      this.gasPointerId = null;
    }
    if (this.revPointerId === ev.id) {
      this.holdingRev = false;
      this.revPointerId = null;
    }
    if (this.phase === 'quest') {
      this.questCtrl.onPointerUp(ev);
    }
  }
}
