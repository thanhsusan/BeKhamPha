import Matter from 'matter-js';
import { DifficultyLevel } from '../state/store';
import {
  ContraptionBuild,
  ContraptionStats,
  CourseId,
  CourseSpec,
  computeContraptionStats,
  getCourseSpec,
  getWaterAtX,
  sampleCourseTerrainY,
} from './makerCatalog';

export interface CrateState {
  id: number;
  body: Matter.Body;
  size: number;
  color: string;
}

export interface StarPickup {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

export interface WaterProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export interface SimInputs {
  gas: boolean;
  reverse: boolean;
  fly: boolean;
  spray: boolean;
}

export interface SimEvents {
  collectedStar?: boolean;
  hitCrate?: boolean;
  duckRescue?: boolean;
  fireHit?: boolean;
  fireOut?: boolean;
  inWaterSplash?: boolean;
  jetActive?: boolean;
  reachedGate?: boolean;
  reachedGoal?: boolean;
}

const FIXED_DT = 1 / 60;

/**
 * Real Matter.js 2.5D contraption physics:
 * - Dynamic rigid-body chassis with real mass from equipped parts
 * - Dual spring-damper contact suspension against sampleCourseTerrainY
 * - True Archimedes buoyancy on water basins (sinks + pops rescue rubber duck if no float/boat!)
 * - Aerodynamic rotor/wing lift & rocket jet thrust
 * - Real dynamic wooden crates that tumble & bounce when hit
 * - Ballistic water cannon droplets that extinguish roadside fire
 */
export class ContraptionPhysics {
  engine: Matter.Engine;
  world: Matter.World;
  craftBody: Matter.Body;
  crates: CrateState[] = [];
  stars: StarPickup[] = [];
  drops: WaterProjectile[] = [];
  build: ContraptionBuild;
  stats: ContraptionStats;
  course: CourseSpec;
  level: DifficultyLevel;

  wheelSpin = 0;
  propSpin = 0;
  suspOffset = 0;
  inMud = false;
  inWater = false;
  sinking = false;
  sinkTimer = 0;
  duckRescueActive = false;
  fireHp = 1.0;
  fireOut = true;
  gateSolved = false;
  grounded = false;
  starsCollected = 0;
  private sprayAccum = 0;
  private lastCrateSoundTime = 0;
  private splashTimer = 0;

