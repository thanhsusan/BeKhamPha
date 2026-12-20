import Matter from 'matter-js';
import {
  GameApp,
  PointerEventData,
  Scene,
  fillFullBackdrop,
  fillFullGround,
} from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W, PhysicsSandbox, getBodyMeta } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawDumpTruck,
  drawFireTruck,
  drawHelicopter,
  drawRocket,
  drawRoundedCard,
  drawSmoothCloud,
  drawTrain,
  drawWoodBlock,
  radialShade,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';

interface ParachuteDrop {
  x: number;
  y: number;
  vy: number;
  phase: number;
  color: string;
}

export class TownPhysicsScene implements Scene {
  id = 'town' as const;
  title = 'Thành Phố Xe Cộ';
  private app!: GameApp;
  private sandbox!: PhysicsSandbox;
  private crates: Matter.Body[] = [];
  private dumpTruck!: Matter.Body;
  private fireTruck!: Matter.Body;
  private trainBody!: Matter.Body;
  private rocketX = 1142;
  private rocketY = 516;
  private rocketLaunching = false;
  private rocketVelY = 0;
  private shakeTimer = 0;
  private isNight = false;
  private fireSirenTimer = 0;
  private craneHookX = 270;
  private craneHookY = 235;
  private draggingCrane = false;
  private heldCrate: Matter.Body | null = null;
  private deliveredCrates = new Set<number>();
  private trainAutoDir = 1;
  private dumpTilt = 0;
  private dumpTiltTimer = 0;
  private rainDrops: Array<{ x: number; y: number; vy: number }> = [];
  private cloudX = 290;
  private cloudY = 124;
  private draggingCloud = false;

  // Rescue Helicopter Air-Drop!
  private chopperX = 360;
  private chopperDir = 1;
  private chopperCarrying = true;
  private drops: ParachuteDrop[] = [];

