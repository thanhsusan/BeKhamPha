import { GameApp, PointerEventData, fillFullBackdrop, fillFullGround } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawDumpTruck,
  drawFireTruck,
  drawFunnyHat,
  drawHelicopter,
  drawRoundedCard,
  drawRubberDuck,
  drawSillyShades,
  drawSmoothCloud,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';

type RescueMission = 'fire' | 'airlift' | 'wash';

interface FireSpot {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

interface AirliftItem {
  id: number;
  kind: 'duck' | 'crate' | 'gift';
  x: number;
  y: number;
  rescued: boolean;
  color: string;
}

interface MudSpot {
  ox: number;
  oy: number;
  r: number;
  clean: boolean;
}

export class TownRescueMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private mission: RescueMission = 'fire';
  private rescuedCount = 0;
  private missionDone = false;

  // Mission 1: Fire Rescue
  private fires: FireSpot[] = [];
  private spraying = false;
  private aimX = 960;
  private aimY = 380;
  private catY = 120;

  // Mission 2: Helicopter Airlift
  private chopperX = 360;
  private chopperY = 230;
  private hookY = 340;
  private draggingChopper = false;
  private heldItem: AirliftItem | null = null;
  private airItems: AirliftItem[] = [];

  // Mission 3: Muddy Truck Spa Wash
  private mudSpots: MudSpot[] = [];
  private scrubbing = false;
  private spongeX = 640;
  private spongeY = 390;

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    this.setupMission(this.mission, speakIntro);
  }

  exit(): void {
    this.spraying = false;
    this.draggingChopper = false;
    this.heldItem = null;
    this.scrubbing = false;
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.setupMission(this.mission, false);
  }

  getRepeatInstruction(): string {
    if (this.mission === 'fire') return 'Chạm giữ vào ngọn lửa để xe cứu hỏa xịt nước cứu Mèo Ngầu nha!';
    if (this.mission === 'airlift') return 'Kéo trực thăng cẩu đồ chơi về bãi đáp chữ H bên phải nha!';
    return 'Chà bọt biển lên vết bùn để rửa xe sạch bóng nhé!';
  }

  private setupMission(next: RescueMission, speakIntro = false): void {
    this.mission = next;
    this.missionDone = false;
    this.spraying = false;
    this.draggingChopper = false;
    this.heldItem = null;
    this.scrubbing = false;

    if (next === 'fire') {
      const count = this.level === 1 ? 3 : this.level === 2 ? 4 : 5;
      const slots = [
        [930, 446],
        [1005, 446],
        [968, 358],
        [925, 290],
        [1010, 290],
      ];
      this.fires = slots.slice(0, count).map(([x, y]) => ({ x, y, hp: 100, maxHp: 100 }));
      this.catY = 120;
      if (speakIntro) {
        narration.speak('Có cháy kìa! Chạm ngọn lửa xịt nước cứu Mèo Ngầu nha!', { priority: 'intro' });
      }
    } else if (next === 'airlift') {
      this.chopperX = 360;
      this.chopperY = 230;
      this.hookY = 340;
      const count = this.level === 1 ? 2 : this.level === 2 ? 3 : 4;
      const pool: Array<{ kind: AirliftItem['kind']; color: string }> = [
        { kind: 'duck', color: '#FFD166' },
        { kind: 'crate', color: '#4ECDC4' },
        { kind: 'gift', color: '#FF758F' },
        { kind: 'crate', color: '#FFB703' },
      ];
      this.airItems = pool.slice(0, count).map((it, i) => ({
        id: i + 1,
        kind: it.kind,
        x: 190 + i * 90,
        y: 550,
        rescued: false,
        color: it.color,
      }));
      if (speakIntro) {
        narration.speak('Kéo trực thăng cẩu đồ chơi về bãi đáp chữ H nha!', { priority: 'intro' });
      }
    } else {
      const count = this.level === 1 ? 8 : this.level === 2 ? 10 : 12;
      this.mudSpots = Array.from({ length: count }, (_, i) => ({
        ox: -125 + (i % 4) * 82 + ((i * 19) % 24) - 12,
        oy: -68 + Math.floor(i / 4) * 48 + ((i * 13) % 16) - 8,
        r: 22 + (i % 3) * 5,
        clean: false,
      }));
      if (speakIntro) {
        narration.speak('Xe tải dính bùn quá! Chà bọt biển rửa sạch bóng nha!', { priority: 'intro' });
      }
    }
  }

  private completeMission(): void {
    if (this.missionDone) return;
    this.missionDone = true;
    this.rescuedCount += 1;
    store.addStars('town', 1);
    soundEngine.playPartyHorn();
    soundEngine.playGiggle();
    this.app.particles.burstConfetti(640, 260, 30);
    void narration.celebrate('Cứu hộ thành công! Bé giỏi xuất sắc!');
  }

  update(dt: number): void {
    if (this.mission === 'fire') {
      if (this.missionDone) {
        this.catY = Math.min(258, this.catY + 110 * dt);
        return;
      }
      if (this.spraying) {
        if (Math.random() < 0.78) {
          const sx = 310;
          const sy = 515;
          this.app.particles.emitWater(sx, sy, (this.aimX - sx) * 1.45, (this.aimY - sy - 90) * 1.45);
        }
        let allOut = true;
        for (const f of this.fires) {
          if (f.hp <= 0) continue;
          allOut = false;
          if (Math.hypot(this.aimX - f.x, this.aimY - f.y) < 76) {
            f.hp = Math.max(0, f.hp - 85 * dt);
            if (f.hp === 0) {
              soundEngine.playSplash();
              this.app.particles.emitSmoke(f.x, f.y);
              this.app.particles.burstStars(f.x, f.y, 8);
            }
          }
        }
        if (allOut || this.fires.every((f) => f.hp <= 0)) {
          this.completeMission();
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#AEE4FF', '#FAF3E3', '#DCF4FF');
    drawSmoothCloud(ctx, 320 + Math.sin(time * 0.4) * 16, 154, 0.85);

    // 3 Mission Selector Buttons (x = 104..686, clear of Level pill!)
    const tabs: Array<{ id: RescueMission; label: string }> = [
      { id: 'fire', label: 'Dập Lửa' },
      { id: 'airlift', label: 'Trực Thăng' },
      { id: 'wash', label: 'Rửa Bùn' },
    ];
    tabs.forEach((t, i) => {
      const bx = 104 + i * 194;
      const active = this.mission === t.id;
      drawRoundedCard(ctx, bx, 96, 182, 46, 15, active ? '#FFD166' : 'rgba(255,253,247,0.94)', INK, active ? 4 : 2);
      drawCrispText(ctx, t.label, bx + 91, 120, { size: 16.5, font: FONT_DISPLAY, color: INK });
    });

    drawRoundedCard(ctx, 710, 96, 224, 46, 15, 'rgba(255,253,247,0.94)', INK, 3);
    drawCrispText(ctx, `★ Đã cứu: ${this.rescuedCount}`, 822, 120, { size: 16.5, font: FONT_DISPLAY, color: '#2A9D8F' });

    fillFullGround(ctx, 592, '#7F7369', INK);

    if (this.mission === 'fire') {
      this.renderFireMission(ctx, time);
    } else if (this.mission === 'airlift') {
      this.renderAirliftMission(ctx, time);
    } else {
      this.renderWashMission(ctx, time);
    }

    if (this.missionDone) {
      drawRoundedCard(ctx, 515, 622, 250, 58, 20, '#6BCB77', INK, 5);
      drawCrispText(ctx, 'Nhiệm vụ tiếp >', 640, 652, { size: 20, font: FONT_DISPLAY, color: '#16301B' });
    }
  }

  private renderFireMission(ctx: CanvasRenderingContext2D, time: number): void {
    // 3-Story Rescue Building
    drawRoundedCard(ctx, 868, 240, 210, 352, 16, '#FFF3D6', INK, 5);
    ctx.fillStyle = '#E07A5F';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(852, 244);
    ctx.lineTo(973, 188);
    ctx.lineTo(1094, 244);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Windows
    ctx.fillStyle = '#B8E8FC';
    for (let row = 0; row < 3; row++) {
      for (const wx of [902, 996]) {
        roundRectPath(ctx, wx, 276 + row * 92, 48, 56, 8);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Fire Truck spraying pressurized water arc
    drawFireTruck(ctx, 250, 536, 1.55, !this.missionDone, time);

    if (this.spraying && !this.missionDone) {
      ctx.save();
      ctx.strokeStyle = 'rgba(94, 200, 242, 0.72)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(310, 502);
      ctx.quadraticCurveTo((310 + this.aimX) * 0.5, Math.min(260, this.aimY - 80), this.aimX, this.aimY);
      ctx.stroke();
      ctx.restore();
    }

    // Flames
    for (const f of this.fires) {
      if (f.hp <= 0) continue;
      const sc = 0.45 + (f.hp / f.maxHp) * 0.75;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#FF595E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -44 + Math.sin(time * 16 + f.x) * 6);
      ctx.quadraticCurveTo(28, -14, 18, 12);
      ctx.lineTo(-18, 12);
      ctx.quadraticCurveTo(-28, -14, 0, -44 + Math.sin(time * 16 + f.x) * 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -4, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Parachuting Cool Cat on victory!
    if (this.missionDone) {
      ctx.save();
      ctx.translate(973, this.catY);
      ctx.fillStyle = '#FF9EBB';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -42, 34, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-26, -42);
      ctx.lineTo(-10, -8);
      ctx.moveTo(26, -42);
      ctx.lineTo(10, -8);
      ctx.stroke();
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSillyShades(ctx, 0, -2, 0.72);
      ctx.restore();
    }
  }

  private renderAirliftMission(ctx: CanvasRenderingContext2D, time: number): void {
    // Mud island on left & Green H-Pad on right
    ctx.fillStyle = '#8D5B32';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(310, 586, 220, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawRoundedCard(ctx, 880, 534, 240, 62, 16, '#6BCB77', INK, 4);
    drawCrispText(ctx, 'BÃI ĐÁP H', 1000, 566, { size: 22, font: FONT_DISPLAY, color: '#16301B' });

    // Stranded/Rescued items
    for (const it of this.airItems) {
      if (it.kind === 'duck') {
        drawRubberDuck(ctx, it.x, it.y - 6, 0.96, 0);
      } else {
        drawRoundedCard(ctx, it.x - 26, it.y - 26, 52, 52, 12, it.color, INK, 3);
        drawCrispText(ctx, it.kind === 'gift' ? '?' : '★', it.x, it.y + 2, {
          size: 24,
          font: FONT_DISPLAY,
          color: '#FFFDF7',
        });
      }
    }

    // Magnetic winch rope & Helicopter
    ctx.strokeStyle = '#3B312B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.chopperX, this.chopperY + 20);
    ctx.lineTo(this.chopperX, this.hookY);
    ctx.stroke();
    ctx.fillStyle = this.heldItem ? '#F25444' : '#5AA9E6';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    roundRectPath(ctx, this.chopperX - 20, this.hookY - 10, 40, 20, 6);
    ctx.fill();
    ctx.stroke();

    drawHelicopter(ctx, this.chopperX, this.chopperY, 1.35, time, false);
  }

  private renderWashMission(ctx: CanvasRenderingContext2D, time: number): void {
    // Sunny Spa Arch
    drawRoundedCard(ctx, 310, 210, 660, 326, 30, '#E8F7FF', INK, 6);
    drawRoundedCard(ctx, 480, 178, 320, 48, 16, '#7BDFF2', INK, 4);
    drawCrispText(ctx, 'TRẠM SPA RỬA XE', 640, 203, { size: 20, font: FONT_DISPLAY, color: INK });

    // Giant Dump Truck to scrub!
    drawDumpTruck(ctx, 640, 412, 2.55, false, time, 0);
    if (this.missionDone) {
      drawFunnyHat(ctx, 'crown', 692, 318, 1.65, time);
    }

    // Big clickable mud splats
    for (const sp of this.mudSpots) {
      if (sp.clean) continue;
      ctx.fillStyle = '#7F5539';
      ctx.strokeStyle = '#4A2C1B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(640 + sp.ox, 400 + sp.oy, sp.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Rainbow Sponge following touch
    if (this.scrubbing && !this.missionDone) {
      drawRoundedCard(ctx, this.spongeX - 28, this.spongeY - 18, 56, 36, 12, '#FFD166', INK, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(this.spongeX - 10, this.spongeY - 4, 4, 0, Math.PI * 2);
      ctx.arc(this.spongeX + 12, this.spongeY + 4, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // Next mission button
    if (this.missionDone && ev.x >= 515 && ev.x <= 765 && ev.y >= 622 && ev.y <= 680) {
      const order: RescueMission[] = ['fire', 'airlift', 'wash'];
      const next = order[(order.indexOf(this.mission) + 1) % order.length];
      soundEngine.playPop(1.2);
      this.setupMission(next, true);
      return;
    }

    // Mission tabs
    if (ev.y >= 94 && ev.y <= 144) {
      const ids: RescueMission[] = ['fire', 'airlift', 'wash'];
      for (let i = 0; i < 3; i++) {
        const bx = 104 + i * 194;
        if (ev.x >= bx && ev.x <= bx + 182) {
          soundEngine.playPop();
          this.setupMission(ids[i], true);
          return;
        }
      }
    }

    if (this.missionDone) return;

    if (this.mission === 'fire') {
      this.spraying = true;
      this.aimX = ev.x;
      this.aimY = ev.y;
      soundEngine.playFireSiren();
      return;
    }

    if (this.mission === 'airlift') {
      this.draggingChopper = true;
      this.chopperX = Math.max(140, Math.min(1140, ev.x));
      this.hookY = Math.max(290, Math.min(550, ev.y));
      soundEngine.playChopper();
      if (!this.heldItem) {
        for (const it of this.airItems) {
          if (!it.rescued && Math.hypot(it.x - this.chopperX, it.y - this.hookY) < 62) {
            this.heldItem = it;
            soundEngine.playSnap();
            break;
          }
        }
      }
      return;
    }

    this.scrubbing = true;
    this.scrubAt(ev.x, ev.y);
  }

  private scrubAt(x: number, y: number): void {
    this.spongeX = x;
    this.spongeY = y;
    let cleanedAny = false;
    for (const sp of this.mudSpots) {
      if (sp.clean) continue;
      if (Math.hypot(x - (640 + sp.ox), y - (400 + sp.oy)) < sp.r + 28) {
        sp.clean = true;
        cleanedAny = true;
        this.app.particles.spawn({
          x,
          y,
          vx: (Math.random() - 0.5) * 80,
          vy: -60 - Math.random() * 50,
          size: 12,
          color: '#FFFFFF',
          maxLife: 0.7,
          gravity: -20,
          kind: 'bubble',
        });
      }
    }
    if (cleanedAny) {
      soundEngine.playWashFoam();
      if (this.mudSpots.every((s) => s.clean)) {
        this.completeMission();
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.missionDone) return;
    if (this.mission === 'fire' && this.spraying) {
      this.aimX = ev.x;
      this.aimY = ev.y;
    } else if (this.mission === 'airlift' && this.draggingChopper) {
      this.chopperX = Math.max(140, Math.min(1140, ev.x));
      this.hookY = Math.max(290, Math.min(550, ev.y));
      if (!this.heldItem) {
        for (const it of this.airItems) {
          if (!it.rescued && Math.hypot(it.x - this.chopperX, it.y - this.hookY) < 62) {
            this.heldItem = it;
            soundEngine.playSnap();
            break;
          }
        }
      } else {
        this.heldItem.x = this.chopperX;
        this.heldItem.y = this.hookY + 26;
      }
    } else if (this.mission === 'wash' && this.scrubbing) {
      this.scrubAt(ev.x, ev.y);
    }
  }

  onPointerUp(_ev: PointerEventData): void {
    this.spraying = false;
    this.scrubbing = false;
    if (this.mission === 'airlift' && this.draggingChopper) {
      this.draggingChopper = false;
      if (this.heldItem) {
        if (this.heldItem.x > 850 && this.heldItem.x < 1140) {
          this.heldItem.rescued = true;
          this.heldItem.y = 536;
          soundEngine.playSnap();
          this.app.particles.burstStars(this.heldItem.x, this.heldItem.y - 20, 10);
          if (this.airItems.every((i) => i.rescued)) {
            this.completeMission();
          }
        } else {
          this.heldItem.y = 550;
          soundEngine.playPop(0.95);
        }
        this.heldItem = null;
      }
    }
  }
}
