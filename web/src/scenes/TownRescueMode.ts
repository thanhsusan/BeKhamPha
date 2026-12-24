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
  drawMiniIcon,
  drawRoundedCard,
  drawRubberDuck,
  drawSillyShades,
  drawSmoothCloud,
  drawTownActionIcon,
  roundRectPath,
} from '../graphics/painter';
import { drawStarPath } from '../engine/particles';

type RescueMission = 'fire' | 'airlift' | 'wash';

interface FireSpot {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

interface WaterDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface AirliftItem {
  id: number;
  kind: 'duck' | 'crate' | 'gift';
  x: number;
  y: number;
  vx: number;
  vy: number;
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

  // Mission 1: Fire Rescue (real ballistic water stream!)
  private fires: FireSpot[] = [];
  private waterDrops: WaterDrop[] = [];
  private sprayCooldown = 0;
  private spraying = false;
  private aimX = 960;
  private aimY = 380;
  private catY = 120;

  // Mission 2: Helicopter Airlift (smooth flight + pendulum winch + gravity drop!)
  private chopperX = 360;
  private chopperY = 230;
  private chopperVx = 0;
  private chopperVy = 0;
  private chopperTargetX = 360;
  private chopperTargetY = 230;
  private ropeLen = 116;
  private ropeAngle = 0;
  private ropeAngVel = 0;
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
    this.waterDrops = [];
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.setupMission(this.mission, false);
  }

  getRepeatInstruction(): string {
    if (this.mission === 'fire') return 'Chạm giữ ngọn lửa để xịt nước cứu mèo con nha!';
    if (this.mission === 'airlift') return 'Kéo trực thăng cẩu đồ chơi về bãi đáp chữ H nha!';
    return 'Chà bọt biển lên vết bùn rửa xe sạch bóng nha!';
  }

  getRepeatClipId(): string {
    if (this.mission === 'fire') return 'town_rescue_fire';
    if (this.mission === 'airlift') return 'town_rescue_airlift';
    return 'town_rescue_wash';
  }