  constructor(build: ContraptionBuild, courseId: CourseId, level: DifficultyLevel = 1) {
    this.build = { ...build };
    this.stats = computeContraptionStats(this.build);
    this.course = getCourseSpec(courseId);
    this.level = level;

    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.0, scale: 0.001 },
      positionIterations: 8,
      velocityIterations: 6,
    });
    this.world = this.engine.world;

    const startX = 180;
    const startY = sampleCourseTerrainY(startX, courseId, level) - 62;
    this.craftBody = Matter.Bodies.rectangle(startX, startY, 150, 74, {
      mass: this.stats.mass,
      frictionAir: 0.025,
      restitution: 0.08,
      friction: 0.65,
      label: 'craft',
    });
    Matter.World.add(this.world, this.craftBody);

    // Build segmented terrain static ground bodies for genuine Matter.js crate collisions
    const segW = 90;
    const groundBodies: Matter.Body[] = [];
    for (let x = 0; x <= this.course.length + 200; x += segW) {
      const y1 = sampleCourseTerrainY(x, courseId, level);
      const y2 = sampleCourseTerrainY(x + segW, courseId, level);
      const midX = x + segW * 0.5;
      const midY = (y1 + y2) * 0.5 + 30;
      const len = Math.hypot(segW, y2 - y1) + 4;
      const angle = Math.atan2(y2 - y1, segW);
      groundBodies.push(
        Matter.Bodies.rectangle(midX, midY, len, 60, {
          isStatic: true,
          angle,
          friction: 0.85,
          restitution: 0.08,
          label: 'ground',
        })
      );
    }
    Matter.World.add(this.world, groundBodies);

    // Spawn real tumbling wooden crates in stacks along the track (kept well under 12 bodies total!)
    const colors = ['#E6B17A', '#D99B58', '#C98947'];
    let cid = 1;
    for (const cx of this.course.crateClusters) {
      const stack = level === 1 ? 2 : 3;
      const sz = 44;
      const gy = sampleCourseTerrainY(cx, courseId, level);
      for (let i = 0; i < stack; i++) {
        const body = Matter.Bodies.rectangle(cx + (i % 2) * 6, gy - sz * 0.5 - i * (sz + 2), sz, sz, {
          mass: 0.35,
          friction: 0.72,
          restitution: 0.14,
          frictionAir: 0.02,
          label: `crate_${cid}`,
        });
        this.crates.push({ id: cid++, body, size: sz, color: colors[i % colors.length] });
        Matter.World.add(this.world, body);
      }
    }

    // Spawn star pickups
    this.stars = this.course.starXs.map((s, idx) => ({
      id: idx + 1,
      x: s.x,
      y: sampleCourseTerrainY(s.x, courseId, level) + s.yOffset,
      collected: false,
    }));

    this.fireOut = !this.course.hasFireObstacle;
    this.fireHp = this.course.hasFireObstacle ? 1.0 : 0;
  }

  getX(): number {
    return this.craftBody.position.x;
  }

  getY(): number {
    return this.craftBody.position.y;
  }

  getAngle(): number {
    return this.craftBody.angle;
  }

  getVx(): number {
    return this.craftBody.velocity.x;
  }

  getVy(): number {
    return this.craftBody.velocity.y;
  }

  triggerJump(): boolean {
    if (this.grounded || this.inWater || this.duckRescueActive) {
      Matter.Body.setVelocity(this.craftBody, {
        x: this.craftBody.velocity.x,
        y: Math.min(this.craftBody.velocity.y, -9.2 - this.stats.liftForce * 1.4),
      });
      this.grounded = false;
      return true;
    }
    if (this.stats.canFly) {
      Matter.Body.applyForce(this.craftBody, this.craftBody.position, {
        x: 0,
        y: -0.014 * this.stats.mass,
      });
      return true;
    }
    return false;
  }

  step(dtRaw: number, inputs: SimInputs, simTime = 0): SimEvents {
    const events: SimEvents = {};
    const dt = Math.min(0.05, Math.max(0.004, dtRaw));
    const x = this.craftBody.position.x;
    const y = this.craftBody.position.y;
    const vx = this.craftBody.velocity.x;
    const vy = this.craftBody.velocity.y;

    // 1. Check mud & water zones
    this.inMud = this.course.mudZones.some((mz) => x >= mz.startX && x <= mz.endX);
    const water = getWaterAtX(x, this.course.id);
    this.inWater = water !== null && y + 34 >= water.waterY;

    // 2. Dual-point terrain contact height & slope
    const gRear = sampleCourseTerrainY(x - 56, this.course.id, this.level);
    const gFront = sampleCourseTerrainY(x + 56, this.course.id, this.level);
    const groundY = (gRear + gFront) * 0.5;
    const slope = Math.atan2(gFront - gRear, 112);
    const rideH = this.stats.hasWheels ? this.stats.wheelRadius + 24 : 42;
    const clearance = groundY - (y + rideH);
    this.grounded = clearance <= 14;

    // 3. Soft stabilizing spring-suspension torque so the toy vehicle tilts naturally without flipping upside-down
    const targetAngle = this.grounded
      ? Math.max(-0.48, Math.min(0.48, slope))
      : Math.max(-0.35, Math.min(0.35, vy * 0.025 + (inputs.fly ? -0.1 : 0)));
    const angErr = targetAngle - this.craftBody.angle;
    Matter.Body.setAngularVelocity(
      this.craftBody,
      this.craftBody.angularVelocity * 0.8 + angErr * 0.14
    );

    // 4. Water buoyancy (true Archimedes feel!)
    if (water && this.inWater) {
      const submerge = Math.max(0, y + 36 - water.waterY);
      if (this.stats.buoyancy >= 0.8 || this.duckRescueActive) {
        // Floats joyfully with gentle bobbing wave!
        this.sinking = false;
        this.sinkTimer = 0;
        const bobTargetY = water.waterY - (this.duckRescueActive ? 34 : 26) + Math.sin(simTime * 4) * 3.5;
        const floatForce = (bobTargetY - y) * 0.0028 * this.stats.mass - vy * 0.0022 * this.stats.mass;
        Matter.Body.applyForce(this.craftBody, this.craftBody.position, {
          x: 0,
          y: Math.max(-0.018 * this.stats.mass, Math.min(0.012 * this.stats.mass, floatForce)),
        });
        // Buoyant water propulsion
        if (inputs.gas) {
          const waterSpeedMax = 5.4 + this.stats.jetThrust * 2.2;
          if (vx < waterSpeedMax) {
            Matter.Body.applyForce(this.craftBody, this.craftBody.position, {
              x: 0.0028 * this.stats.mass * Math.max(0.9, this.stats.buoyancy),
              y: 0,
            });
          }
        }
      } else {
        // Sinks playfully! After 1.15s, Rescue Rubber Duck pops up and saves the kid!
        this.sinking = true;
        this.sinkTimer += dt;
        const dragY = -vy * 0.0018 * this.stats.mass - Math.min(submerge, 20) * 0.00018 * this.stats.mass;
        Matter.Body.applyForce(this.craftBody, this.craftBody.position, { x: 0, y: dragY });
        if (this.sinkTimer >= 1.15 && !this.duckRescueActive) {
          this.duckRescueActive = true;
          this.sinking = false;
          events.duckRescue = true;
          Matter.Body.setVelocity(this.craftBody, { x: Math.max(vx, 2.2), y: -6.5 });
        }
      }
      this.splashTimer -= dt;
      if (this.splashTimer <= 0 && Math.abs(vx) > 0.8) {
        this.splashTimer = 0.24;
        events.inWaterSplash = true;
      }
    } else {
      this.sinking = false;
      this.sinkTimer = 0;
      if (!water) this.duckRescueActive = false;
    }

    // 5. Ground drive force & suspension bounce visual
    const speedScale = this.inMud ? this.stats.mudGrip : 1.0;
    const maxVx = (this.stats.maxSpeed / 58) * speedScale + (inputs.fly && this.stats.jetThrust > 0 ? 2.4 : 0);
    if (inputs.gas && !this.sinking) {
      if (vx < maxVx) {
        const push = (0.0026 * this.stats.driveTorque + (inputs.fly ? 0.0014 * this.stats.jetThrust : 0)) * this.stats.mass;
        Matter.Body.applyForce(this.craftBody, this.craftBody.position, { x: push, y: 0 });
      }
    } else if (inputs.reverse && !this.sinking) {
      if (vx > -3.8) {
        Matter.Body.applyForce(this.craftBody, this.craftBody.position, { x: -0.0022 * this.stats.mass, y: 0 });
      }
    } else if (this.grounded) {
      Matter.Body.setVelocity(this.craftBody, { x: vx * 0.94, y: vy });
    }

    // 6. Aerodynamic flight lift & rocket jet thrust
    if (inputs.fly) {
      if (this.stats.liftForce > 0) {
        const ceilingPush = y < 135 ? 0 : -0.0029 * Math.min(1.5, this.stats.liftForce) * this.stats.mass;
        Matter.Body.applyForce(this.craftBody, this.craftBody.position, { x: 0, y: ceilingPush });
      }
      if (this.stats.jetThrust > 0) {
        Matter.Body.applyForce(this.craftBody, this.craftBody.position, {
          x: 0.0024 * this.stats.jetThrust * this.stats.mass,
          y: 0,
        });
        events.jetActive = true;
      }
    }

    // 7. Gentle barrier clamping at start, mission gate, fire obstacle, and finish
    if (!this.fireOut && x > this.course.fireX - 115 && y > 350) {
      Matter.Body.setPosition(this.craftBody, { x: this.course.fireX - 115, y });
      if (vx > 0) Matter.Body.setVelocity(this.craftBody, { x: 0, y: vy });
    }
    if (!this.gateSolved && x > this.course.gateX - 108) {
      Matter.Body.setPosition(this.craftBody, { x: this.course.gateX - 108, y });
      Matter.Body.setVelocity(this.craftBody, { x: 0, y: 0 });
      events.reachedGate = true;
    }

    // 8. Step real Matter.js engine at fixed 1/60s step
    Matter.Engine.update(this.engine, FIXED_DT * 1000);

    // 9. Keep inside safe world bounds & clamp runaway velocities
    const clampedX = Math.max(96, Math.min(this.course.length - 120, this.craftBody.position.x));
    const clampedY = Math.max(96, Math.min(680, this.craftBody.position.y));
    if (clampedX !== this.craftBody.position.x || clampedY !== this.craftBody.position.y) {
      Matter.Body.setPosition(this.craftBody, { x: clampedX, y: clampedY });
    }
    const maxSafeVx = 11.5;
    const maxSafeVy = 12.5;
    Matter.Body.setVelocity(this.craftBody, {
      x: Math.max(-6, Math.min(maxSafeVx, this.craftBody.velocity.x)),
      y: Math.max(-maxSafeVy, Math.min(maxSafeVy, this.craftBody.velocity.y)),
    });

    // Visual wheel & propeller rotation + suspension offset
    this.wheelSpin += this.craftBody.velocity.x * 0.085;
    this.propSpin += inputs.fly ? 0.85 : this.stats.canFly ? 0.35 : 0.08;
    const targetSusp = this.grounded ? Math.sin(this.wheelSpin * 2.4) * 2.2 : 0;
    this.suspOffset += (targetSusp - this.suspOffset) * 0.25;

    // 10. Ballistic water cannon droplets
    if (inputs.spray && (this.stats.hasCannon || !this.fireOut)) {
      this.sprayAccum -= dt;
      if (this.sprayAccum <= 0) {
        this.sprayAccum = 0.042;
        this.drops.push({
          x: this.craftBody.position.x + 74,
          y: this.craftBody.position.y - 42,
          vx: Math.max(6.2, this.craftBody.velocity.x + 7.2) + (Math.random() - 0.5) * 0.9,
          vy: -3.2 + (Math.random() - 0.5) * 0.8,
          life: 1.0,
        });
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vy += 0.28;
      d.x += d.vx * 1.4;
      d.y += d.vy * 1.4;
      d.life -= dt;
      if (!this.fireOut && Math.hypot(d.x - this.course.fireX, d.y - 500) < 76) {
        this.fireHp = Math.max(0, this.fireHp - 0.085);
        events.fireHit = true;
        d.life = 0;
        if (this.fireHp <= 0) {
          this.fireOut = true;
          events.fireOut = true;
        }
      }
      if (d.life <= 0 || d.y > 680) this.drops.splice(i, 1);
    }

    // 11. Detect crate bump audio cleanly
    if (simTime - this.lastCrateSoundTime > 0.22) {
      for (const c of this.crates) {
        const sp = Math.hypot(c.body.velocity.x, c.body.velocity.y);
        if (sp > 2.4) {
          this.lastCrateSoundTime = simTime;
          events.hitCrate = true;
          break;
        }
      }
    }

    // 12. Star pickups
    for (const s of this.stars) {
      if (!s.collected && Math.hypot(s.x - this.craftBody.position.x, s.y - this.craftBody.position.y) < 92) {
        s.collected = true;
        this.starsCollected += 1;
        events.collectedStar = true;
      }
    }

    // 13. Finish line reached
    if (this.craftBody.position.x >= this.course.length - 230) {
      events.reachedGoal = true;
    }

    return events;
  }

  dispose(): void {
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }
}
