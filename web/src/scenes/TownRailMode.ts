import { GameApp, PointerEventData, fillFullBackdrop } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { RAIL_STATIONS, RailStation } from '../data/vehicleWorldData';
import {
  FONT_DISPLAY,
  FunnyHatId,
  INK,
  drawCrispText,
  drawFunnyHat,
  drawRoundedCard,
  drawTrain,
  roundRectPath,
} from '../graphics/painter';

const TRAIN_HATS: FunnyHatId[] = ['none', 'crown', 'party', 'cowboy', 'propeller', 'chef'];

export class TownRailMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private switchTop: 'dino' | 'space' = 'dino'; // left-side junction -> upper left or upper right
  private switchBot: 'ice' | 'beach' = 'beach'; // bottom junction -> lower left or lower right
  private targetIdx = 1;
  private deliveredCount = 0;

  // Train smoothly moves along track graph: top bar <-> center stem <-> bottom bar
  private trainPhase: 'toCenter' | 'branch' | 'returning' = 'toCenter';
  private trainProgress = 0; // 0..1 along current leg
  private trainX = 640;
  private trainY = 384;
  private trainDir = 1;
  private trainHat: FunnyHatId = 'none';
  private turboTimer = 0;
  private gateClosed = false;
  private miniCarX = 640;
  private activeStation: RailStation = RAIL_STATIONS[1];
  private celebrateStationId: RailStation['id'] | null = null;
  private celebrateTimer = 0;

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    this.switchTop = 'dino';
    this.switchBot = 'beach';
    this.deliveredCount = 0;
    this.gateClosed = false;
    this.trainHat = 'none';
    this.turboTimer = 0;
    this.pickNextTarget();
    this.resetTrainLeg();
    if (speakIntro) {
      narration.speak(`Gạt cần đưa tàu tới ${this.activeStation.label} nha!`, { priority: 'intro' });
    }
  }

  exit(): void {}

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.pickNextTarget();
    this.resetTrainLeg();
  }

  getRepeatInstruction(): string {
    return `Gạt cần chuyển ray trên hoặc dưới để đoàn tàu chở ${this.activeStation.cargo} tới ${this.activeStation.label} nha!`;
  }

  private pickNextTarget(): void {
    this.targetIdx = (this.targetIdx + 1 + Math.floor(Math.random() * 2)) % RAIL_STATIONS.length;
    this.activeStation = RAIL_STATIONS[this.targetIdx];
  }

  private resetTrainLeg(): void {
    this.trainPhase = 'toCenter';
    this.trainProgress = 0;
    this.trainX = 640;
    this.trainY = 384;
  }

  private getCurrentDestination(): RailStation {
    // Upper junction (switchTop) & Lower junction (switchBot) controlled cleanly by 2 big levers!
    if (this.lastBranchTop) {
      return RAIL_STATIONS.find((s) => s.id === this.switchTop) ?? RAIL_STATIONS[0];
    }
    return RAIL_STATIONS.find((s) => s.id === this.switchBot) ?? RAIL_STATIONS[3];
  }

  private lastBranchTop = true;

  update(dt: number): void {
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
      if (this.celebrateTimer === 0) this.celebrateStationId = null;
    }

    const baseSpeed = this.level === 1 ? 0.55 : this.level === 2 ? 0.72 : 0.92;
    const spd = baseSpeed * (this.turboTimer > 0 ? 1.8 : 1);

    // Pause briefly if crossing gate is closed while approaching bottom branch!
    const gateHold = this.gateClosed && this.trainPhase === 'branch' && !this.lastBranchTop && this.trainProgress < 0.45;
    if (!gateHold) {
      this.trainProgress += spd * dt;
    }

    const dest = this.getCurrentDestination();
    const prevX = this.trainX;

    if (this.trainPhase === 'toCenter') {
      const t = Math.min(1, this.trainProgress);
      const midY = this.lastBranchTop ? 248 : 520;
      this.trainX = 640;
      this.trainY = 384 + (midY - 384) * t;
      if (this.trainProgress >= 1) {
        this.trainPhase = 'branch';
        this.trainProgress = 0;
      }
    } else if (this.trainPhase === 'branch') {
      const t = Math.min(1, this.trainProgress);
      this.trainX = 640 + (dest.x - 640) * t;
      this.trainY = dest.y;
      if (this.trainProgress >= 1) {
        this.onArriveStation(dest);
        this.trainPhase = 'returning';
        this.trainProgress = 0;
      }
    } else {
      const t = Math.min(1, this.trainProgress);
      if (t < 0.55) {
        const sub = t / 0.55;
        this.trainX = dest.x + (640 - dest.x) * sub;
        this.trainY = dest.y;
      } else {
        const sub = (t - 0.55) / 0.45;
        this.trainX = 640;
        this.trainY = dest.y + (384 - dest.y) * sub;
      }
      if (this.trainProgress >= 1) {
        this.lastBranchTop = !this.lastBranchTop;
        this.trainPhase = 'toCenter';
        this.trainProgress = 0;
      }
    }

    if (Math.abs(this.trainX - prevX) > 0.2) {
      this.trainDir = this.trainX >= prevX ? 1 : -1;
    }

    if (Math.random() < (this.turboTimer > 0 ? 0.35 : 0.1)) {
      if (this.trainHat !== 'none' && Math.random() < 0.4) {
        this.app.particles.burstHearts(this.trainX + 10 * this.trainDir, this.trainY - 38, 1);
      } else {
        this.app.particles.emitSmoke(this.trainX + 10 * this.trainDir, this.trainY - 34);
      }
    }

    // Little road car stops politely when crossing gate is closed!
    if (!this.gateClosed) {
      this.miniCarX = 640 + Math.sin(performance.now() * 0.0012) * 18;
    }
  }

  private onArriveStation(st: RailStation): void {
    if (st.id === this.activeStation.id) {
      this.deliveredCount += 1;
      this.celebrateStationId = st.id;
      this.celebrateTimer = 2.0;
      soundEngine.playPartyHorn();
      soundEngine.playTrainWhistle();
      this.app.particles.burstConfetti(st.x, st.y - 30, 26);
      this.app.particles.emitFloatingText(st.x, st.y - 78, 'ĐÚNG GA RỒI! ★', '#2A9D8F');
      store.addStars('town', 1);
      this.pickNextTarget();
    } else {
      soundEngine.playBoing();
      this.app.particles.emitFloatingText(st.x, st.y - 68, 'Thử gạt cần nhé!', '#F26B5B');
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#BDEEDB', '#E7F6D5', '#D6F5D6');

    // Objective Header Pill (safe left of Level pill!)
    drawRoundedCard(ctx, 104, 96, 620, 48, 18, 'rgba(255,253,247,0.96)', this.activeStation.color, 4);
    drawCrispText(
      ctx,
      `Đưa tàu tới: ${this.activeStation.label} (${this.activeStation.cargo})`,
      414,
      121,
      { size: 17.5, font: FONT_DISPLAY, color: INK }
    );
    drawRoundedCard(ctx, 742, 96, 200, 48, 18, 'rgba(255,253,247,0.95)', INK, 3);
    drawCrispText(ctx, `★ Giao: ${this.deliveredCount}`, 842, 121, { size: 17, font: FONT_DISPLAY, color: '#2A9D8F' });

    // Railway wooden sleepers & twin steel rails
    const drawRailSeg = (x1: number, y1: number, x2: number, y2: number, lit: boolean) => {
      ctx.save();
      ctx.strokeStyle = lit ? '#FFB703' : '#8D5B32';
      ctx.lineWidth = lit ? 24 : 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    // Vertical center trunk + 4 station branches
    drawRailSeg(640, 248, 640, 520, true);
    drawRailSeg(640, 248, 245, 248, this.switchTop === 'dino');
    drawRailSeg(640, 248, 1035, 248, this.switchTop === 'space');
    drawRailSeg(640, 520, 245, 520, this.switchBot === 'ice');
    drawRailSeg(640, 520, 1035, 520, this.switchBot === 'beach');

    // 4 Themed Stations
    for (const st of RAIL_STATIONS) {
      const isGoal = st.id === this.activeStation.id;
      const bounce = this.celebrateStationId === st.id ? Math.sin(time * 18) * 8 : isGoal ? Math.sin(time * 5) * 4 : 0;
      ctx.save();
      ctx.translate(st.x, st.y + bounce);
      drawRoundedCard(ctx, -110, -76, 220, 62, 18, st.color, isGoal ? '#E63946' : INK, isGoal ? 6 : 4);
      drawCrispText(ctx, isGoal ? `★ ${st.label}` : st.label, 0, -52, { size: 17, font: FONT_DISPLAY, color: INK });
      drawCrispText(ctx, st.cargo, 0, -29, { size: 12.5, font: FONT_DISPLAY, color: '#3B312B' });
      ctx.restore();
    }

    // 2 Big Interactive Switch Levers (Top & Bottom!)
    drawRoundedCard(ctx, 562, 182, 156, 44, 16, this.switchTop === 'dino' ? '#6BCB77' : '#5AA9E6', INK, 4);
    drawCrispText(ctx, this.switchTop === 'dino' ? '⬅ Rẽ TRÁI' : 'Rẽ PHẢI ➡', 640, 205, {
      size: 16,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    drawRoundedCard(ctx, 562, 550, 156, 44, 16, this.switchBot === 'ice' ? '#FF9EBB' : '#FFD166', INK, 4);
    drawCrispText(ctx, this.switchBot === 'ice' ? '⬅ Rẽ TRÁI' : 'Rẽ PHẢI ➡', 640, 573, {
      size: 16,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Crossing Gate toggle button near bottom right
    drawRoundedCard(ctx, 540, 626, 200, 54, 18, this.gateClosed ? '#FF595E' : '#6BCB77', INK, 5);
    drawCrispText(ctx, this.gateClosed ? 'Mở rào chắn' : 'Đóng rào chắn', 640, 654, {
      size: 17,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    // Express Train Speed & Hat button
    drawRoundedCard(ctx, 764, 626, 186, 54, 18, '#FFD166', INK, 5);
    drawCrispText(ctx, 'Tốc hành! 🚂', 857, 654, { size: 17.5, font: FONT_DISPLAY, color: INK });

    // Little road crossing bar visual at (640, 520)
    if (this.gateClosed) {
      ctx.fillStyle = '#FF595E';
      roundRectPath(ctx, 594, 514, 92, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      for (let gx = 602; gx < 680; gx += 22) {
        ctx.fillRect(gx, 514, 10, 12);
      }
      void this.miniCarX;
    }

    // Center Depot Hub Badge
    drawRoundedCard(ctx, 590, 356, 100, 56, 18, '#FFFDF9', INK, 3);
    drawCrispText(ctx, 'TRẠM', 640, 385, { size: 15, font: FONT_DISPLAY, color: '#6D5D52' });

    // Locomotive gliding smoothly along tracks!
    ctx.save();
    ctx.translate(this.trainX, this.trainY);
    if (this.trainDir < 0) ctx.scale(-1, 1);
    drawTrain(ctx, 0, -4, 0.92, time);
    if (this.trainHat !== 'none') {
      drawFunnyHat(ctx, this.trainHat, 14, -44, 0.78, time);
    }
    ctx.restore();
  }

  onPointerDown(ev: PointerEventData): void {
    // Top junction switch
    if (ev.x >= 554 && ev.x <= 726 && ev.y >= 176 && ev.y <= 232) {
      this.switchTop = this.switchTop === 'dino' ? 'space' : 'dino';
      soundEngine.playWoodClack(0.85, 1.15);
      this.app.particles.burstStars(640, 204, 6);
      return;
    }

    // Bottom junction switch
    if (ev.x >= 554 && ev.x <= 726 && ev.y >= 544 && ev.y <= 600) {
      this.switchBot = this.switchBot === 'ice' ? 'beach' : 'ice';
      soundEngine.playWoodClack(0.85, 1.0);
      this.app.particles.burstStars(640, 572, 6);
      return;
    }

    // Crossing Gate toggle
    if (ev.x >= 540 && ev.x <= 740 && ev.y >= 624 && ev.y <= 684) {
      this.gateClosed = !this.gateClosed;
      soundEngine.playPop(this.gateClosed ? 0.85 : 1.25);
      return;
    }

    // Express Train button OR tap train directly!
    if (
      (ev.x >= 764 && ev.x <= 950 && ev.y >= 624 && ev.y <= 684) ||
      Math.hypot(ev.x - this.trainX, ev.y - this.trainY) <= 68
    ) {
      this.turboTimer = 2.6;
      this.trainHat = TRAIN_HATS[(TRAIN_HATS.indexOf(this.trainHat) + 1) % TRAIN_HATS.length];
      soundEngine.playTrainWhistle();
      this.app.particles.burstStars(this.trainX, this.trainY - 24, 8);
      this.app.particles.emitFloatingText(this.trainX, this.trainY - 66, 'TU TU!', '#E63946');
    }
  }

  onPointerMove(_ev: PointerEventData): void {}
  onPointerUp(_ev: PointerEventData): void {}
}
