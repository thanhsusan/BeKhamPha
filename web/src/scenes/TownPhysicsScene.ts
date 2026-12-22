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
  FunnyHatId,
  INK,
  drawCrispText,
  drawDumpTruck,
  drawFireTruck,
  drawFunnyHat,
  drawHelicopter,
  drawIceCreamTruck,
  drawModeTab,
  drawRocket,
  drawRoundedCard,
  drawRubberDuck,
  drawSillyShades,
  drawSmoothCloud,
  drawTrain,
  drawWoodBlock,
  radialShade,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';

const HAT_CYCLE: FunnyHatId[] = ['crown', 'party', 'cowboy', 'propeller', 'chef'];

interface ParachuteDrop {
  x: number;
  y: number;
  vy: number;
  phase: number;
  color: string;
  isMystery: boolean;
}

export class TownPhysicsScene implements Scene {
  id = 'town' as const;
  title = 'Thành Phố Xe Cộ';
  private app!: GameApp;
  private sandbox!: PhysicsSandbox;
  private crates: Matter.Body[] = [];
  private ducks: Array<{ body: Matter.Body; squash: number }> = [];
  private iceCones: Array<{ body: Matter.Body; color: string }> = [];
  private dumpTruck!: Matter.Body;
  private fireTruck!: Matter.Body;
  private iceCreamTruck!: Matter.Body;
  private dumpHat: FunnyHatId = 'none';
  private fireHat: FunnyHatId = 'none';
  private iceHat: FunnyHatId = 'none';
  private trainHat: FunnyHatId = 'none';
  private washSpinTimer = 0;
  private iceServeTimer = 0;
  private lastWashDump = 0;
  private lastWashFire = 0;
  private lastWashIce = 0;
  private dumpMuddy = false;
  private fireMuddy = false;
  private iceMuddy = false;
  private mudPuddleAlpha = 0;
  private lastMudDump = 0;
  private lastMudFire = 0;
  private lastMudIce = 0;
  private dumpTossed = false;
  private timers: number[] = [];
  private dropCounter = 0;
  private trainX = 360;
  private trainVx = 0;
  private trainAutoDir = 1;
  private trainMidBonusArmed = false;
  private rocketX = 1156;
  private rocketY = 508;
  private rocketLaunching = false;
  private rocketVelY = 0;
  private shakeTimer = 0;
  private isNight = false;
  private fireSirenTimer = 0;
  private craneHookX = 220;
  private craneHookY = 395;
  private draggingCrane = false;
  private heldCrate: Matter.Body | null = null;
  private deliveredCrates = new Set<number>();
  private dumpTilt = 0;
  private dumpTiltTimer = 0;
  private rainDrops: Array<{ x: number; y: number; vy: number }> = [];
  private cloudX = 275;
  private cloudY = 126;
  private draggingCloud = false;

  // Rescue Helicopter Air-Drop!
  private chopperX = 340;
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

  private clearTimers(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
  }

  private schedule(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  private setupLevel(level: DifficultyLevel, speakIntro: boolean): void {
    this.clearTimers();
    this.sandbox?.dispose();
    this.level = level;
    this.isNight = level === 3;
    this.rocketLaunching = false;
    this.rocketY = 508;
    this.rocketVelY = 0;
    this.shakeTimer = 0;
    this.fireSirenTimer = 0;
    this.dumpTilt = 0;
    this.dumpTiltTimer = 0;
    this.trainX = 360;
    this.trainVx = 0;
    this.trainAutoDir = 1;
    this.trainMidBonusArmed = false;
    this.craneHookX = 220;
    this.craneHookY = 395;
    this.deliveredCrates.clear();
    this.rainDrops = [];
    this.drops = [];
    this.ducks = [];
    this.iceCones = [];
    this.dumpHat = 'none';
    this.fireHat = 'none';
    this.iceHat = 'none';
    this.trainHat = 'none';
    this.washSpinTimer = 0;
    this.iceServeTimer = 0;
    this.lastWashDump = 0;
    this.lastWashFire = 0;
    this.lastWashIce = 0;
    this.dumpMuddy = false;
    this.fireMuddy = false;
    this.iceMuddy = false;
    this.mudPuddleAlpha = 0;
    this.lastMudDump = 0;
    this.lastMudFire = 0;
    this.lastMudIce = 0;
    this.dumpTossed = false;
    this.dropCounter = 0;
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
      gravityY: 1.75,
      particles: this.app.particles,
      bounds: { left: 20, top: 20, right: LOGICAL_W - 20, bottom: 620 },
    });

    const ground = Matter.Bodies.rectangle(LOGICAL_W / 2, 655, LOGICAL_W + 400, 70, {
      isStatic: true,
      restitution: 0.02,
      friction: 0.92,
      frictionStatic: 1.0,
    });
    const warehousePlatform = Matter.Bodies.rectangle(828, 524, 176, 22, {
      isStatic: true,
      restitution: 0.02,
      friction: 0.92,
      frictionStatic: 1.0,
    });
    this.sandbox.addBody(ground, { kind: 'ground', material: 'wood', draggable: false });
    this.sandbox.addBody(warehousePlatform, { kind: 'platform', material: 'wood', draggable: false });

    this.dumpTruck = Matter.Bodies.rectangle(408, 588, 128, 60, {
      density: 0.006,
      friction: 0.45,
      frictionStatic: 0.85,
      restitution: 0.04,
      frictionAir: 0.04,
    });
    this.sandbox.addBody(this.dumpTruck, { kind: 'dumpTruck', material: 'wood', draggable: true });