  // Mini-Firefighting & Toy House Rescue
  private fireActive = true;
  private fireHealth = 100;
  private fireMaxHealth = 100;
  private fireRespawnTimer = 0;
  private targetCrates = 3;
  private level: DifficultyLevel = 1;
  private rocketsLaunched = 0;
  private firesExtinguished = 0;
  private trafficLight: 'green' | 'yellow' | 'red' = 'green';
  private rainbowAlpha = 0;

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('town');
    this.setupLevel(this.level, true);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.setupLevel(level, false);
  }

  private setupLevel(level: DifficultyLevel, speakIntro: boolean): void {
    this.sandbox?.dispose();
    this.level = level;
    this.isNight = level === 3;
    this.rocketLaunching = false;
    this.rocketY = 516;
    this.rocketVelY = 0;
    this.shakeTimer = 0;
    this.fireSirenTimer = 0;
    this.dumpTilt = 0;
    this.dumpTiltTimer = 0;
    this.deliveredCrates.clear();
    this.rainDrops = [];
    this.drops = [];
    this.chopperX = 340;
    this.chopperDir = 1;
    this.chopperCarrying = true;
    this.heldCrate = null;
    this.fireActive = true;
    this.fireMaxHealth = level === 1 ? 75 : level === 2 ? 110 : 145;
    this.fireHealth = this.fireMaxHealth;
    this.fireRespawnTimer = 0;
    this.targetCrates = level === 1 ? 3 : level === 2 ? 4 : 5;
    this.rocketsLaunched = 0;
    this.firesExtinguished = 0;
    this.trafficLight = 'green';
    this.rainbowAlpha = 0;

    this.sandbox = new PhysicsSandbox({
      gravityY: 1.0,
      particles: this.app.particles,
      bounds: { left: 20, top: 20, right: LOGICAL_W - 20, bottom: 635 },
    });

    const ground = Matter.Bodies.rectangle(LOGICAL_W / 2, 665, LOGICAL_W + 400, 70, {
      isStatic: true,
      friction: 0.75,
    });
    const warehousePlatform = Matter.Bodies.rectangle(885, 560, 190, 22, {
      isStatic: true,
      friction: 0.7,
    });
    this.sandbox.addBody(ground, { kind: 'ground', material: 'wood', draggable: false });
    this.sandbox.addBody(warehousePlatform, { kind: 'platform', material: 'wood', draggable: false });

    this.dumpTruck = Matter.Bodies.rectangle(365, 584, 128, 60, {
      density: 0.004,
      friction: 0.2,
      restitution: 0.25,
      frictionAir: 0.02,
    });
    this.sandbox.addBody(this.dumpTruck, { kind: 'dumpTruck', material: 'wood', draggable: true });

    this.fireTruck = Matter.Bodies.rectangle(530, 584, 124, 58, {
      density: 0.004,
      friction: 0.2,
      restitution: 0.25,
      frictionAir: 0.02,
    });
    this.sandbox.addBody(this.fireTruck, { kind: 'fireTruck', material: 'wood', draggable: true });

    this.trainBody = Matter.Bodies.rectangle(690, 584, 124, 62, {
      density: 0.0045,
      friction: 0.14,
      restitution: 0.2,
      frictionAir: 0.015,
    });
    this.sandbox.addBody(this.trainBody, { kind: 'train', material: 'wood', draggable: true });

    this.crates = [];
    const crateColors = ['#FFB703', '#4ECDC4', '#F26B5B', '#6BCB77', '#9B7EDE'];
    const crateCoords = [
      [182, 598],
      [234, 598],
      [286, 598],
      [208, 550],
      [260, 550],
    ];
    for (let i = 0; i < 5; i++) {
      const [cx, cy] = crateCoords[i];
      const box = Matter.Bodies.rectangle(cx, cy, 44, 44, {
        restitution: 0.22,
        friction: 0.72,
        density: 0.0022,
      });
      this.sandbox.addBody(box, {
        kind: 'crate',
        material: 'wood',
        draggable: true,
        color: crateColors[i],
        label: String(i + 1),
      });
      this.crates.push(box);
    }

    if (speakIntro) {
      narration.speak('Thành phố Xe cộ nè!', { clipId: 'town_intro', priority: 'intro' });
    }
  }

  exit(): void {
    this.sandbox.dispose();
  }

  getRepeatInstruction(): string {
    return `Cấp ${this.level}: gọi trực thăng thả hàng, xếp ${this.targetCrates} thùng lên kho và dập lửa trên mái nhà nha!`;
  }

  private triggerChopperDrop(): void {
    const colors = ['#FF6B6B', '#FFB703', '#4ECDC4', '#6BCB77', '#9B7EDE'];
    soundEngine.playChopper();
    narration.triggerHaptic(14);
    this.drops.push({
      x: Math.max(180, Math.min(920, this.chopperX)),
      y: 196,
      vy: 66,
      phase: Math.random() * Math.PI * 2,
      color: colors[this.crates.length % colors.length],
    });
    this.chopperCarrying = false;
    window.setTimeout(() => {
      this.chopperCarrying = true;
    }, 1800);
  }

  private spawnCrateAt(x: number, y: number, color?: string): void {
    const colors = ['#FFB703', '#4ECDC4', '#F26B5B', '#6BCB77', '#9B7EDE'];
    const box = Matter.Bodies.rectangle(x, y, 44, 44, {
      restitution: 0.25,
      friction: 0.68,
    });
    this.sandbox.addBody(box, {
      kind: 'crate',
      material: 'wood',
      draggable: true,
      color: color ?? colors[this.crates.length % colors.length],
      label: String(this.crates.length + 1),
    });
    this.crates.push(box);
  }

  update(dt: number): void {
    this.sandbox.step(dt);

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt * 2.5);

    // Helicopter patrolling upper sky cleanly below tabs
    this.chopperX += this.chopperDir * 72 * dt;
    if (this.chopperX > 980) this.chopperDir = -1;
    if (this.chopperX < 250) this.chopperDir = 1;

    // Parachute supply crates gently swaying down
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.phase += dt * 3.2;
      d.y += d.vy * dt;
      d.x += Math.sin(d.phase) * 28 * dt;
      if (d.y >= 518) {
        this.spawnCrateAt(d.x, d.y, d.color);
        soundEngine.playSnap();
        this.app.particles.burstStars(d.x, d.y, 8);
        this.drops.splice(i, 1);
      }
    }

    // Dump truck hydraulic bed animation
    if (this.dumpTiltTimer > 0) {
      this.dumpTiltTimer -= dt;
      this.dumpTilt = Math.min(1, this.dumpTilt + dt * 3.2);
    } else {
      this.dumpTilt = Math.max(0, this.dumpTilt - dt * 2.4);
    }

    for (const v of [this.dumpTruck, this.fireTruck, this.trainBody]) {
      if (Math.abs(v.angle) > 0.35) {
        Matter.Body.setAngularVelocity(v, -v.angle * 0.12);
      }
    }

    if (Math.random() < 0.08) {
      this.app.particles.emitSmoke(this.trainBody.position.x + 22, this.trainBody.position.y - 44);
    }

    // Fire truck pressurized spray & toy house rescue
    const houseX = 1020;
    if (this.fireSirenTimer > 0) {
      this.fireSirenTimer -= dt;
      // Gently drive fire truck closer to burning house if far away
      const distX = houseX - this.fireTruck.position.x;
      if (this.fireActive && Math.abs(distX) > 210) {
        Matter.Body.setVelocity(this.fireTruck, {
          x: Math.sign(distX) * 3.4,
          y: this.fireTruck.velocity.y,
        });
      }
      const dir = this.fireTruck.position.x < houseX ? 1 : -1;
      if (Math.random() < 0.85) {
        this.app.particles.emitWater(
          this.fireTruck.position.x + dir * 24,
          this.fireTruck.position.y - 30,
          dir * 210,
          -190
        );
      }
      if (this.fireActive && Math.abs(this.fireTruck.position.x - houseX) < 320) {
        this.fireHealth -= 48 * dt;
        if (this.fireHealth <= 0) {
          this.fireActive = false;
          this.firesExtinguished += 1;
          this.fireRespawnTimer = this.level === 3 ? 6 : 9;
          this.rainbowAlpha = Math.max(this.rainbowAlpha, 0.85);
          store.addStars('town', 1);
          this.app.particles.emitSmoke(houseX, 468);
          this.app.particles.burstStars(houseX, 470, 18);
          void narration.celebrate('Dập tắt rồi! Giỏi quá!', 'praise', 'town_fire_done');
        }
      }
    }

    if (!this.fireActive && this.fireRespawnTimer > 0) {
      this.fireRespawnTimer -= dt;
      if (this.fireRespawnTimer <= 0) {
        this.fireActive = true;
        this.fireHealth = this.fireMaxHealth;
      }
    }

    if (this.heldCrate) {
      Matter.Body.setPosition(this.heldCrate, {
        x: this.craneHookX,
        y: this.craneHookY + 34,
      });
      Matter.Body.setVelocity(this.heldCrate, { x: 0, y: 0 });
    }

    for (const c of this.crates) {
      if (
        !this.deliveredCrates.has(c.id) &&
        c.position.x > 790 &&
        c.position.x < 980 &&
        c.position.y > 455 &&
        c.position.y < 555 &&
        c.speed < 1.2
      ) {
        this.deliveredCrates.add(c.id);
        this.app.particles.burstStars(c.position.x, c.position.y, 12);
        store.addStars('town', 1);
        soundEngine.playSuccessFanfare();
        if (this.deliveredCrates.size >= this.targetCrates) {
          void narration.celebrate('Xếp xong rồi, giỏi quá trời!', 'praise', 'town_mission_done');
        } else {
          narration.speak('Thêm một thùng rồi nè!', { clipId: 'town_crate_ok', priority: 'chatter' });
        }
      }
    }

    if (this.draggingCloud && !this.isNight) {
      this.rainbowAlpha = Math.min(1, this.rainbowAlpha + dt * 0.45);
    } else if (this.isNight) {
      this.rainbowAlpha = Math.max(0, this.rainbowAlpha - dt * 0.8);
    } else {
      this.rainbowAlpha = Math.max(0, this.rainbowAlpha - dt * 0.04);
    }

    // Traffic light affects both Train and Dump Truck!
    for (const v of [this.trainBody, this.dumpTruck]) {
      if (this.trafficLight === 'red' && Math.abs(v.velocity.x) > 0.2) {
        Matter.Body.setVelocity(v, { x: v.velocity.x * 0.8, y: v.velocity.y });
      } else if (this.trafficLight === 'yellow' && Math.abs(v.velocity.x) > 2.2) {
        Matter.Body.setVelocity(v, { x: v.velocity.x * 0.93, y: v.velocity.y });
      }
    }

    if (Math.abs(this.trainBody.velocity.x) > 0.6 && Math.random() < 0.22) {
      this.app.particles.emitSmoke(this.trainBody.position.x + 26, this.trainBody.position.y - 44);
    }

    if (this.rocketLaunching) {
      this.rocketVelY -= 560 * dt;
      this.rocketY += this.rocketVelY * dt;
      this.shakeTimer = Math.max(this.shakeTimer, 0.25);
      this.app.particles.emitFlame(this.rocketX, this.rocketY + 38);
      if (Math.random() < 0.6) {
        this.app.particles.emitSmoke(this.rocketX, this.rocketY + 52);
      }
      if (this.rocketY < -95) {
        this.rocketLaunching = false;
        this.rocketY = 516;
        this.rocketVelY = 0;
        this.rocketsLaunched += 1;
        store.addStars('town', 1);
        this.app.particles.burstStars(this.rocketX, 460, 16);
        void narration.celebrate('Tên lửa bay vút lên trời rồi!');
      }
    }

    if (this.draggingCloud && this.rainDrops.length < 44) {
      this.rainDrops.push({
        x: this.cloudX + (Math.random() - 0.5) * 90,
        y: this.cloudY + 26,
        vy: 260,
      });
    }
    for (let i = this.rainDrops.length - 1; i >= 0; i--) {
      const r = this.rainDrops[i];
      r.vy += 420 * dt;
      r.y += r.vy * dt;
      if (r.y > 625) {
        this.app.particles.emitWater(r.x, 622, (Math.random() - 0.5) * 60, -60);
        soundEngine.playRainDrop();
        this.rainDrops.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate(
        Math.sin(time * 60) * 5 * this.shakeTimer,
        Math.cos(time * 52) * 3.5 * this.shakeTimer
      );
    }

    if (this.isNight) {
      fillFullBackdrop(ctx, '#162440', '#274469');
    } else {
      fillFullBackdrop(ctx, '#AEE4FF', '#FAF3E3', '#DCF4FF');
    }

    if (this.isNight) {
      ctx.fillStyle = '#FFE599';
      for (let i = 0; i < 28; i++) {
        const sx = (i * 197 + 60) % LOGICAL_W;
        const sy = (i * 89 + 40) % 300;
        const r = 1.6 + Math.sin(time * 3 + i) * 1.1;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.8, r), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rainbow arc after rain or rescuing house
    if (this.rainbowAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = this.rainbowAlpha * 0.65;
      const rColors = ['#FF6B6B', '#FFB703', '#FFD166', '#6BCB77', '#5AA9E6', '#9B7EDE'];
      rColors.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(640, 595, 398 - i * 11, Math.PI, 0);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Parallax shaded cityscape with Clock Tower & Bakery awning
    const buildings = [
      { x: 265, w: 78, h: 175, c: this.isNight ? '#35496E' : '#F4D8CD', clock: false },
      { x: 356, w: 94, h: 245, c: this.isNight ? '#2D4164' : '#DCEEFB', clock: true },
      { x: 462, w: 74, h: 158, c: this.isNight ? '#384E73' : '#FCE6B8', clock: false },
      { x: 682, w: 86, h: 192, c: this.isNight ? '#2E4366' : '#E2F2D5', clock: false },
    ];
    for (const b of buildings) {
      ctx.save();
      ctx.fillStyle = verticalGrad(ctx, 560 - b.h, 628, b.c, 16, -22);
      roundRectPath(ctx, b.x, 560 - b.h, b.w, b.h + 70, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(59,49,43,0.16)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = this.isNight ? '#24344D' : 'rgba(59, 49, 43, 0.1)';
      roundRectPath(ctx, b.x + 12, 548 - b.h, b.w - 24, 14, 4);
      ctx.fill();
      if (b.clock) {
        const ccx = b.x + b.w / 2;
        const ccy = 592 - b.h;
        ctx.fillStyle = '#FFFDF7';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ccx, ccy, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ccx, ccy);
        ctx.lineTo(ccx + Math.cos(time * 0.5) * 12, ccy + Math.sin(time * 0.5) * 12);
        ctx.moveTo(ccx, ccy);
        ctx.lineTo(ccx + Math.cos(time * 0.1) * 9, ccy + Math.sin(time * 0.1) * 9);
        ctx.stroke();
      }
      ctx.fillStyle = this.isNight ? '#FFE082' : 'rgba(255,255,255,0.74)';
      for (let wy = (b.clock ? 625 : 585) - b.h; wy < 520; wy += 28) {
        ctx.fillRect(b.x + 15, wy, 14, 16);
        ctx.fillRect(b.x + b.w - 29, wy, 14, 16);
      }
      ctx.restore();
    }

    // Distant rolling hills
    ctx.save();
    ctx.fillStyle = verticalGrad(ctx, 490, 635, this.isNight ? '#2D4F3E' : '#B7E4C7', 16, -24);
    ctx.beginPath();
    ctx.moveTo(-900, 628);
    ctx.lineTo(0, 628);
    ctx.quadraticCurveTo(280, 488, 640, 560);
    ctx.quadraticCurveTo(960, 635, LOGICAL_W, 510);
    ctx.lineTo(LOGICAL_W + 900, 535);
    ctx.lineTo(LOGICAL_W + 900, 640);
    ctx.lineTo(-900, 640);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Shaded park trees & white picket fence
    for (const tx of [240, 575]) {
      ctx.save();
      ctx.fillStyle = verticalGrad(ctx, 560, 628, '#B57D40', 18, -22);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, tx - 6, 560, 12, 68, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = radialShade(ctx, tx - 6, 540, 32, this.isNight ? '#2D6A4F' : '#52B788', 22, -22);
      ctx.beginPath();
      ctx.arc(tx, 548, 28, 0, Math.PI * 2);
      ctx.arc(tx - 16, 558, 18, 0, Math.PI * 2);
      ctx.arc(tx + 16, 558, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = this.isNight ? '#9FA6B2' : '#FFFDF7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (let fx = 285; fx <= 545; fx += 24) {
      ctx.fillRect(fx, 600, 10, 28);
      ctx.strokeRect(fx, 600, 10, 28);
    }
    ctx.restore();

    // Fireflies at night
    if (this.isNight) {
      ctx.save();
      for (let i = 0; i < 8; i++) {
        const fx = 240 + i * 115 + Math.sin(time * 1.4 + i) * 28;
        const fy = 455 + Math.cos(time * 1.8 + i * 1.3) * 24;
        const a = 0.35 + Math.sin(time * 4 + i * 2) * 0.35;
        ctx.fillStyle = `rgba(255, 232, 115, ${a})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Streetlamps
    for (const lx of [345, 760]) {
      ctx.save();
      if (this.isNight) {
        const cone = ctx.createRadialGradient(lx, 505, 8, lx, 560, 82);
        cone.addColorStop(0, 'rgba(255, 232, 130, 0.58)');
        cone.addColorStop(1, 'rgba(255, 232, 130, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.arc(lx, 545, 80, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#524842';
      ctx.fillRect(lx - 3, 510, 6, 118);
      ctx.fillStyle = this.isNight ? '#FFF3B0' : '#E2E8F0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(lx, 506, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Interactive Traffic Light
    ctx.save();
    ctx.fillStyle = '#524842';
    ctx.fillRect(671, 520, 8, 108);
    drawRoundedCard(ctx, 654, 458, 42, 84, 12, '#3B312B', INK, 3);
    const tlColors: Array<{ key: 'red' | 'yellow' | 'green'; y: number; on: string; off: string }> = [
      { key: 'red', y: 476, on: '#FF595E', off: '#5C3A3A' },
      { key: 'yellow', y: 500, on: '#FFD166', off: '#5E5338' },
      { key: 'green', y: 524, on: '#6BCB77', off: '#35523A' },
    ];
    for (const light of tlColors) {
      const lit = this.trafficLight === light.key;
      ctx.fillStyle = lit ? light.on : light.off;
      ctx.beginPath();
      ctx.arc(675, light.y, 9, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,255,255,0.52)';
        ctx.beginPath();
        ctx.arc(672, light.y - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Sun / Moon interactive toggle
    ctx.save();
    ctx.translate(152, 84);
    ctx.fillStyle = radialShade(ctx, -6, -6, 30, this.isNight ? '#FFF1A8' : '#FFD166', 24, -20);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (this.isNight) {
      ctx.fillStyle = '#162440';
      ctx.beginPath();
      ctx.arc(10, -6, 19, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Rain Cloud
    drawSmoothCloud(ctx, this.cloudX, this.cloudY, 1.02, {
      outlined: true,
      withFace: true,
      tint: this.draggingCloud ? '#E4F4FF' : '#FFFFFF',
    });
    ctx.fillStyle = '#5EC8F2';
    for (const r of this.rainDrops) {
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rescue Helicopter patrolling sky
    ctx.save();
    ctx.translate(this.chopperX, 162 + Math.sin(time * 2.4) * 7);
    if (this.chopperDir < 0) ctx.scale(-1, 1);
    drawHelicopter(ctx, 0, 0, 0.92, time, this.chopperCarrying);
    ctx.restore();

    // Falling Parachute Supply Crates
    for (const d of this.drops) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(Math.sin(d.phase) * 0.14);
      // Canopy
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-24, -28);
      ctx.lineTo(-8, 0);
      ctx.moveTo(24, -28);
      ctx.lineTo(8, 0);
      ctx.moveTo(0, -32);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.fillStyle = verticalGrad(ctx, -56, -24, '#F26B5B', 22, -20);
      ctx.beginPath();
      ctx.arc(0, -28, 28, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -28, 14, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawWoodBlock(ctx, 34, 34, d.color, '★', 7);
      ctx.restore();
    }

    // Full-bleed Asphalt Road + crosswalk curb
    fillFullGround(ctx, 628, '#6F655E', INK);
    ctx.fillStyle = '#E8DFD1';
    for (let cx = 640; cx <= 720; cx += 22) {
      ctx.fillRect(cx, 632, 12, 5);
    }
    ctx.fillStyle = '#FFD166';
    for (let x = -450; x < LOGICAL_W + 450; x += 90) {
      ctx.fillRect(x, 668, 46, 8);
    }

    // Mission Chip in safe top area
    drawRoundedCard(ctx, 290, 20, 488, 48, 20, 'rgba(255,253,247,0.95)', INK, 3);
    drawCrispText(
      ctx,
      `Nhiệm vụ: Kho ${this.deliveredCrates.size}/${this.targetCrates}  •  Dập lửa ${this.firesExtinguished}  •  Tên lửa ${this.rocketsLaunched}`,
      534,
      45,
      { size: 15, weight: 800, font: FONT_DISPLAY, color: INK }
    );

    // Warehouse drop zone
    const highlightDrop = this.heldCrate !== null;
    drawRoundedCard(
      ctx,
      790,
      455,
      190,
      96,
      16,
      highlightDrop ? 'rgba(107, 203, 119, 0.44)' : 'rgba(255, 224, 178, 0.84)',
      highlightDrop ? '#2A9D8F' : '#FB8500',
      0
    );
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#F26B5B' : '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, 790 + i * 31.6, 444, 31.6, 16, 4);
      ctx.fill();
      ctx.stroke();
    }
    drawCrispText(ctx, `Kho hàng (${this.deliveredCrates.size}/${this.targetCrates})`, 885, 480, {
      size: 16.5,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    ctx.save();
    ctx.translate(885, 560);
    drawWoodBlock(ctx, 190, 22, '#D9A76A', undefined, 6);
    ctx.restore();

    // 2-Story Toy House Rescue Target (with roof flames & extinguish progress ring!)
    ctx.save();
    const hx = 1020;
    ctx.fillStyle = verticalGrad(ctx, 512, 628, '#FFF3D6', 12, -20);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    roundRectPath(ctx, hx - 40, 512, 80, 116, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = verticalGrad(ctx, 476, 514, '#E07A5F', 20, -24);
    ctx.beginPath();
    ctx.moveTo(hx - 48, 514);
    ctx.lineTo(hx, 476);
    ctx.lineTo(hx + 48, 514);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lit windows & door
    ctx.fillStyle = this.isNight ? '#FFE082' : '#B8E8FC';
    for (const wx of [hx - 24, hx + 8]) {
      roundRectPath(ctx, wx, 532, 16, 18, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#D9A76A';
    roundRectPath(ctx, hx - 12, 580, 24, 48, 6);
    ctx.fill();
    ctx.stroke();

    if (this.fireActive) {
      const ratio = Math.max(0.25, this.fireHealth / this.fireMaxHealth);
      for (const ox of [-16, 0, 16]) {
        ctx.save();
        ctx.translate(hx + ox, 486);
        const fScale = ratio * (ox === 0 ? 1.15 : 0.78);
        ctx.scale(fScale, fScale);
        const fl = Math.sin(time * 16 + ox) * 5;
        ctx.fillStyle = '#FF595E';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -38 + fl);
        ctx.quadraticCurveTo(18, -12, 11, 2);
        ctx.lineTo(-11, 2);
        ctx.quadraticCurveTo(-18, -12, 0, -38 + fl);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(0, -9, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Circular water-extinguish progress ring above house
      const pctDone = 1 - this.fireHealth / this.fireMaxHealth;
      if (pctDone > 0.02) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(hx, 434, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#5AA9E6';
        ctx.beginPath();
        ctx.arc(hx, 434, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pctDone);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Magnetic Crane tower with truss crossbars
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillStyle = verticalGrad(ctx, 170, 628, '#FFB703', 24, -20);
    roundRectPath(ctx, 108, 170, 26, 460, 6);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(139, 90, 20, 0.55)';
    ctx.lineWidth = 2.2;
    for (let ty = 200; ty < 605; ty += 36) {
      ctx.beginPath();
      ctx.moveTo(111, ty);
      ctx.lineTo(131, ty + 24);
      ctx.moveTo(131, ty);
      ctx.lineTo(111, ty + 24);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, 102, 165, 340, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.craneHookX, 187);
    ctx.lineTo(this.craneHookX, this.craneHookY);
    ctx.stroke();
    if (this.heldCrate) {
      ctx.fillStyle = 'rgba(242, 107, 91, 0.25)';
      ctx.beginPath();
      ctx.arc(this.craneHookX, this.craneHookY + 4, 28 + Math.sin(time * 8) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = this.heldCrate ? '#F26B5B' : '#5AA9E6';
    roundRectPath(ctx, this.craneHookX - 24, this.craneHookY - 12, 48, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Rocket Launchpad & Rocket
    ctx.save();
    ctx.fillStyle = verticalGrad(ctx, 566, 628, '#524842', 12, -18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, this.rocketX - 48, 566, 96, 62, 10);
    ctx.fill();
    ctx.stroke();
    drawRocket(ctx, this.rocketX, this.rocketY, 1.15, this.rocketLaunching, time);
    ctx.restore();

    drawRoundedCard(ctx, 1076, 142, 130, 54, 20, '#F26B5B', INK, 5);
    drawCrispText(ctx, 'PHÓNG!', 1141, 170, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFF9EE',
    });

    for (const c of this.crates) {
      const meta = getBodyMeta(c);
      ctx.save();
      ctx.translate(c.position.x, c.position.y);
      ctx.rotate(c.angle);
      drawWoodBlock(ctx, 44, 44, meta?.color ?? '#FFB703', meta?.label, 9);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.dumpTruck.position.x, this.dumpTruck.position.y);
    ctx.rotate(this.dumpTruck.angle);
    drawDumpTruck(ctx, 0, 0, 1.05, this.isNight, time, this.dumpTilt);
    ctx.restore();

    ctx.save();
    ctx.translate(this.fireTruck.position.x, this.fireTruck.position.y);
    ctx.rotate(this.fireTruck.angle);
    drawFireTruck(ctx, 0, 0, 1.02, this.fireSirenTimer > 0, time);
    ctx.restore();

    ctx.save();
    ctx.translate(this.trainBody.position.x, this.trainBody.position.y);
    ctx.rotate(this.trainBody.angle);
    drawTrain(ctx, 0, 0, 1.05, time);
    ctx.restore();

    // 4-Button Bottom Quick Toolbar (cleanly clear of Bibo!)
    const btns = [
      { label: '+ Thùng gỗ', bg: '#FFD166' },
      { label: 'Trực thăng', bg: '#8ECAE6' },
      { label: 'Chạy tàu', bg: '#7BDFF2' },
      { label: 'Xịt cứu hỏa', bg: '#FFADAD' },
    ];
    btns.forEach((b, i) => {
      const bx = 150 + i * 195;
      drawRoundedCard(ctx, bx, 648, 180, 48, 18, b.bg, INK, 4);
      drawCrispText(ctx, b.label, bx + 90, 673, { size: 17, font: FONT_DISPLAY });
    });

    ctx.restore();
    void FONT_BODY;
  }

  onPointerDown(ev: PointerEventData): void {
    if (Math.hypot(ev.x - 152, ev.y - 84) <= 44) {
      this.isNight = !this.isNight;
      soundEngine.playMarimba(this.isNight ? 2 : 5, 0.22);
      narration.speak(
        this.isNight ? 'Trời tối rồi, bật đèn xe nha!' : 'Trời sáng rồi nè!',
        { clipId: this.isNight ? 'town_night' : 'town_day', priority: 'chatter' }
      );
      return;
    }

    // Tap helicopter -> drop supply crate!
    if (Math.hypot(ev.x - this.chopperX, ev.y - 162) <= 60) {
      this.triggerChopperDrop();
      return;
    }

    // Tap falling parachute crate to open/pop it fast
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (Math.hypot(ev.x - d.x, ev.y - d.y) <= 42) {
        this.spawnCrateAt(d.x, d.y, d.color);
        soundEngine.playPop(1.3);
        this.app.particles.burstStars(d.x, d.y, 10);
        this.drops.splice(i, 1);
        return;
      }
    }

    // Interactive Traffic Light tap
    if (ev.x >= 646 && ev.x <= 704 && ev.y >= 450 && ev.y <= 550) {
      this.trafficLight =
        this.trafficLight === 'green'
          ? 'yellow'
          : this.trafficLight === 'yellow'
            ? 'red'
            : 'green';
      soundEngine.playMarimba(
        this.trafficLight === 'green' ? 5 : this.trafficLight === 'yellow' ? 3 : 1,
        0.24
      );
      narration.triggerHaptic(12);
      this.app.particles.burstStars(675, 500, 6);
      narration.speak(
        this.trafficLight === 'red'
          ? 'Đèn đỏ, xe dừng lại nha!'
          : this.trafficLight === 'yellow'
            ? 'Đèn vàng, đi chậm thôi!'
            : 'Đèn xanh, chạy thôi nào!',
        { interrupt: true, priority: 'essential' }
      );
      return;
    }

    if (Math.hypot(ev.x - this.cloudX, ev.y - this.cloudY) <= 58) {
      this.draggingCloud = true;
      soundEngine.playBubble();
      narration.speak('Mưa rơi mát quá!', { clipId: 'town_rain', priority: 'chatter' });
      return;
    }

    if (
      (ev.x >= 1076 && ev.x <= 1206 && ev.y >= 142 && ev.y <= 196) ||
      Math.hypot(ev.x - this.rocketX, ev.y - this.rocketY) <= 55
    ) {
      if (!this.rocketLaunching) {
        this.rocketLaunching = true;
        this.rocketVelY = -80;
        this.shakeTimer = 1;
        soundEngine.playRocketLaunch();
        narration.triggerHaptic(22);
        narration.speak('Ba, hai, một, phóng!', { clipId: 'town_rocket', priority: 'chatter' });
      }
      return;
    }

    // Bottom 4-button toolbar
    if (ev.y >= 648 && ev.y <= 696) {
      if (ev.x >= 150 && ev.x <= 330) {
        this.spawnCrateAt(210 + Math.random() * 110, 140);
        soundEngine.playPop(1.1);
        return;
      }
      if (ev.x >= 345 && ev.x <= 525) {
        this.triggerChopperDrop();
        return;
      }
      if (ev.x >= 540 && ev.x <= 720) {
        soundEngine.playTrainWhistle();
        if (this.trafficLight === 'red') {
          this.trafficLight = 'green';
        }
        Matter.Body.setVelocity(this.trainBody, { x: 8.5 * this.trainAutoDir, y: -1 });
        this.trainAutoDir *= -1;
        narration.speak('Tu tu! Tàu chạy nha!', { clipId: 'town_train', priority: 'chatter' });
        return;
      }
      if (ev.x >= 735 && ev.x <= 915) {
        soundEngine.playFireSiren();
        this.fireSirenTimer = 4.2;
        narration.speak('Có lửa nè, xịt nước lẹ!', { clipId: 'town_fire', priority: 'chatter' });
        return;
      }
    }

    // Magnetic crane hook grab
    if (Math.hypot(ev.x - this.craneHookX, ev.y - this.craneHookY) <= 44) {
      this.draggingCrane = true;
      soundEngine.playSnap();
      return;
    }

    const hitBody = this.sandbox.startDrag(ev.id, ev.x, ev.y);
    if (hitBody === this.dumpTruck) {
      soundEngine.playCarHorn();
      this.dumpTiltTimer = 1.6;
      if (this.trafficLight === 'green') {
        Matter.Body.setVelocity(this.dumpTruck, { x: 5.5, y: 0 });
      }
    } else if (hitBody === this.fireTruck) {
      soundEngine.playFireSiren();
      this.fireSirenTimer = 3.2;
    } else if (hitBody === this.trainBody) {
      soundEngine.playTrainWhistle();
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.draggingCloud) {
      this.cloudX = Math.max(120, Math.min(LOGICAL_W - 120, ev.x));
      this.cloudY = Math.max(96, Math.min(260, ev.y));
      return;
    }
    if (this.draggingCrane) {
      this.craneHookX = Math.max(145, Math.min(960, ev.x));
      this.craneHookY = Math.max(205, Math.min(540, ev.y));
      if (!this.heldCrate) {
        for (const c of this.crates) {
          if (Math.hypot(c.position.x - this.craneHookX, c.position.y - this.craneHookY) < 48) {
            this.heldCrate = c;
            soundEngine.playSnap();
            break;
          }
        }
      }
      return;
    }
    this.sandbox.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.draggingCloud = false;
    if (this.draggingCrane) {
      this.draggingCrane = false;
      if (this.heldCrate) {
        soundEngine.playPop(0.95);
        this.heldCrate = null;
      }
    }
    this.sandbox.endDrag(ev.id);
  }
}
