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
  drawRocket,
  drawRoundedCard,
  drawSmoothCloud,
  drawTrain,
  drawWoodBlock,
  roundRectPath,
} from '../graphics/painter';

export class TownPhysicsScene implements Scene {
  id = 'town' as const;
  title = 'Thành Phố Xe Cộ';
  private app!: GameApp;
  private sandbox!: PhysicsSandbox;
  private crates: Matter.Body[] = [];
  private dumpTruck!: Matter.Body;
  private fireTruck!: Matter.Body;
  private trainBody!: Matter.Body;
  private rocketX = 1140;
  private rocketY = 518;
  private rocketLaunching = false;
  private rocketVelY = 0;
  private isNight = false;
  private fireSirenTimer = 0;
  private craneHookX = 270;
  private craneHookY = 235;
  private draggingCrane = false;
  private heldCrate: Matter.Body | null = null;
  private deliveredCrates = new Set<number>();
  private trainAutoDir = 1;
  private rainDrops: Array<{ x: number; y: number; vy: number }> = [];
  private cloudX = 290;
  private cloudY = 124;
  private draggingCloud = false;

  // Mini-Firefighting & Level Mission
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
    this.rocketY = 518;
    this.rocketVelY = 0;
    this.fireSirenTimer = 0;
    this.deliveredCrates.clear();
    this.rainDrops = [];
    this.heldCrate = null;
    this.fireActive = true;
    this.fireMaxHealth = level === 1 ? 75 : level === 2 ? 110 : 150;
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
    const warehousePlatform = Matter.Bodies.rectangle(890, 560, 195, 22, {
      isStatic: true,
      friction: 0.7,
    });
    this.sandbox.addBody(ground, { kind: 'ground', material: 'wood', draggable: false });
    this.sandbox.addBody(warehousePlatform, { kind: 'platform', material: 'wood', draggable: false });

    // Vehicles cleanly spaced apart on the road; warehouse stays clear for crate delivery!
    this.dumpTruck = Matter.Bodies.rectangle(375, 584, 128, 60, {
      density: 0.004,
      friction: 0.2,
      restitution: 0.25,
      frictionAir: 0.02,
    });
    this.sandbox.addBody(this.dumpTruck, { kind: 'dumpTruck', material: 'wood', draggable: true });

    this.fireTruck = Matter.Bodies.rectangle(535, 584, 124, 58, {
      density: 0.004,
      friction: 0.2,
      restitution: 0.25,
      frictionAir: 0.02,
    });
    this.sandbox.addBody(this.fireTruck, { kind: 'fireTruck', material: 'wood', draggable: true });

    this.trainBody = Matter.Bodies.rectangle(695, 584, 124, 62, {
      density: 0.0045,
      friction: 0.14,
      restitution: 0.2,
      frictionAir: 0.015,
    });
    this.sandbox.addBody(this.trainBody, { kind: 'train', material: 'wood', draggable: true });

    // Wooden crates neatly stacked in the left construction bay (x = 185..291)
    this.crates = [];
    const crateColors = ['#FFB703', '#4ECDC4', '#F26B5B', '#6BCB77', '#9B7EDE'];
    const crateCoords = [
      [185, 598],
      [238, 598],
      [291, 598],
      [212, 550],
      [265, 550],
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
    return `Cấp ${this.level}: xếp ${this.targetCrates} thùng hàng lên kho và dập lửa nha!`;
  }

