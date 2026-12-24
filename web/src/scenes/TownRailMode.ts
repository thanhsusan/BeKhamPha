import { GameApp, PointerEventData, fillFullBackdrop } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { RAIL_STATIONS, RailStation, sampleRailCurve } from '../data/vehicleWorldData';
import {
  FONT_DISPLAY,
  FunnyHatId,
  INK,
  TownActionIconKey,
  drawCrispText,
  drawCustomVehicle,
  drawFunnyHat,
  drawRoundedCard,
  drawTownActionIcon,
  drawTrain,
  roundRectPath,
} from '../graphics/painter';
import { drawStarPath } from '../engine/particles';

const TRAIN_HATS: FunnyHatId[] = ['none', 'crown', 'party', 'cowboy', 'propeller', 'chef'];

function stationIcon(id: RailStation['id']): TownActionIconKey {
  if (id === 'dino') return 'station_dino';
  if (id === 'space') return 'station_space';
  if (id === 'ice') return 'station_ice';
  return 'station_beach';
}

export class TownRailMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private switchTop: 'dino' | 'space' = 'dino';
  private switchBot: 'ice' | 'beach' = 'beach';
  private targetIdx = 1;
  private deliveredCount = 0;

  private lastBranchTop = true;
  private trainProgress = 0; // 0 (center depot) -> 1 (station)
  private returning = false;
  private currentSpeed = 0;
  private trainX = 640;
  private trainY = 384;
  private trainAngle = 0;
  private trainHat: FunnyHatId = 'none';
  private turboTimer = 0;
  private gateClosed = false;
  private roadCarY = 620;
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
    this.currentSpeed = 0;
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
    this.returning = false;
    this.trainProgress = 0;
    this.trainX = 640;
    this.trainY = 384;
    this.trainAngle = 0;
  }

  private getActiveDestination(): RailStation {
    if (this.lastBranchTop) {
      return RAIL_STATIONS.find((s) => s.id === this.switchTop) ?? RAIL_STATIONS[0];
    }
    return RAIL_STATIONS.find((s) => s.id === this.switchBot) ?? RAIL_STATIONS[3];
  }

  private sampleActiveTrack(t: number): { x: number; y: number; angle: number } {
    const dest = this.getActiveDestination();
    return sampleRailCurve(t, [640, 384], [640, dest.y], [dest.x, dest.y]);
  }

  update(dt: number): void {
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
      if (this.celebrateTimer === 0) this.celebrateStationId = null;
    }

    // Smooth momentum & gentle braking near stations or closed crossing gate!
    const baseMax = this.level === 1 ? 0.34 : this.level === 2 ? 0.44 : 0.56;
    const maxSpd = baseMax * (this.turboTimer > 0 ? 1.75 : 1);
    const gateHold = this.gateClosed && !this.lastBranchTop && this.trainProgress > 0.25 && this.trainProgress < 0.55;
    const endDist = this.returning ? this.trainProgress : 1 - this.trainProgress;
    const approachSlow = Math.max(0.28, Math.min(1, endDist * 3.5));
    const targetSpd = gateHold ? 0 : maxSpd * approachSlow;

    this.currentSpeed += (targetSpd - this.currentSpeed) * Math.min(1, dt * 4.5);
    const prevX = this.trainX;

    if (!this.returning) {
      this.trainProgress += this.currentSpeed * dt;
      if (this.trainProgress >= 1) {
        this.trainProgress = 1;
        this.onArriveStation(this.getActiveDestination());
        this.returning = true;
      }
    } else {
      this.trainProgress -= this.currentSpeed * dt;
      if (this.trainProgress <= 0) {
        this.trainProgress = 0;
        this.lastBranchTop = !this.lastBranchTop;
        this.returning = false;
      }
    }

    const pt = this.sampleActiveTrack(this.trainProgress);
    this.trainX = pt.x;
    this.trainY = pt.y;
    const targetAng = this.returning ? pt.angle + Math.PI : pt.angle;
    this.trainAngle = Math.max(-0.55, Math.min(0.55, Math.sin(targetAng) * 0.42));

    if (Math.random() < (this.turboTimer > 0 ? 0.35 : 0.08) && this.currentSpeed > 0.06) {
      const dir = this.trainX >= prevX ? 1 : -1;
      if (this.trainHat !== 'none' && Math.random() < 0.4) {
        this.app.particles.burstHearts(this.trainX + 10 * dir, this.trainY - 38, 1);
      } else {
        this.app.particles.emitSmoke(this.trainX + 10 * dir, this.trainY - 34);
      }
    }

    // Little road car smoothly drives along side cross-road unless gate drops!
    if (!this.gateClosed) {
      this.roadCarY -= dt * 36;
      if (this.roadCarY < 470) this.roadCarY = 610;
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
    fillFullBackdrop(ctx, '#BCEEDB', '#E9F7D8', '#D7F5D8');

    // Objective Header Pill with BIG Target Station Icon (clear of Level pill!)
    drawRoundedCard(ctx, 104, 92, 624, 54, 19, 'rgba(255,253,247,0.96)', this.activeStation.color, 4);
    drawTownActionIcon(ctx, stationIcon(this.activeStation.id), 140, 119, 36, time);
    drawCrispText(
      ctx,
      `Đưa tàu tới: ${this.activeStation.label}`,
      366,
      112,
      { size: 18, font: FONT_DISPLAY, color: INK }
    );
    drawCrispText(ctx, `Chở: ${this.activeStation.cargo}`, 366, 134, {
      size: 13,
      font: FONT_DISPLAY,
      color: '#6D5D52',
    });

    drawRoundedCard(ctx, 742, 92, 200, 54, 19, 'rgba(255,253,247,0.95)', INK, 3);
    ctx.save();
    ctx.translate(776, 119);
    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    drawStarPath(ctx, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawCrispText(ctx, `Giao: ${this.deliveredCount}`, 862, 120, {
      size: 18,
      font: FONT_DISPLAY,
      color: '#2A9D8F',
    });

    // Helper for smooth quadratic Bezier track beds & steel rails
    const drawCurvedRail = (st: RailStation, lit: boolean) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(640, 384);
      ctx.quadraticCurveTo(640, st.y, st.x, st.y);
      ctx.strokeStyle = lit ? '#FFB703' : '#8D5B32';
      ctx.lineWidth = lit ? 26 : 20;
      ctx.stroke();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Animated route guide dots pulsing along active branch!
      if (lit) {
        const pulseT = (time * 0.45) % 1;
        for (let k = 0; k < 3; k++) {
          const dtPt = sampleRailCurve((pulseT + k / 3) % 1, [640, 384], [640, st.y], [st.x, st.y]);
          ctx.fillStyle = '#FFF8B8';
          ctx.beginPath();
          ctx.arc(dtPt.x, dtPt.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    for (const st of RAIL_STATIONS) {
      const lit = (st.y < 384 && this.switchTop === st.id) || (st.y > 384 && this.switchBot === st.id);
      drawCurvedRail(st, lit);
    }

    // Scenic mini road crossing the lower branch + cute road car
    ctx.fillStyle = '#6F655E';
    ctx.fillRect(420, 480, 42, 130);
    if (this.gateClosed) {
      ctx.fillStyle = '#FF595E';
      roundRectPath(ctx, 412, 514, 58, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(422, 514, 10, 12);
      ctx.fillRect(444, 514, 10, 12);
    }
    ctx.save();
    ctx.translate(441, this.roadCarY);
    ctx.rotate(-Math.PI * 0.5);
    drawCustomVehicle(
      ctx,
      { body: 'racer', paint: '#5AA9E6', wheel: 'normal', roof: 'none', decal: 'star' },
      0,
      0,
      0.34,
      time,
      { wheelSpin: this.gateClosed ? 0 : time * 4, shadowScale: 0.35 }
    );
    ctx.restore();

    // 4 Rich Illustrated Stations
    for (const st of RAIL_STATIONS) {
      const isGoal = st.id === this.activeStation.id;
      const bounce = this.celebrateStationId === st.id ? Math.sin(time * 18) * 8 : isGoal ? Math.sin(time * 5) * 4 : 0;
      ctx.save();
      ctx.translate(st.x, st.y + bounce);
      drawRoundedCard(ctx, -124, -84, 248, 72, 20, st.color, isGoal ? '#E63946' : INK, isGoal ? 6 : 4);
      drawTownActionIcon(ctx, stationIcon(st.id), -86, -48, 42, time);
      drawCrispText(ctx, st.label, 22, -56, { size: 17, font: FONT_DISPLAY, color: INK });
      drawCrispText(ctx, st.cargo, 22, -32, { size: 12.5, font: FONT_DISPLAY, color: '#3B312B' });
      if (isGoal) {
        ctx.save();
        ctx.translate(110, -76);
        ctx.fillStyle = '#FFD166';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        drawStarPath(ctx, 14);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Illustrated Junction Switch Levers (Top & Bottom)
    drawRoundedCard(ctx, 548, 176, 184, 48, 16, this.switchTop === 'dino' ? '#6BCB77' : '#5AA9E6', INK, 4);
    drawTownActionIcon(ctx, this.switchTop === 'dino' ? 'arrow_left' : 'arrow_right', this.switchTop === 'dino' ? 578 : 702, 200, 24, time);
    drawCrispText(ctx, this.switchTop === 'dino' ? 'Rẽ TRÁI' : 'Rẽ PHẢI', this.switchTop === 'dino' ? 654 : 626, 201, {
      size: 16.5,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    drawRoundedCard(ctx, 548, 548, 184, 48, 16, this.switchBot === 'ice' ? '#FF9EBB' : '#FFD166', INK, 4);
    drawTownActionIcon(ctx, this.switchBot === 'ice' ? 'arrow_left' : 'arrow_right', this.switchBot === 'ice' ? 578 : 702, 572, 24, time);
    drawCrispText(ctx, this.switchBot === 'ice' ? 'Rẽ TRÁI' : 'Rẽ PHẢI', this.switchBot === 'ice' ? 654 : 626, 573, {
      size: 16.5,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Bottom Illustrated Controls (clear of Bibo!)
    drawRoundedCard(ctx, 514, 622, 224, 64, 20, this.gateClosed ? '#FF595E' : '#6BCB77', INK, 5);
    drawTownActionIcon(ctx, this.gateClosed ? 'gate_closed' : 'gate_open', 554, 654, 34, time);
    drawCrispText(ctx, this.gateClosed ? 'Mở rào chắn' : 'Đóng rào chắn', 648, 655, {
      size: 17,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    drawRoundedCard(ctx, 760, 622, 212, 64, 20, '#FFD166', INK, 5);
    drawTownActionIcon(ctx, 'turbo_train', 798, 654, 30, time);
    drawCrispText(ctx, 'Tốc hành!', 886, 655, { size: 18, font: FONT_DISPLAY, color: INK });

    // Center Depot Hub Badge
    drawRoundedCard(ctx, 588, 356, 104, 56, 18, '#FFFDF9', INK, 3);
    drawCrispText(ctx, 'TRẠM', 640, 385, { size: 15, font: FONT_DISPLAY, color: '#6D5D52' });

    // Locomotive gliding smoothly along curved rails with real rotation!
    const movingLeft = this.trainX < 640 ? !this.returning : this.returning;
    ctx.save();
    ctx.translate(this.trainX, this.trainY);
    ctx.rotate(this.trainAngle);
    if (movingLeft) ctx.scale(-1, 1);
    drawTrain(ctx, 0, -4, 0.94, time);
    if (this.trainHat !== 'none') {
      drawFunnyHat(ctx, this.trainHat, 14, -44, 0.78, time);
    }
    ctx.restore();
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.x >= 540 && ev.x <= 740 && ev.y >= 170 && ev.y <= 232) {
      this.switchTop = this.switchTop === 'dino' ? 'space' : 'dino';
      soundEngine.playWoodClack(0.85, 1.15);
      this.app.particles.burstStars(640, 200, 6);
      return;
    }

    if (ev.x >= 540 && ev.x <= 740 && ev.y >= 542 && ev.y <= 604) {
      this.switchBot = this.switchBot === 'ice' ? 'beach' : 'ice';
      soundEngine.playWoodClack(0.85, 1.0);
      this.app.particles.burstStars(640, 572, 6);
      return;
    }

    if (ev.x >= 514 && ev.x <= 738 && ev.y >= 620 && ev.y <= 690) {
      this.gateClosed = !this.gateClosed;
      soundEngine.playPop(this.gateClosed ? 0.85 : 1.25);
      return;
    }

    if (
      (ev.x >= 760 && ev.x <= 972 && ev.y >= 620 && ev.y <= 690) ||
      Math.hypot(ev.x - this.trainX, ev.y - this.trainY) <= 70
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