  private setupMission(next: RescueMission, speakIntro = false): void {
    this.mission = next;
    this.missionDone = false;
    this.spraying = false;
    this.waterDrops = [];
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
        narration.speak('Chạm giữ ngọn lửa để xịt nước cứu mèo con nha!', {
          clipId: 'town_rescue_fire',
          priority: 'intro',
        });
      }
    } else if (next === 'airlift') {
      this.chopperX = 360;
      this.chopperY = 230;
      this.chopperTargetX = 360;
      this.chopperTargetY = 230;
      this.chopperVx = 0;
      this.chopperVy = 0;
      this.ropeLen = 124;
      this.ropeAngle = 0;
      this.ropeAngVel = 0;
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
        y: 552,
        vx: 0,
        vy: 0,
        rescued: false,
        color: it.color,
      }));
      if (speakIntro) {
        narration.speak('Kéo trực thăng cẩu đồ chơi về bãi đáp chữ H nha!', {
          clipId: 'town_rescue_airlift',
          priority: 'intro',
        });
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
        narration.speak('Chà bọt biển lên vết bùn rửa xe sạch bóng nha!', {
          clipId: 'town_rescue_wash',
          priority: 'intro',
        });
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

  private getHookPos(): { x: number; y: number } {
    return {
      x: this.chopperX + Math.sin(this.ropeAngle) * this.ropeLen,
      y: this.chopperY + 22 + Math.cos(this.ropeAngle) * this.ropeLen,
    };
  }

  update(dt: number): void {
    if (this.mission === 'fire') {
      if (this.missionDone) {
        this.catY = Math.min(266, this.catY + 110 * dt);
      } else if (this.spraying) {
        this.sprayCooldown -= dt;
        const nozzleX = 310;
        const nozzleY = 472;
        if (this.sprayCooldown <= 0) {
          this.sprayCooldown = 0.032;
          // Exact ballistic launch solving gravity g=820 to hit (aimX, aimY)!
          const g = 820;
          const dist = Math.hypot(this.aimX - nozzleX, this.aimY - nozzleY);
          const T = Math.max(0.38, Math.min(0.95, dist / 760));
          const vx = (this.aimX - nozzleX) / T + (Math.random() - 0.5) * 38;
          const vy = (this.aimY - nozzleY - 0.5 * g * T * T) / T + (Math.random() - 0.5) * 28;
          this.waterDrops.push({ x: nozzleX, y: nozzleY, vx, vy, life: 1.2 });
        }
      }

      // Advance ballistic water droplets & check flame collisions
      for (let i = this.waterDrops.length - 1; i >= 0; i--) {
        const d = this.waterDrops[i];
        d.vy += 820 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.life -= dt;

        let hit = false;
        if (!this.missionDone) {
          for (const f of this.fires) {
            if (f.hp <= 0) continue;
            if (Math.hypot(d.x - f.x, d.y - (f.y - 10)) < 48) {
              f.hp = Math.max(0, f.hp - 18);
              hit = true;
              if (Math.random() < 0.35) this.app.particles.emitSmoke(f.x, f.y - 16);
              if (f.hp === 0) {
                soundEngine.playSplash();
                this.app.particles.emitSmoke(f.x, f.y);
                this.app.particles.burstStars(f.x, f.y, 10);
              }
              break;
            }
          }
        }
        if (hit || d.life <= 0 || d.y > 600) {
          this.waterDrops.splice(i, 1);
        }
      }

      if (!this.missionDone && this.fires.length > 0 && this.fires.every((f) => f.hp <= 0)) {
        this.completeMission();
      }
    } else if (this.mission === 'airlift') {
      // Smooth damped helicopter flight & acceleration-driven pendulum winch!
      const prevVx = this.chopperVx;
      const dx = this.chopperTargetX - this.chopperX;
      const dy = this.chopperTargetY - this.chopperY;
      this.chopperVx += (dx * 6.5 - this.chopperVx) * Math.min(1, dt * 8);
      this.chopperVy += (dy * 6.5 - this.chopperVy) * Math.min(1, dt * 8);
      this.chopperX = Math.max(140, Math.min(1140, this.chopperX + this.chopperVx * dt));
      this.chopperY = Math.max(176, Math.min(390, this.chopperY + this.chopperVy * dt));

      const chopperAx = (this.chopperVx - prevVx) / Math.max(0.008, dt);
      const angAcc = -18 * this.ropeAngle - 4.0 * this.ropeAngVel - chopperAx * 0.0014;
      this.ropeAngVel += angAcc * dt;
      this.ropeAngle = Math.max(-0.72, Math.min(0.72, this.ropeAngle + this.ropeAngVel * dt));

      const hook = this.getHookPos();
      if (this.heldItem) {
        this.heldItem.x = hook.x;
        this.heldItem.y = hook.y + 20;
        this.heldItem.vx = this.chopperVx * 0.6;
        this.heldItem.vy = 0;
      }

      // Gravity drop physics for unheld items!
      for (const it of this.airItems) {
        if (it === this.heldItem) continue;
        const floorY = it.rescued ? 526 : 552;
        if (it.y < floorY || it.vy !== 0) {
          it.vy += 980 * dt;
          it.x = Math.max(120, Math.min(1160, it.x + it.vx * dt));
          it.y += it.vy * dt;
          if (it.y >= floorY) {
            it.y = floorY;
            if (Math.abs(it.vy) > 160) {
              it.vy = -it.vy * 0.25;
              it.vx *= 0.4;
              soundEngine.playWoodClack(0.32, 1.0);
            } else {
              it.vy = 0;
              it.vx = 0;
            }
          }
          // Check landing on H helipad!
          if (!it.rescued && it.y >= 522 && it.x > 872 && it.x < 1128) {
            it.rescued = true;
            it.y = 526;
            soundEngine.playSnap();
            this.app.particles.burstStars(it.x, it.y - 20, 10);
            if (this.airItems.every((x) => x.rescued)) {
              this.completeMission();
            }
          }
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#AEE4FF', '#FAF3E3', '#DCF4FF');
    drawSmoothCloud(ctx, 320 + Math.sin(time * 0.4) * 18, 152, 0.86);
    drawSmoothCloud(ctx, 790 + Math.cos(time * 0.32) * 20, 166, 0.72);

    // 3 Illustrated Mission Selector Tabs (clear of Level pill!)
    const tabs: Array<{ id: RescueMission; label: string; kind: 'fire_hose' | 'chopper' | 'sponge' }> = [
      { id: 'fire', label: 'Dập Lửa', kind: 'fire_hose' },
      { id: 'airlift', label: 'Trực Thăng', kind: 'chopper' },
      { id: 'wash', label: 'Rửa Bùn', kind: 'sponge' },
    ];
    tabs.forEach((t, i) => {
      const bx = 104 + i * 202;
      const active = this.mission === t.id;
      drawRoundedCard(
        ctx,
        bx,
        90,
        190,
        54,
        17,
        active ? '#FFD166' : 'rgba(255,253,247,0.95)',
        active ? '#E09F3E' : INK,
        active ? 4 : 2
      );
      if (t.kind === 'sponge') {
        drawTownActionIcon(ctx, 'sponge', bx + 32, 117, 28, time);
      } else {
        drawMiniIcon(ctx, t.kind, bx + 32, 117, 30);
      }
      drawCrispText(ctx, t.label, bx + 114, 118, { size: 17, font: FONT_DISPLAY, color: INK });
    });

    drawRoundedCard(ctx, 720, 90, 224, 54, 17, 'rgba(255,253,247,0.95)', INK, 3);
    ctx.save();
    ctx.translate(754, 117);
    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    drawStarPath(ctx, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawCrispText(ctx, `Đã cứu: ${this.rescuedCount}`, 844, 118, {
      size: 17.5,
      font: FONT_DISPLAY,
      color: '#2A9D8F',
    });

    fillFullGround(ctx, 592, '#7F7369', INK);

    if (this.mission === 'fire') {
      this.renderFireMission(ctx, time);
    } else if (this.mission === 'airlift') {
      this.renderAirliftMission(ctx, time);
    } else {
      this.renderWashMission(ctx, time);
    }

    if (this.missionDone) {
      drawRoundedCard(ctx, 505, 622, 270, 62, 20, '#6BCB77', INK, 5);
      drawCrispText(ctx, 'Nhiệm vụ tiếp', 622, 654, { size: 20, font: FONT_DISPLAY, color: '#16301B' });
      drawTownActionIcon(ctx, 'arrow_right', 734, 653, 22, time);
    }
  }

  private renderFireMission(ctx: CanvasRenderingContext2D, time: number): void {
    // Detailed brick rescue building
    drawRoundedCard(ctx, 868, 240, 210, 352, 16, '#FFE8C2', INK, 5);
    ctx.fillStyle = '#E07A5F';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(852, 244);
    ctx.lineTo(973, 184);
    ctx.lineTo(1094, 244);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Warm lit windows
    ctx.fillStyle = '#B8E8FC';
    for (let row = 0; row < 3; row++) {
      for (const wx of [902, 996]) {
        roundRectPath(ctx, wx, 276 + row * 92, 48, 56, 8);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Articulated rotating water-cannon ladder pointing toward aim!
    const cannonBaseX = 248;
    const cannonBaseY = 496;
    const aimAngle = Math.max(-0.85, Math.min(-0.08, Math.atan2(this.aimY - cannonBaseY, this.aimX - cannonBaseX)));
    ctx.save();
    ctx.translate(cannonBaseX, cannonBaseY);
    ctx.rotate(aimAngle);
    ctx.fillStyle = '#DCE3EA';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, 0, -9, 78, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawFireTruck(ctx, 250, 536, 1.55, !this.missionDone, time);

    // Real ballistic flying water droplets
    for (const d of this.waterDrops) {
      ctx.fillStyle = '#5EC8F2';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(d.x - 2, d.y - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flames with HP glow ring
    for (const f of this.fires) {
      if (f.hp <= 0) continue;
      const sc = 0.45 + (f.hp / f.maxHp) * 0.78;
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

    // Swaying Parachuting Cool Cat on victory!
    if (this.missionDone) {
      ctx.save();
      ctx.translate(973, this.catY);
      ctx.rotate(Math.sin(time * 4) * 0.08);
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

    // Swinging pendulum winch cable & magnet
    const hook = this.getHookPos();
    ctx.strokeStyle = '#3B312B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.chopperX, this.chopperY + 20);
    ctx.lineTo(hook.x, hook.y);
    ctx.stroke();

    ctx.save();
    ctx.translate(hook.x, hook.y);
    ctx.rotate(-this.ropeAngle * 0.65);
    ctx.fillStyle = this.heldItem ? '#F25444' : '#5AA9E6';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    roundRectPath(ctx, -22, -10, 44, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Tilting Helicopter following horizontal flight velocity!
    const tilt = Math.max(-0.24, Math.min(0.24, this.chopperVx * 0.00048));
    ctx.save();
    ctx.translate(this.chopperX, this.chopperY);
    ctx.rotate(tilt);
    drawHelicopter(ctx, 0, 0, 1.38, time, false);
    ctx.restore();
  }

  private renderWashMission(ctx: CanvasRenderingContext2D, time: number): void {
    // Tiled Car-Wash Spa Bay with overhead shower nozzles
    drawRoundedCard(ctx, 300, 202, 680, 338, 30, '#E8F7FF', INK, 6);
    drawRoundedCard(ctx, 470, 174, 340, 48, 16, '#7BDFF2', INK, 4);
    drawTownActionIcon(ctx, 'sponge', 506, 198, 28, time);
    drawCrispText(ctx, 'TRẠM SPA RỬA XE', 654, 199, { size: 20, font: FONT_DISPLAY, color: INK });

    // Overhead nozzles
    for (const nx of [460, 640, 820]) {
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      roundRectPath(ctx, nx - 18, 222, 36, 12, 4);
      ctx.fill();
      ctx.stroke();
    }

    drawDumpTruck(ctx, 640, 412, 2.55, false, time, 0);
    if (this.missionDone) {
      drawFunnyHat(ctx, 'crown', 692, 318, 1.65, time);
    }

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

    if (this.scrubbing && !this.missionDone) {
      drawTownActionIcon(ctx, 'sponge', this.spongeX, this.spongeY, 54, time);
    }
  }

  onPointerDown(ev: PointerEventData): void {
    if (this.missionDone && ev.x >= 505 && ev.x <= 775 && ev.y >= 622 && ev.y <= 684) {
      const order: RescueMission[] = ['fire', 'airlift', 'wash'];
      const next = order[(order.indexOf(this.mission) + 1) % order.length];
      soundEngine.playPop(1.2);
      this.setupMission(next, true);
      return;
    }

    if (ev.y >= 88 && ev.y <= 148) {
      const ids: RescueMission[] = ['fire', 'airlift', 'wash'];
      for (let i = 0; i < 3; i++) {
        const bx = 104 + i * 202;
        if (ev.x >= bx && ev.x <= bx + 190) {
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
      this.chopperTargetX = Math.max(140, Math.min(1140, ev.x));
      this.chopperTargetY = Math.max(176, Math.min(390, ev.y - 108));
      soundEngine.playChopper();
      if (!this.heldItem) {
        const hook = this.getHookPos();
        for (const it of this.airItems) {
          if (!it.rescued && Math.hypot(it.x - hook.x, it.y - hook.y) < 92) {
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
      if (Math.hypot(x - (640 + sp.ox), y - (400 + sp.oy)) < sp.r + 30) {
        sp.clean = true;
        cleanedAny = true;
        this.app.particles.spawn({
          x,
          y,
          vx: (Math.random() - 0.5) * 80,
          vy: -60 - Math.random() * 50,
          size: 13,
          color: '#FFFFFF',
          maxLife: 0.72,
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
      this.chopperTargetX = Math.max(140, Math.min(1140, ev.x));
      this.chopperTargetY = Math.max(176, Math.min(390, ev.y - 108));
      if (!this.heldItem) {
        const hook = this.getHookPos();
        for (const it of this.airItems) {
          if (!it.rescued && Math.hypot(it.x - hook.x, it.y - hook.y) < 88) {
            this.heldItem = it;
            soundEngine.playSnap();
            break;
          }
        }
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
        // Release with momentum & real gravity drop!
        this.heldItem.vx = this.chopperVx * 0.45;
        this.heldItem.vy = 20;
        soundEngine.playPop(0.98);
        this.heldItem = null;
      }
    }
  }
}