  update(dt: number): void {
    this.sandbox.step(dt);

    for (const v of [this.dumpTruck, this.fireTruck, this.trainBody]) {
      if (Math.abs(v.angle) > 0.35) {
        Matter.Body.setAngularVelocity(v, -v.angle * 0.12);
      }
    }

    if (Math.random() < 0.08) {
      this.app.particles.emitSmoke(this.trainBody.position.x + 22, this.trainBody.position.y - 44);
    }

    // Fire truck spray & firefighting check
    if (this.fireSirenTimer > 0) {
      this.fireSirenTimer -= dt;
      const dir = this.fireTruck.position.x < 1015 ? 1 : -1;
      if (Math.random() < 0.7) {
        this.app.particles.emitWater(
          this.fireTruck.position.x + dir * 32,
          this.fireTruck.position.y - 22,
          dir * 185,
          -125
        );
      }
      if (this.fireActive && Math.abs(this.fireTruck.position.x - 1015) < 260) {
        this.fireHealth -= 45 * dt;
        if (this.fireHealth <= 0) {
          this.fireActive = false;
          this.firesExtinguished += 1;
          this.fireRespawnTimer = this.level === 3 ? 6 : 9;
          store.addStars('town', 1);
          this.app.particles.emitSmoke(1015, 585);
          this.app.particles.burstStars(1015, 560, 14);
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
        c.position.x > 795 &&
        c.position.x < 988 &&
        c.position.y > 455 &&
        c.position.y < 555 &&
        c.speed < 1.2
      ) {
        this.deliveredCrates.add(c.id);
        this.app.particles.burstStars(c.position.x, c.position.y, 10);
        store.addStars('town', 1);
        soundEngine.playSuccessFanfare();
        if (this.deliveredCrates.size >= this.targetCrates) {
          void narration.celebrate('Xếp xong rồi, giỏi quá trời!', 'praise', 'town_mission_done');
        } else {
          narration.speak('Thêm một thùng rồi nè!', { clipId: 'town_crate_ok', priority: 'chatter' });
        }
      }
    }

    // Rainbow fades in gently when rain cloud waters daytime sky
    if (this.draggingCloud && !this.isNight) {
      this.rainbowAlpha = Math.min(1, this.rainbowAlpha + dt * 0.45);
    } else if (this.isNight) {
      this.rainbowAlpha = Math.max(0, this.rainbowAlpha - dt * 0.8);
    } else {
      this.rainbowAlpha = Math.max(0, this.rainbowAlpha - dt * 0.04);
    }

    if (Math.abs(this.trainBody.velocity.x) > 0.6 && Math.random() < 0.22) {
      this.app.particles.emitSmoke(this.trainBody.position.x + 26, this.trainBody.position.y - 44);
    }
    // Interactive traffic light stops or slows the train smoothly!
    if (this.trafficLight === 'red' && Math.abs(this.trainBody.velocity.x) > 0.2) {
      Matter.Body.setVelocity(this.trainBody, {
        x: this.trainBody.velocity.x * 0.82,
        y: this.trainBody.velocity.y,
      });
    } else if (this.trafficLight === 'yellow' && Math.abs(this.trainBody.velocity.x) > 2.2) {
      Matter.Body.setVelocity(this.trainBody, {
        x: this.trainBody.velocity.x * 0.94,
        y: this.trainBody.velocity.y,
      });
    }

    if (this.rocketLaunching) {
      this.rocketVelY -= 540 * dt;
      this.rocketY += this.rocketVelY * dt;
      this.app.particles.emitFlame(this.rocketX, this.rocketY + 36);
      if (Math.random() < 0.5) {
        this.app.particles.emitSmoke(this.rocketX, this.rocketY + 46);
      }
      if (this.rocketY < -90) {
        this.rocketLaunching = false;
        this.rocketY = 518;
        this.rocketVelY = 0;
        this.rocketsLaunched += 1;
        store.addStars('town', 1);
        this.app.particles.burstStars(this.rocketX, 460, 14);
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
    if (this.isNight) {
      fillFullBackdrop(ctx, '#1A2744', '#263F62');
    } else {
      fillFullBackdrop(ctx, '#C8EEFF', '#FAF3E3');
    }

    // Stars & golden fireflies at night
    if (this.isNight) {
      ctx.fillStyle = '#FFE599';
      for (let i = 0; i < 24; i++) {
        const sx = (i * 197 + 60) % LOGICAL_W;
        const sy = (i * 89 + 40) % 300;
        const r = 1.6 + Math.sin(time * 3 + i) * 1.1;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.8, r), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft city skyline silhouettes
    const buildings = [
      { x: 280, w: 72, h: 170, c: this.isNight ? '#35496E' : '#F4D8CD' },
      { x: 365, w: 88, h: 220, c: this.isNight ? '#2D4164' : '#DCEEFB' },
      { x: 465, w: 68, h: 150, c: this.isNight ? '#384E73' : '#FCE6B8' },
      { x: 690, w: 84, h: 185, c: this.isNight ? '#2E4366' : '#E2F2D5' },
      { x: 785, w: 64, h: 145, c: this.isNight ? '#364B70' : '#EADBF8' },
    ];
    // Cozy rooftop details & windows
    for (const b of buildings) {
      ctx.save();
      ctx.fillStyle = b.c;
      roundRectPath(ctx, b.x, 560 - b.h, b.w, b.h + 70, 12);
      ctx.fill();
      ctx.fillStyle = this.isNight ? '#24344D' : 'rgba(59, 49, 43, 0.08)';
      roundRectPath(ctx, b.x + 12, 550 - b.h, b.w - 24, 12, 4);
      ctx.fill();
      ctx.fillStyle = this.isNight ? '#FFE082' : 'rgba(255,255,255,0.68)';
      for (let wy = 580 - b.h; wy < 515; wy += 28) {
        ctx.fillRect(b.x + 14, wy, 14, 16);
        ctx.fillRect(b.x + b.w - 28, wy, 14, 16);
      }
      ctx.restore();
    }

    // Gentle twinkling fireflies in night mode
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

    // Pastel Rainbow Arc after raining in daytime
    if (this.rainbowAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = this.rainbowAlpha * 0.65;
      const rColors = ['#FF6B6B', '#FFB703', '#FFD166', '#6BCB77', '#5AA9E6', '#9B7EDE'];
      rColors.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(640, 590, 390 - i * 11, Math.PI, 0);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Cozy park trees & white picket fence along the hillside
    for (const tx of [240, 575, 1055]) {
      ctx.save();
      ctx.fillStyle = '#B57D40';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, tx - 6, 560, 12, 68, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.isNight ? '#2D6A4F' : '#52B788';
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

    // Streetlamps with warm glowing cones at night
    for (const lx of [345, 760]) {
      ctx.save();
      if (this.isNight) {
        const cone = ctx.createRadialGradient(lx, 505, 8, lx, 560, 82);
        cone.addColorStop(0, 'rgba(255, 232, 130, 0.55)');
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

    // Interactive Traffic Light (tap to toggle Red / Yellow / Green!)
    ctx.save();
    ctx.fillStyle = '#524842';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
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
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(672, light.y - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Rolling hills full-bleed
    ctx.save();
    ctx.fillStyle = this.isNight ? '#2D4F3E' : '#B7E4C7';
    ctx.beginPath();
    ctx.moveTo(-900, 628);
    ctx.lineTo(0, 628);
    ctx.quadraticCurveTo(280, 480, 640, 560);
    ctx.quadraticCurveTo(960, 635, LOGICAL_W, 505);
    ctx.lineTo(LOGICAL_W + 900, 535);
    ctx.lineTo(LOGICAL_W + 900, 640);
    ctx.lineTo(-900, 640);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sun / Moon interactive toggle
    ctx.save();
    ctx.translate(155, 84);
    ctx.fillStyle = this.isNight ? '#FFF1A8' : '#FFD166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (this.isNight) {
      ctx.fillStyle = '#1A2744';
      ctx.beginPath();
      ctx.arc(10, -6, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Seamless Smiling Rain Cloud
    drawSmoothCloud(ctx, this.cloudX, this.cloudY, 1.05, {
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

    // Full-bleed Asphalt Road
    fillFullGround(ctx, 628, '#7A6F67', INK);
    ctx.fillStyle = '#FFD166';
    for (let x = -450; x < LOGICAL_W + 450; x += 90) {
      ctx.fillRect(x, 668, 46, 8);
    }

    // Mission Chip in top-center safe area
    const missionW = 470;
    drawRoundedCard(ctx, 290, 22, missionW, 48, 20, 'rgba(255,253,247,0.94)', INK, 3);
    drawCrispText(
      ctx,
      `Nhiệm vụ: Kho ${this.deliveredCrates.size}/${this.targetCrates}  •  Dập lửa ${this.firesExtinguished}  •  Tên lửa ${this.rocketsLaunched}`,
      290 + missionW / 2,
      47,
      { size: 15, weight: 800, font: FONT_DISPLAY, color: INK }
    );

    // Warehouse drop zone with pulsing drop arrow when holding a crate
    const highlightDrop = this.heldCrate !== null;
    drawRoundedCard(
      ctx,
      795,
      455,
      195,
      96,
      16,
      highlightDrop ? 'rgba(107, 203, 119, 0.42)' : 'rgba(255, 224, 178, 0.78)',
      highlightDrop ? '#2A9D8F' : '#FB8500',
      0
    );
    if (highlightDrop) {
      const ay = 420 + Math.sin(time * 8) * 6;
      ctx.save();
      ctx.fillStyle = '#2A9D8F';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(892, ay + 24);
      ctx.lineTo(874, ay);
      ctx.lineTo(910, ay);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Mini striped awning on top of warehouse
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#F26B5B' : '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, 795 + i * 32.5, 444, 32.5, 16, 4);
      ctx.fill();
      ctx.stroke();
    }
    // Red fire hydrant beside campfire
    ctx.save();
    ctx.fillStyle = '#E63946';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, 976, 594, 14, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(983, 594, 7, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawCrispText(ctx, `Kho hàng (${this.deliveredCrates.size}/${this.targetCrates})`, 892, 480, {
      size: 17,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    ctx.save();
    ctx.translate(890, 560);
    drawWoodBlock(ctx, 195, 22, '#D9A76A', undefined, 6);
    ctx.restore();

    // Mini Campfire (tap fire truck nearby to extinguish!)
    if (this.fireActive) {
      ctx.save();
      ctx.translate(1020, 616);
      ctx.fillStyle = '#8D5B32';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, -20, -2, 40, 12, 4);
      ctx.fill();
      ctx.stroke();

      const flicker = Math.sin(time * 16) * 5;
      const scale = Math.max(0.4, this.fireHealth / this.fireMaxHealth);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#FF595E';
      ctx.beginPath();
      ctx.moveTo(0, -48 + flicker);
      ctx.quadraticCurveTo(22, -16, 14, 0);
      ctx.lineTo(-14, 0);
      ctx.quadraticCurveTo(-22, -16, 0, -48 + flicker);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -12, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Magnetic Crane tower with truss crossbars & active magnet glow
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillStyle = '#FFB703';
    roundRectPath(ctx, 108, 170, 26, 460, 6);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(181,125,64,0.55)';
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
    ctx.strokeStyle = INK;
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
    ctx.fillStyle = '#524842';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, this.rocketX - 48, 566, 96, 62, 10);
    ctx.fill();
    ctx.stroke();
    drawRocket(ctx, this.rocketX, this.rocketY, 1.15, this.rocketLaunching, time);
    ctx.restore();

    drawRoundedCard(ctx, 1076, 142, 130, 56, 20, '#F26B5B', INK, 5);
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
    drawDumpTruck(ctx, 0, 0, 1.05, this.isNight);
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

    // Bottom quick toolbar
    drawRoundedCard(ctx, 290, 648, 175, 48, 18, '#FFD166', INK, 4);
    drawRoundedCard(ctx, 485, 648, 175, 48, 18, '#7BDFF2', INK, 4);
    drawRoundedCard(ctx, 680, 648, 175, 48, 18, '#FFADAD', INK, 4);
    drawCrispText(ctx, '+ Thùng gỗ', 377, 673, { size: 17, font: FONT_DISPLAY });
    drawCrispText(ctx, 'Chạy tàu hỏa', 572, 673, { size: 17, font: FONT_DISPLAY });
    drawCrispText(ctx, 'Xịt cứu hỏa', 767, 673, { size: 17, font: FONT_DISPLAY });
    void FONT_BODY;
  }

  onPointerDown(ev: PointerEventData): void {
    if (Math.hypot(ev.x - 155, ev.y - 84) <= 44) {
      this.isNight = !this.isNight;
      soundEngine.playMarimba(this.isNight ? 2 : 5, 0.22);
      narration.speak(
        this.isNight ? 'Trời tối rồi, bật đèn xe nha!' : 'Trời sáng rồi nè!',
        { clipId: this.isNight ? 'town_night' : 'town_day', priority: 'chatter' }
      );
      return;
    }

    // Interactive Traffic Light tap (Red = Stop, Yellow = Slow, Green = Go!)
    if (ev.x >= 646 && ev.x <= 704 && ev.y >= 450 && ev.y <= 550) {
      this.trafficLight =
        this.trafficLight === 'green'
          ? 'yellow'
          : this.trafficLight === 'yellow'
            ? 'red'
            : 'green';
      soundEngine.playMarimba(this.trafficLight === 'green' ? 5 : this.trafficLight === 'yellow' ? 3 : 1, 0.24);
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
      (ev.x >= 1076 && ev.x <= 1206 && ev.y >= 142 && ev.y <= 198) ||
      Math.hypot(ev.x - this.rocketX, ev.y - this.rocketY) <= 55
    ) {
      if (!this.rocketLaunching) {
        this.rocketLaunching = true;
        this.rocketVelY = -80;
        soundEngine.playRocketLaunch();
        narration.triggerHaptic(22);
        narration.speak('Ba, hai, một, phóng!', { clipId: 'town_rocket', priority: 'chatter' });
      }
      return;
    }

    if (ev.y >= 648 && ev.y <= 696) {
      if (ev.x >= 290 && ev.x <= 465) {
        const colors = ['#FFB703', '#4ECDC4', '#F26B5B', '#6BCB77', '#9B7EDE'];
        const box = Matter.Bodies.rectangle(210 + Math.random() * 110, 140, 44, 44, {
          restitution: 0.25,
          friction: 0.65,
        });
        this.sandbox.addBody(box, {
          kind: 'crate',
          material: 'wood',
          draggable: true,
          color: colors[this.crates.length % colors.length],
          label: String(this.crates.length + 1),
        });
        this.crates.push(box);
        soundEngine.playPop(1.1);
        return;
      }

      if (ev.x >= 485 && ev.x <= 660) {
        soundEngine.playTrainWhistle();
        this.trainAutoDir = this.trainBody.position.x > 850 ? -1 : 1;
        Matter.Body.setVelocity(this.trainBody, { x: 11 * this.trainAutoDir, y: -2 });
        narration.speak('Tu tu! Tàu chạy nha!', { clipId: 'town_train', priority: 'chatter' });
        return;
      }

      if (ev.x >= 680 && ev.x <= 855) {
        soundEngine.playFireSiren();
        this.fireSirenTimer = 2.2;
        if (this.fireActive && Math.abs(this.fireTruck.position.x - 1015) >= 260) {
          narration.speak('Có lửa nè, xịt nước lẹ!', {
            clipId: 'town_fire',
            priority: 'essential',
          });
        }
        return;
      }
    }

    if (Math.hypot(ev.x - this.craneHookX, ev.y - this.craneHookY) <= 44) {
      this.draggingCrane = true;
      soundEngine.playPop(0.9);
      return;
    }

    const hit = this.sandbox.startDrag(ev.id, ev.x, ev.y);
    if (hit === this.dumpTruck) {
      soundEngine.playCarHorn();
    } else if (hit === this.fireTruck) {
      soundEngine.playFireSiren();
      this.fireSirenTimer = 2.0;
    } else if (hit === this.trainBody) {
      soundEngine.playTrainWhistle();
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.draggingCloud) {
      this.cloudX = Math.max(180, Math.min(LOGICAL_W - 180, ev.x));
      this.cloudY = Math.max(88, Math.min(260, ev.y));
      return;
    }
    if (this.draggingCrane) {
      this.craneHookX = Math.max(150, Math.min(430, ev.x));
      this.craneHookY = Math.max(210, Math.min(540, ev.y));
      if (!this.heldCrate) {
        for (const c of this.crates) {
          if (Math.hypot(c.position.x - this.craneHookX, c.position.y - (this.craneHookY + 26)) < 46) {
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
        soundEngine.playPop(0.85);
        this.heldCrate = null;
      }
      return;
    }
    this.sandbox.endDrag(ev.id);
  }
}