    this.fireTruck = Matter.Bodies.rectangle(648, 588, 124, 58, {
      density: 0.006,
      friction: 0.45,
      frictionStatic: 0.85,
      restitution: 0.04,
      frictionAir: 0.04,
    });
    this.sandbox.addBody(this.fireTruck, { kind: 'fireTruck', material: 'wood', draggable: true });

    this.iceCreamTruck = Matter.Bodies.rectangle(828, 588, 118, 56, {
      density: 0.006,
      friction: 0.45,
      frictionStatic: 0.85,
      restitution: 0.04,
      frictionAir: 0.04,
    });
    this.sandbox.addBody(this.iceCreamTruck, { kind: 'iceCreamTruck', material: 'wood', draggable: true });

    this.crates = [];
    const crateColors = ['#FFB703', '#4ECDC4', '#F26B5B', '#6BCB77', '#9B7EDE'];
    const crateCoords = [
      [170, 598],
      [220, 598],
      [270, 598],
      [195, 553],
      [245, 553],
    ];
    const initialCrates = level === 1 ? 4 : 5;
    for (let i = 0; i < initialCrates; i++) {
      const [cx, cy] = crateCoords[i];
      const box = Matter.Bodies.rectangle(cx, cy, 44, 44, {
        restitution: 0.04,
        friction: 0.9,
        frictionStatic: 0.95,
        frictionAir: 0.035,
        density: 0.0035,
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
    this.clearTimers();
    this.sandbox.dispose();
  }

  getRepeatInstruction(): string {
    return `Cấp ${this.level}: gọi trực thăng thả hàng, xếp ${this.targetCrates} thùng lên kho và dập lửa trên mái nhà nha!`;
  }

  private triggerChopperDrop(): void {
    const colors = ['#FF6B6B', '#FFB703', '#4ECDC4', '#6BCB77', '#9B7EDE'];
    this.dropCounter += 1;
    const isMystery = this.dropCounter % 2 === 0;
    soundEngine.playChopper();
    narration.triggerHaptic(14);
    this.drops.push({
      x: Math.max(170, Math.min(890, this.chopperX)),
      y: 172,
      vy: 68,
      phase: Math.random() * Math.PI * 2,
      color: isMystery ? '#FFD166' : colors[this.crates.length % colors.length],
      isMystery,
    });
    this.chopperCarrying = false;
    this.schedule(() => {
      this.chopperCarrying = true;
    }, 1800);
  }

  private triggerIceCream(): void {
    this.iceServeTimer = 2.0;
    soundEngine.playIceCreamJingle();
    const tx = this.iceCreamTruck.position.x;
    const ty = this.iceCreamTruck.position.y;
    Matter.Sleeping.set(this.iceCreamTruck, false);
    Matter.Body.setVelocity(this.iceCreamTruck, { x: this.iceCreamTruck.velocity.x, y: -3.2 });
    this.app.particles.emitFloatingText(tx, ty - 62, 'KEM NGON ĐÂY!', '#FF758F');
    this.app.particles.burstStars(tx, ty - 42, 8);

    if (this.iceCones.length >= 4) {
      const oldest = this.iceCones.shift();
      if (oldest) this.sandbox.removeBody(oldest.body);
    }
    const colors = ['#FF9EBB', '#7BDFF2', '#FFF3B0', '#A0E7E5'];
    const cone = Matter.Bodies.circle(tx - 16, ty - 48, 16, {
      restitution: 0.42,
      friction: 0.5,
      frictionAir: 0.025,
      density: 0.002,
    });
    Matter.Body.setVelocity(cone, { x: -2.6 + (Math.random() - 0.5) * 2.2, y: -7.2 });
    this.sandbox.addBody(cone, { kind: 'iceCone', material: 'ball', draggable: true });
    this.iceCones.push({ body: cone, color: colors[this.iceCones.length % colors.length] });
  }

  private spawnDuckAt(x: number, y: number): void {
    if (this.ducks.length >= 3) {
      const oldest = this.ducks.shift();
      if (oldest) this.sandbox.removeBody(oldest.body);
    }
    const duck = Matter.Bodies.circle(x, y, 22, {
      restitution: 0.55,
      friction: 0.4,
      frictionAir: 0.025,
      density: 0.002,
    });
    this.sandbox.addBody(duck, { kind: 'duck', material: 'ball', draggable: true });
    this.ducks.push({ body: duck, squash: 0.8 });
    soundEngine.playSqueakDuck();
    this.app.particles.burstConfetti(x, y - 12, 12);
    this.app.particles.emitFloatingText(x, y - 42, 'CHÍT CHÍT!', '#FFD166');
  }

  private nextHat(cur: FunnyHatId): FunnyHatId {
    const idx = HAT_CYCLE.indexOf(cur);
    return HAT_CYCLE[(idx + 1) % HAT_CYCLE.length];
  }

  private triggerCarWash(target: 'dump' | 'fire' | 'ice' | 'all'): void {
    this.washSpinTimer = 2.4;
    soundEngine.playWashFoam();
    soundEngine.playGiggle();
    for (let i = 0; i < 10; i++) {
      this.app.particles.spawn({
        x: 492 + Math.random() * 88,
        y: 505 + Math.random() * 68,
        vx: (Math.random() - 0.5) * 90,
        vy: -55 - Math.random() * 75,
        size: 10 + Math.random() * 8,
        color: '#FFFFFF',
        maxLife: 0.9,
        gravity: -25,
        kind: 'bubble',
      });
    }
    let cleanedMud = false;
    if (target === 'dump' || target === 'all') {
      this.dumpHat = this.nextHat(this.dumpHat);
      if (this.dumpMuddy) {
        this.dumpMuddy = false;
        cleanedMud = true;
      }
    }
    if (target === 'fire' || target === 'all') {
      this.fireHat = this.nextHat(this.fireHat);
      if (this.fireMuddy) {
        this.fireMuddy = false;
        cleanedMud = true;
      }
    }
    if (target === 'ice' || target === 'all') {
      this.iceHat = this.nextHat(this.iceHat);
      if (this.iceMuddy) {
        this.iceMuddy = false;
        cleanedMud = true;
      }
    }
    if (cleanedMud) {
      store.addStars('town', 1);
      this.app.particles.burstStars(536, 492, 12);
      this.app.particles.emitFloatingText(536, 462, 'SẠCH BÓNG! ★', '#2A9D8F');
    } else {
      this.app.particles.emitFloatingText(536, 466, 'SẠCH BÓNG!', '#4ECDC4');
    }
  }

  private spawnCrateAt(x: number, y: number, color?: string): void {
    const colors = ['#FFB703', '#4ECDC4', '#F26B5B', '#6BCB77', '#9B7EDE'];
    const box = Matter.Bodies.rectangle(x, y, 44, 44, {
      restitution: 0.04,
      friction: 0.9,
      frictionStatic: 0.95,
      frictionAir: 0.035,
      density: 0.0035,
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
    if (this.washSpinTimer > 0) this.washSpinTimer = Math.max(0, this.washSpinTimer - dt);
    if (this.iceServeTimer > 0) this.iceServeTimer = Math.max(0, this.iceServeTimer - dt);
    for (const dk of this.ducks) {
      if (dk.squash > 0) dk.squash = Math.max(0, dk.squash - dt * 2.6);
    }

    // Mud puddle grows when raining and fades slowly over ~12s
    if (this.draggingCloud) {
      this.mudPuddleAlpha = Math.min(1, this.mudPuddleAlpha + dt * 0.55);
    } else if (this.mudPuddleAlpha > 0) {
      this.mudPuddleAlpha = Math.max(0, this.mudPuddleAlpha - dt / 12);
    }

    // Trigger Bubble Car Wash or Mud Splash when trucks roll across!
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.mudPuddleAlpha > 0.25) {
      if (this.dumpTruck.position.x > 370 && this.dumpTruck.position.x < 470 && this.dumpTruck.position.y > 530 && !this.dumpMuddy && nowMs - this.lastMudDump > 3000) {
        this.dumpMuddy = true;
        this.lastMudDump = nowMs;
        soundEngine.playSplash();
        this.app.particles.emitFloatingText(this.dumpTruck.position.x, this.dumpTruck.position.y - 46, 'BẨN QUÁ!', '#8D5B32');
      }
      if (this.fireTruck.position.x > 370 && this.fireTruck.position.x < 470 && this.fireTruck.position.y > 530 && !this.fireMuddy && nowMs - this.lastMudFire > 3000) {
        this.fireMuddy = true;
        this.lastMudFire = nowMs;
        soundEngine.playSplash();
        this.app.particles.emitFloatingText(this.fireTruck.position.x, this.fireTruck.position.y - 46, 'BẨN QUÁ!', '#8D5B32');
      }
      if (this.iceCreamTruck.position.x > 370 && this.iceCreamTruck.position.x < 470 && this.iceCreamTruck.position.y > 530 && !this.iceMuddy && nowMs - this.lastMudIce > 3000) {
        this.iceMuddy = true;
        this.lastMudIce = nowMs;
        soundEngine.playSplash();
        this.app.particles.emitFloatingText(this.iceCreamTruck.position.x, this.iceCreamTruck.position.y - 46, 'BẨN QUÁ!', '#8D5B32');
      }
    }
    if (this.dumpTruck.position.x > 488 && this.dumpTruck.position.x < 584 && this.dumpTruck.position.y > 530 && nowMs - this.lastWashDump > 2600) {
      this.lastWashDump = nowMs;
      this.triggerCarWash('dump');
    }
    if (this.fireTruck.position.x > 488 && this.fireTruck.position.x < 584 && this.fireTruck.position.y > 530 && nowMs - this.lastWashFire > 2600) {
      this.lastWashFire = nowMs;
      this.triggerCarWash('fire');
    }
    if (this.iceCreamTruck.position.x > 488 && this.iceCreamTruck.position.x < 584 && this.iceCreamTruck.position.y > 530 && nowMs - this.lastWashIce > 2600) {
      this.lastWashIce = nowMs;
      this.triggerCarWash('ice');
    }

    // Feed ice cream cones to Cool Cat on roof (after fire out) OR Dump/Fire trucks!
    for (let i = this.iceCones.length - 1; i >= 0; i--) {
      const cone = this.iceCones[i];
      const cx = cone.body.position.x;
      const cy = cone.body.position.y;
      const hitCat = !this.fireActive && Math.hypot(cx - 992, cy - 468) < 78;
      const hitDump = Math.hypot(cx - this.dumpTruck.position.x, cy - this.dumpTruck.position.y) < 52 && cone.body.speed > 0.6;
      const hitFire = Math.hypot(cx - this.fireTruck.position.x, cy - this.fireTruck.position.y) < 52 && cone.body.speed > 0.6;
      if (hitCat || hitDump || hitFire) {
        this.sandbox.removeBody(cone.body);
        this.iceCones.splice(i, 1);
        soundEngine.playCrunch();
        soundEngine.playGiggle();
        this.app.particles.burstHearts(cx, cy - 20, 8);
        this.app.particles.emitFloatingText(cx, cy - 42, 'MÁT LẠNH!', '#7BDFF2');
        store.addStars('town', 1);
      }
    }

    // Helicopter patrolling upper sky cleanly below top bar
    this.chopperX += this.chopperDir * 72 * dt;
    if (this.chopperX > 920) this.chopperDir = -1;
    if (this.chopperX < 240) this.chopperDir = 1;

    // Parachute supply crates / Mystery Duck Gifts gently swaying down
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.phase += dt * 3.2;
      d.y += d.vy * dt;
      d.x += Math.sin(d.phase) * 26 * dt;
      if (d.y >= 492) {
        if (d.isMystery) {
          this.spawnDuckAt(d.x, d.y);
        } else {
          this.spawnCrateAt(d.x, d.y, d.color);
          soundEngine.playSnap();
          this.app.particles.burstStars(d.x, d.y, 8);
        }
        this.drops.splice(i, 1);
      }
    }

    // Elevated Viaduct Train movement (smooth, zero collision jam with trucks/crates!)
    if (this.trafficLight === 'red') {
      this.trainVx *= Math.pow(0.05, dt);
    } else if (this.trafficLight === 'yellow' && Math.abs(this.trainVx) > 120) {
      this.trainVx = Math.sign(this.trainVx) * Math.max(115, Math.abs(this.trainVx) * 0.92);
    }
    this.trainX += this.trainVx * dt;
    this.trainVx *= Math.pow(0.68, dt);
    if (this.trainX < 120) {
      this.trainX = 120;
      this.trainVx = Math.abs(this.trainVx) * 0.35;
    } else if (this.trainX > 1140) {
      this.trainX = 1140;
      this.trainVx = -Math.abs(this.trainVx) * 0.35;
    }
    if (this.trainMidBonusArmed && Math.abs(this.trainX - 640) < 38) {
      this.trainMidBonusArmed = false;
      this.app.particles.burstStars(this.trainX, 198, 6);
    }
    if (Math.random() < (Math.abs(this.trainVx) > 40 ? 0.24 : 0.07)) {
      if (this.trainHat !== 'none' && Math.random() < 0.45) {
        this.app.particles.burstHearts(this.trainX + 18, 174, 1);
      } else {
        this.app.particles.emitSmoke(this.trainX + 18, 174);
      }
    }

    // Dump truck hydraulic bed animation + playful crate toss
    if (this.dumpTiltTimer > 0) {
      this.dumpTiltTimer -= dt;
      this.dumpTilt = Math.min(1, this.dumpTilt + dt * 3.2);
      if (this.dumpTilt > 0.5 && !this.dumpTossed) {
        this.dumpTossed = true;
        for (const c of this.crates) {
          if (Math.hypot(c.position.x - this.dumpTruck.position.x, c.position.y - this.dumpTruck.position.y) < 110) {
            Matter.Sleeping.set(c, false);
            Matter.Body.setVelocity(c, { x: -2.4, y: -7.5 });
            soundEngine.playBoing();
          }
        }
      }
    } else {
      this.dumpTilt = Math.max(0, this.dumpTilt - dt * 2.4);
      if (this.dumpTilt < 0.08) this.dumpTossed = false;
    }

    // Keep road vehicles solidly upright on their tires
    for (const v of [this.dumpTruck, this.fireTruck, this.iceCreamTruck]) {
      if (Math.abs(v.angle) > 0.16) {
        Matter.Body.setAngularVelocity(v, -v.angle * 0.28);
      }
    }

    // Fire truck pressurized spray & toy house rescue
    const houseX = 992;
    if (this.fireSirenTimer > 0) {
      this.fireSirenTimer -= dt;
      const distX = houseX - this.fireTruck.position.x;
      if (this.fireActive && Math.abs(distX) > 220) {
        Matter.Sleeping.set(this.fireTruck, false);
        Matter.Body.setVelocity(this.fireTruck, {
          x: Math.sign(distX) * 3.2,
          y: this.fireTruck.velocity.y,
        });
      }
      const dir = this.fireTruck.position.x < houseX ? 1 : -1;
      if (Math.random() < 0.72) {
        this.app.particles.emitWater(
          this.fireTruck.position.x + dir * 24,
          this.fireTruck.position.y - 30,
          dir * 210,
          -190
        );
      }
      if (this.fireActive && Math.abs(this.fireTruck.position.x - houseX) < 350) {
        this.fireHealth -= 48 * dt;
        if (this.fireHealth <= 0) {
          this.fireActive = false;
          this.firesExtinguished += 1;
          this.fireRespawnTimer = this.level === 3 ? 6 : 9;
          this.rainbowAlpha = Math.max(this.rainbowAlpha, 0.85);
          store.addStars('town', 1);
          this.app.particles.emitSmoke(houseX, 462);
          this.app.particles.burstStars(houseX, 464, 16);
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
      Matter.Sleeping.set(this.heldCrate, false);
      Matter.Body.setPosition(this.heldCrate, {
        x: this.craneHookX,
        y: this.craneHookY + 34,
      });
      Matter.Body.setVelocity(this.heldCrate, { x: 0, y: 0 });
    }

    for (const c of this.crates) {
      if (
        !this.deliveredCrates.has(c.id) &&
        c.position.x > 740 &&
        c.position.x < 916 &&
        c.position.y > 425 &&
        c.position.y < 520 &&
        c.speed < 1.2
      ) {
        this.deliveredCrates.add(c.id);
        this.app.particles.burstStars(c.position.x, c.position.y, 10);
        store.addStars('town', 1);
        if (this.deliveredCrates.size >= this.targetCrates) {
          void narration.celebrate('Xếp xong rồi, giỏi quá trời!', 'praise', 'town_mission_done');
        } else {
          soundEngine.playSuccessFanfare();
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

    // Traffic light affects Dump Truck & Ice Cream Truck
    if (this.trafficLight === 'red') {
      for (const v of [this.dumpTruck, this.iceCreamTruck]) {
        if (Math.abs(v.velocity.x) > 0.2) {
          Matter.Body.setVelocity(v, { x: v.velocity.x * 0.8, y: v.velocity.y });
        }
      }
    } else if (this.trafficLight === 'yellow') {
      for (const v of [this.dumpTruck, this.iceCreamTruck]) {
        if (Math.abs(v.velocity.x) > 2.2) {
          Matter.Body.setVelocity(v, { x: v.velocity.x * 0.93, y: v.velocity.y });
        }
      }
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
        this.rocketY = 508;
        this.rocketVelY = 0;
        this.rocketsLaunched += 1;
        store.addStars('town', 1);
        this.app.particles.burstStars(this.rocketX, 452, 16);
        void narration.celebrate('Tên lửa bay vút lên trời rồi!');
      }
    }

    if (this.draggingCloud && this.rainDrops.length < 36) {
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
      if (r.y > 618) {
        this.app.particles.emitWater(r.x, 616, (Math.random() - 0.5) * 60, -60);
        if (Math.random() < 0.35) {
          soundEngine.playRainDrop();
        }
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

    // Interactive Traffic Light on left crosswalk separating crates & road (x = 326)
    ctx.save();
    ctx.fillStyle = '#524842';
    ctx.fillRect(322, 520, 8, 100);
    drawRoundedCard(ctx, 305, 456, 42, 84, 12, '#3B312B', INK, 3);
    const tlColors: Array<{ key: 'red' | 'yellow' | 'green'; y: number; on: string; off: string }> = [
      { key: 'red', y: 474, on: '#FF595E', off: '#5C3A3A' },
      { key: 'yellow', y: 498, on: '#FFD166', off: '#5E5338' },
      { key: 'green', y: 522, on: '#6BCB77', off: '#35523A' },
    ];
    for (const light of tlColors) {
      const lit = this.trafficLight === light.key;
      ctx.fillStyle = lit ? light.on : light.off;
      ctx.beginPath();
      ctx.arc(326, light.y, 9, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,255,255,0.52)';
        ctx.beginPath();
        ctx.arc(323, light.y - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Bubble Car Wash Arch (x = 486..586, y = 492..620) — vehicles drive right through!
    ctx.save();
    // Side pillars
    ctx.fillStyle = '#7BDFF2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, 486, 514, 14, 106, 5);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 572, 514, 14, 106, 5);
    ctx.fill();
    ctx.stroke();
    // Spinning fluffy pink/mint foam brushes
    const spin = this.washSpinTimer > 0 ? Math.sin(time * 28) * 5 : Math.sin(time * 3) * 1.5;
    for (const [bx, col] of [
      [505, '#FF9EBB'],
      [567, '#A0E7E5'],
    ] as const) {
      ctx.fillStyle = col;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(bx + (i % 2 === 0 ? spin : -spin), 532 + i * 22, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    // Striped Car Wash canopy roof
    drawRoundedCard(ctx, 478, 492, 116, 30, 12, '#7BDFF2', INK, 3);
    drawCrispText(ctx, 'RỬA XE', 536, 508, { size: 13.5, font: FONT_DISPLAY, color: INK });
    ctx.restore();

    // Sun / Moon interactive toggle
    ctx.save();
    ctx.translate(140, 84);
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

    // Elevated Stone Railway Viaduct Bridge (y = 246..288) — dedicated tier for Train!
    ctx.save();
    const viaductCol = this.isNight ? '#4A5568' : '#D6C7B2';
    ctx.fillStyle = verticalGrad(ctx, 246, 288, viaductCol, 14, -22);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillRect(-10, 246, LOGICAL_W + 20, 42);
    ctx.strokeRect(-10, 246, LOGICAL_W + 20, 42);
    // Stone arches along viaduct
    ctx.fillStyle = this.isNight ? '#24344D' : 'rgba(130, 110, 90, 0.25)';
    for (let ax = 68; ax < LOGICAL_W; ax += 116) {
      ctx.beginPath();
      ctx.arc(ax, 288, 28, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Support pillars behind road skyline
    ctx.fillStyle = this.isNight ? '#39465E' : 'rgba(196, 178, 152, 0.55)';
    for (const px of [12, 236, 468, 700, 932, 1230]) {
      ctx.fillRect(px, 288, 18, 332);
    }
    // Wooden railway sleepers & steel top rail
    ctx.fillStyle = '#8D5B32';
    for (let sx = 0; sx < LOGICAL_W; sx += 28) {
      ctx.fillRect(sx, 240, 12, 6);
    }
    ctx.fillStyle = '#524842';
    ctx.fillRect(-10, 238, LOGICAL_W + 20, 4);
    // Small station signs on both ends
    for (const [stX, label] of [
      [56, 'GA A'],
      [1224, 'GA B'],
    ] as const) {
      drawRoundedCard(ctx, stX - 30, 212, 60, 26, 8, '#FFE599', INK, 2);
      drawCrispText(ctx, label, stX, 226, { size: 12, font: FONT_DISPLAY, color: INK });
    }
    // Dedicated Elevated Train smoothly gliding on the viaduct (with silly hat!)
    drawTrain(ctx, this.trainX, 212, 0.86, time);
    if (this.trainHat !== 'none') {
      drawFunnyHat(ctx, this.trainHat, this.trainX + 18, 176, 0.72, time);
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

    // Rescue Helicopter patrolling upper sky
    ctx.save();
    ctx.translate(this.chopperX, 136 + Math.sin(time * 2.4) * 6);
    if (this.chopperDir < 0) ctx.scale(-1, 1);
    drawHelicopter(ctx, 0, 0, 0.9, time, this.chopperCarrying);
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
      drawWoodBlock(ctx, 34, 34, d.color, d.isMystery ? '?' : '★', 7);
      ctx.restore();
    }

    // Full-bleed Asphalt Road + raised sidewalk curb stones (top y = 620)
    fillFullGround(ctx, 620, '#6F655E', INK);
    ctx.fillStyle = '#E8DFD1';
    for (let cx = 0; cx < LOGICAL_W; cx += 62) {
      ctx.fillStyle = (cx / 62) % 2 === 0 ? '#E8DFD1' : '#CFC3B4';
      ctx.fillRect(cx, 620, 62, 10);
    }
    ctx.fillStyle = '#FFD166';
    for (let x = 0; x < LOGICAL_W; x += 90) {
      ctx.fillRect(x, 668, 46, 8);
    }

    // Mud Puddle around x = 420 formed by rain cloud!
    if (this.mudPuddleAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = this.mudPuddleAlpha * 0.85;
      ctx.fillStyle = '#7F5539';
      ctx.strokeStyle = '#4A2C1B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(420, 626, 52, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,248,220,0.32)';
      ctx.beginPath();
      ctx.ellipse(408, 623, 18, 3, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Mission Chip in safe top area
    drawRoundedCard(ctx, 220, 18, 540, 48, 20, 'rgba(255,253,247,0.95)', INK, 3);
    drawCrispText(
      ctx,
      `★ Kho ${this.deliveredCrates.size}/${this.targetCrates}  •  Dập lửa ${this.firesExtinguished}  •  Tên lửa ${this.rocketsLaunched}`,
      490,
      43,
      { size: 15.5, weight: 800, font: FONT_DISPLAY, color: INK }
    );

    // Warehouse drop zone (elevated cleanly above road lane, zero blocking!)
    const highlightDrop = this.heldCrate !== null;
    drawRoundedCard(
      ctx,
      740,
      425,
      176,
      95,
      16,
      highlightDrop ? 'rgba(107, 203, 119, 0.44)' : 'rgba(255, 224, 178, 0.86)',
      highlightDrop ? '#2A9D8F' : '#FB8500',
      0
    );
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#F26B5B' : '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, 740 + i * 29.3, 414, 29.3, 16, 4);
      ctx.fill();
      ctx.stroke();
    }
    drawCrispText(ctx, `Kho hàng (${this.deliveredCrates.size}/${this.targetCrates})`, 828, 452, {
      size: 16,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    ctx.save();
    ctx.translate(828, 524);
    drawWoodBlock(ctx, 176, 22, '#D9A76A', undefined, 6);
    ctx.restore();
    // Recessed steel warehouse support columns behind driving lane
    ctx.fillStyle = '#64748B';
    ctx.fillRect(752, 535, 8, 85);
    ctx.fillRect(896, 535, 8, 85);

    // 2-Story Toy House Rescue Target (x = 992)
    ctx.save();
    const hx = 992;
    ctx.fillStyle = verticalGrad(ctx, 504, 620, '#FFF3D6', 12, -20);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    roundRectPath(ctx, hx - 40, 504, 80, 116, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = verticalGrad(ctx, 468, 506, '#E07A5F', 20, -24);
    ctx.beginPath();
    ctx.moveTo(hx - 48, 506);
    ctx.lineTo(hx, 468);
    ctx.lineTo(hx + 48, 506);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lit windows & door
    ctx.fillStyle = this.isNight ? '#FFE082' : '#B8E8FC';
    for (const wx of [hx - 24, hx + 8]) {
      roundRectPath(ctx, wx, 524, 16, 18, 4);
      ctx.fill();
      ctx.stroke();
    }
    // Happy waving person silhouette + Cool Cat wearing shades on roof after rescue!
    if (!this.fireActive) {
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.arc(hx - 16, 533, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.arc(hx + 16, 533, 5, 0, Math.PI * 2);
      ctx.fill();
      // Cool Cat peeking above roof with sunglasses + victory flag
      ctx.save();
      ctx.translate(hx, 464 + Math.sin(time * 5) * 3);
      ctx.fillStyle = '#FFB703';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-12, -8);
      ctx.lineTo(-14, -22);
      ctx.lineTo(-3, -12);
      ctx.moveTo(12, -8);
      ctx.lineTo(14, -22);
      ctx.lineTo(3, -12);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSillyShades(ctx, 0, -4, 0.56);
      // Tiny green victory flag
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(22, -26);
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.moveTo(22, -26);
      ctx.lineTo(38, -21);
      ctx.lineTo(20, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#D9A76A';
    roundRectPath(ctx, hx - 12, 572, 24, 48, 6);
    ctx.fill();
    ctx.stroke();

    if (this.fireActive) {
      const ratio = Math.max(0.25, this.fireHealth / this.fireMaxHealth);
      for (const ox of [-16, 0, 16]) {
        ctx.save();
        ctx.translate(hx + ox, 478);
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
        ctx.arc(hx, 428, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#5AA9E6';
        ctx.beginPath();
        ctx.arc(hx, 428, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pctDone);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Magnetic Crane tower cleanly BELOW viaduct (y = 330..620!)
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillStyle = verticalGrad(ctx, 330, 620, '#FFB703', 24, -20);
    roundRectPath(ctx, 96, 330, 24, 290, 6);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(139, 90, 20, 0.55)';
    ctx.lineWidth = 2;
    for (let ty = 354; ty < 600; ty += 36) {
      ctx.beginPath();
      ctx.moveTo(99, ty);
      ctx.lineTo(117, ty + 24);
      ctx.moveTo(117, ty);
      ctx.lineTo(99, ty + 24);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, 90, 324, 800, 18, 8);
    ctx.fill();
    ctx.stroke();
    // Crane operator cabin & counterweight block
    ctx.fillStyle = '#F26B5B';
    roundRectPath(ctx, 46, 318, 44, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B8E8FC';
    roundRectPath(ctx, 120, 342, 26, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.craneHookX, 342);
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

    // Rocket Launchpad with steel gantry lattice & blinking countdown beacon
    ctx.save();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.strokeRect(this.rocketX - 62, 462, 16, 98);
    ctx.beginPath();
    ctx.moveTo(this.rocketX - 62, 478);
    ctx.lineTo(this.rocketX - 46, 496);
    ctx.moveTo(this.rocketX - 62, 512);
    ctx.lineTo(this.rocketX - 46, 530);
    ctx.stroke();
    ctx.fillStyle = this.rocketLaunching ? '#FF595E' : Math.sin(time * 4) > 0 ? '#6BCB77' : '#35523A';
    ctx.beginPath();
    ctx.arc(this.rocketX - 54, 456, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = verticalGrad(ctx, 558, 620, '#524842', 12, -18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, this.rocketX - 48, 558, 96, 62, 10);
    ctx.fill();
    ctx.stroke();
    drawRocket(ctx, this.rocketX, this.rocketY, 1.12, this.rocketLaunching, time);
    ctx.restore();

    drawModeTab(ctx, 1084, 146, 146, 54, {
      icon: 'rocket_icon',
      label: 'PHÓNG!',
      active: true,
      activeBg: '#F26B5B',
      textColor: '#FFF9EE',
      fontSize: 16,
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
    if (this.dumpMuddy) {
      ctx.fillStyle = 'rgba(115, 72, 42, 0.82)';
      ctx.beginPath();
      ctx.arc(-18, 6, 6.5, 0, Math.PI * 2);
      ctx.arc(20, 4, 5.2, 0, Math.PI * 2);
      ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.dumpHat !== 'none') drawFunnyHat(ctx, this.dumpHat, 20, -34, 0.72, time);
    ctx.restore();

    ctx.save();
    ctx.translate(this.fireTruck.position.x, this.fireTruck.position.y);
    ctx.rotate(this.fireTruck.angle);
    drawFireTruck(ctx, 0, 0, 1.02, this.fireSirenTimer > 0, time);
    if (this.fireMuddy) {
      ctx.fillStyle = 'rgba(115, 72, 42, 0.82)';
      ctx.beginPath();
      ctx.arc(-20, 4, 6, 0, Math.PI * 2);
      ctx.arc(16, 6, 5.2, 0, Math.PI * 2);
      ctx.arc(-2, -4, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.fireHat !== 'none') drawFunnyHat(ctx, this.fireHat, 16, -34, 0.72, time);
    ctx.restore();

    ctx.save();
    ctx.translate(this.iceCreamTruck.position.x, this.iceCreamTruck.position.y);
    ctx.rotate(this.iceCreamTruck.angle);
    drawIceCreamTruck(ctx, 0, 0, 1.0, time, this.iceServeTimer > 0);
    if (this.iceMuddy) {
      ctx.fillStyle = 'rgba(115, 72, 42, 0.82)';
      ctx.beginPath();
      ctx.arc(-18, 5, 5.8, 0, Math.PI * 2);
      ctx.arc(18, 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.iceHat !== 'none') drawFunnyHat(ctx, this.iceHat, 22, -32, 0.7, time);
    ctx.restore();

    // Physics Ice Cream Cones!
    for (const ic of this.iceCones) {
      ctx.save();
      ctx.translate(ic.body.position.x, ic.body.position.y);
      ctx.rotate(ic.body.angle);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#E0A458';
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(9, -2);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ic.color;
      ctx.beginPath();
      ctx.arc(0, -6, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F25444';
      ctx.beginPath();
      ctx.arc(0, -17, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Bouncy Rubber Ducks spawned from Mystery Gifts!
    for (const dk of this.ducks) {
      ctx.save();
      ctx.translate(dk.body.position.x, dk.body.position.y);
      ctx.rotate(dk.body.angle * 0.45);
      drawRubberDuck(ctx, 0, 0, 0.92, dk.squash);
      ctx.restore();
    }

    // 5-Button Bottom Quick Toolbar with crisp vector illustrations (x = 118..1164, clear of Bibo!)
    const btns = [
      { icon: 'crate' as const, label: 'Thùng gỗ', bg: '#FFD166' },
      { icon: 'chopper' as const, label: 'Trực thăng', bg: '#8ECAE6' },
      { icon: 'train_icon' as const, label: 'Chạy tàu', bg: '#7BDFF2' },
      { icon: 'ice_cream' as const, label: 'Xe kem!', bg: '#FFCCE1' },
      { icon: 'fire_hose' as const, label: 'Cứu hỏa', bg: '#FFADAD' },
    ];
    btns.forEach((b, i) => {
      const bx = 118 + i * 212;
      drawModeTab(ctx, bx, 642, 198, 56, {
        icon: b.icon,
        label: b.label,
        active: true,
        activeBg: b.bg,
        iconBg: '#FFFDF9',
        fontSize: 15.5,
      });
    });

    ctx.restore();
    void FONT_BODY;
  }

  onPointerDown(ev: PointerEventData): void {
    if (Math.hypot(ev.x - 140, ev.y - 84) <= 44) {
      this.isNight = !this.isNight;
      soundEngine.playMarimba(this.isNight ? 2 : 5, 0.22);
      narration.speak(
        this.isNight ? 'Trời tối rồi, bật đèn xe nha!' : 'Trời sáng rồi nè!',
        { clipId: this.isNight ? 'town_night' : 'town_day', priority: 'chatter' }
      );
      return;
    }

    // Tap helicopter -> drop supply crate!
    if (Math.hypot(ev.x - this.chopperX, ev.y - 136) <= 62) {
      this.triggerChopperDrop();
      return;
    }

    // Tap elevated train -> toot whistle, wear silly hat, and glide!
    if (Math.hypot(ev.x - this.trainX, ev.y - 212) <= 68) {
      soundEngine.playTrainWhistle();
      this.trainHat = this.nextHat(this.trainHat);
      if (this.trafficLight === 'red') this.trafficLight = 'green';
      this.trainVx = 340 * this.trainAutoDir;
      this.trainAutoDir *= -1;
      this.trainMidBonusArmed = true;
      narration.speak('Tu tu! Tàu chạy nha!', { clipId: 'town_train', priority: 'chatter' });
      return;
    }

    // Tap falling parachute crate / mystery gift to pop it fast
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (Math.hypot(ev.x - d.x, ev.y - d.y) <= 42) {
        if (d.isMystery) {
          this.spawnDuckAt(d.x, d.y);
        } else {
          this.spawnCrateAt(d.x, d.y, d.color);
          soundEngine.playPop(1.3);
          this.app.particles.burstStars(d.x, d.y, 10);
        }
        this.drops.splice(i, 1);
        return;
      }
    }

    // Tap Bubble Car Wash arch -> spin brushes & give trucks silly hats!
    if (ev.x >= 476 && ev.x <= 596 && ev.y >= 490 && ev.y <= 620) {
      this.triggerCarWash('all');
      return;
    }

    // Interactive Traffic Light tap (x = 305..347, y = 456..540)
    if (ev.x >= 298 && ev.x <= 356 && ev.y >= 448 && ev.y <= 548) {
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
      this.app.particles.burstStars(326, 498, 6);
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
      (ev.x >= 1084 && ev.x <= 1230 && ev.y >= 144 && ev.y <= 202) ||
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

    // Bottom 5-button icon toolbar (x = 118..1164)
    if (ev.y >= 640 && ev.y <= 700) {
      if (ev.x >= 118 && ev.x <= 316) {
        this.spawnCrateAt(185 + Math.random() * 70, 360);
        soundEngine.playPop(1.1);
        return;
      }
      if (ev.x >= 330 && ev.x <= 528) {
        this.triggerChopperDrop();
        return;
      }
      if (ev.x >= 542 && ev.x <= 740) {
        soundEngine.playTrainWhistle();
        if (this.trafficLight === 'red') {
          this.trafficLight = 'green';
        }
        this.trainVx = 360 * this.trainAutoDir;
        this.trainAutoDir *= -1;
        this.trainMidBonusArmed = true;
        narration.speak('Tu tu! Tàu chạy nha!', { clipId: 'town_train', priority: 'chatter' });
        return;
      }
      if (ev.x >= 754 && ev.x <= 952) {
        this.triggerIceCream();
        return;
      }
      if (ev.x >= 966 && ev.x <= 1164) {
        soundEngine.playFireSiren();
        this.fireSirenTimer = 4.2;
        narration.speak('Có lửa nè, xịt nước lẹ!', { clipId: 'town_fire', priority: 'chatter' });
        return;
      }
    }

    // Magnetic crane hook grab
    if (Math.hypot(ev.x - this.craneHookX, ev.y - this.craneHookY) <= 46) {
      this.draggingCrane = true;
      soundEngine.playSnap();
      return;
    }

    const hitBody = this.sandbox.startDrag(ev.id, ev.x, ev.y);
    if (hitBody) {
      const duckHit = this.ducks.find((d) => d.body === hitBody);
      if (duckHit) {
        duckHit.squash = 1;
        soundEngine.playSqueakDuck();
        this.app.particles.emitFloatingText(hitBody.position.x, hitBody.position.y - 36, 'CHÍT!', '#FFD166');
      }
    }
    if (hitBody === this.dumpTruck) {
      soundEngine.playCarHorn();
      this.dumpTiltTimer = 1.6;
      if (this.trafficLight === 'green') {
        Matter.Body.setVelocity(this.dumpTruck, { x: 4.5, y: 0 });
      }
    } else if (hitBody === this.fireTruck) {
      soundEngine.playFireSiren();
      this.fireSirenTimer = 3.2;
    } else if (hitBody === this.iceCreamTruck) {
      this.triggerIceCream();
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.draggingCloud) {
      this.cloudX = Math.max(120, Math.min(LOGICAL_W - 120, ev.x));
      this.cloudY = Math.max(96, Math.min(200, ev.y));
      return;
    }
    if (this.draggingCrane) {
      this.craneHookX = Math.max(145, Math.min(885, ev.x));
      this.craneHookY = Math.max(366, Math.min(570, ev.y));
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
