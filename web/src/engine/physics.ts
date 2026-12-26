import Matter from 'matter-js';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { ParticleSystem } from './particles';

export const LOGICAL_W = 1280;
export const LOGICAL_H = 720;

export interface ViewportTransform {
  width: number;
  height: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export function computeViewport(cssWidth: number, cssHeight: number): ViewportTransform {
  const scale = Math.min(cssWidth / LOGICAL_W, cssHeight / LOGICAL_H);
  const offsetX = (cssWidth - LOGICAL_W * scale) * 0.5;
  const offsetY = (cssHeight - LOGICAL_H * scale) * 0.5;
  return { width: cssWidth, height: cssHeight, scale, offsetX, offsetY };
}

export function screenToWorld(vp: ViewportTransform, sx: number, sy: number): { x: number; y: number } {
  return {
    x: (sx - vp.offsetX) / vp.scale,
    y: (sy - vp.offsetY) / vp.scale,
  };
}

export interface ToyBodyMeta {
  kind: string;
  material?: 'wood' | 'ball' | 'stone' | 'metal' | 'soft';
  draggable?: boolean;
  label?: string;
  color?: string;
  data?: Record<string, unknown>;
}

const bodyMetaMap = new WeakMap<Matter.Body, ToyBodyMeta>();

export function setBodyMeta(body: Matter.Body, meta: ToyBodyMeta): void {
  bodyMetaMap.set(body, meta);
}

export function getBodyMeta(body: Matter.Body): ToyBodyMeta | undefined {
  return bodyMetaMap.get(body);
}

interface DragEntry {
  body: Matter.Body;
  constraint: Matter.Constraint;
  pointerX: number;
  pointerY: number;
}

const FIXED_STEP_MS = 1000 / 60;

export class PhysicsSandbox {
  engine: Matter.Engine;
  world: Matter.World;
  drags = new Map<number, DragEntry>();
  private walls: Matter.Body[] = [];
  private particles?: ParticleSystem;
  private accumulatorMs = 0;
  private lastFoleyMs = 0;
  private bodyFoleyMs = new WeakMap<Matter.Body, number>();

  constructor(options?: {
    gravityY?: number;
    particles?: ParticleSystem;
    bounds?: { left: number; top: number; right: number; bottom: number };
    enableFoley?: boolean;
  }) {
    this.engine = Matter.Engine.create({
      enableSleeping: true,
      positionIterations: 8,
      velocityIterations: 6,
      constraintIterations: 4,
      gravity: { x: 0, y: options?.gravityY ?? 1.75, scale: 0.001 },
    });
    this.world = this.engine.world;
    this.particles = options?.particles;

    const b = options?.bounds ?? { left: 24, top: 20, right: LOGICAL_W - 24, bottom: LOGICAL_H - 20 };
    this.createBoundaryWalls(b);

    if (options?.enableFoley !== false) {
      Matter.Events.on(this.engine, 'collisionStart', (ev) => {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        for (const pair of ev.pairs) {
          const mA = getBodyMeta(pair.bodyA)?.material ?? 'wood';
          const mB = getBodyMeta(pair.bodyB)?.material ?? 'wood';
          const dvx = pair.bodyA.velocity.x - pair.bodyB.velocity.x;
          const dvy = pair.bodyA.velocity.y - pair.bodyB.velocity.y;
          const speed = Math.hypot(dvx, dvy);
          if (speed <= 3.2 || now - this.lastFoleyMs < 120) continue;
          const dynA = !pair.bodyA.isStatic;
          const dynB = !pair.bodyB.isStatic;
          const lastA = dynA ? (this.bodyFoleyMs.get(pair.bodyA) ?? 0) : 0;
          const lastB = dynB ? (this.bodyFoleyMs.get(pair.bodyB) ?? 0) : 0;
          if ((dynA && now - lastA < 180) || (dynB && now - lastB < 180)) continue;
          if (dynA && pair.bodyA.speed < 0.8 && dynB && pair.bodyB.speed < 0.8) continue;

          this.lastFoleyMs = now;
          if (dynA) this.bodyFoleyMs.set(pair.bodyA, now);
          if (dynB) this.bodyFoleyMs.set(pair.bodyB, now);
          soundEngine.playCollision(mA, mB, speed);
          if (speed > 5.0 && this.particles && pair.collision.supports?.[0]) {
            const pt = pair.collision.supports[0];
            this.particles.puffDust(pt.x, pt.y, 2);
          }
        }
      });
    }
  }

  private createBoundaryWalls(b: { left: number; top: number; right: number; bottom: number }): void {
    const t = 80;
    const w = b.right - b.left;
    const h = b.bottom - b.top;
    const opts: Matter.IBodyDefinition = {
      isStatic: true,
      restitution: 0.03,
      friction: 0.92,
      frictionStatic: 1.0,
      label: 'wall',
    };
    this.walls = [
      Matter.Bodies.rectangle((b.left + b.right) / 2, b.bottom + t / 2, w + t * 2, t, opts),
      Matter.Bodies.rectangle((b.left + b.right) / 2, b.top - t / 2, w + t * 2, t, opts),
      Matter.Bodies.rectangle(b.left - t / 2, (b.top + b.bottom) / 2, t, h + t * 2, opts),
      Matter.Bodies.rectangle(b.right + t / 2, (b.top + b.bottom) / 2, t, h + t * 2, opts),
    ];
    for (const wall of this.walls) {
      setBodyMeta(wall, { kind: 'wall', material: 'wood', draggable: false });
    }
    Matter.Composite.add(this.world, this.walls);
  }

  addBody(body: Matter.Body, meta: ToyBodyMeta): Matter.Body {
    Matter.Sleeping.set(body, false);
    setBodyMeta(body, meta);
    Matter.Composite.add(this.world, body);
    return body;
  }

  wakeAll(): void {
    for (const b of Matter.Composite.allBodies(this.world)) {
      if (!b.isStatic) {
        Matter.Sleeping.set(b, false);
      }
    }
  }

  removeBody(body: Matter.Body): void {
    for (const [pid, d] of this.drags.entries()) {
      if (d.body === body) {
        Matter.Composite.remove(this.world, d.constraint);
        this.drags.delete(pid);
      }
    }
    Matter.Composite.remove(this.world, body);
  }

  findDraggableAt(x: number, y: number, extraRadius = 18): Matter.Body | null {
    const all = Matter.Composite.allBodies(this.world).filter(
      (b) => !b.isStatic && getBodyMeta(b)?.draggable !== false
    );
    // Direct point query first (topmost last-added body)
    const hits = Matter.Query.point(all, { x, y });
    if (hits.length > 0) {
      return hits[hits.length - 1];
    }
    // Forgiving toddler hitbox region query
    const regionHits = Matter.Query.region(all, {
      min: { x: x - extraRadius, y: y - extraRadius },
      max: { x: x + extraRadius, y: y + extraRadius },
    });
    if (regionHits.length > 0) {
      let best = regionHits[0];
      let bestDist = Infinity;
      for (const b of regionHits) {
        const d = Math.hypot(b.position.x - x, b.position.y - y);
        if (d < bestDist) {
          bestDist = d;
          best = b;
        }
      }
      return best;
    }
    return null;
  }

  startDrag(pointerId: number, x: number, y: number, body?: Matter.Body | null): Matter.Body | null {
    const target = body ?? this.findDraggableAt(x, y);
    if (!target) return null;

    // Release any existing drag on same pointer
    this.endDrag(pointerId);

    // Wake target and nearby stacked bodies so nothing hangs suspended in mid-air
    Matter.Sleeping.set(target, false);
    const wakeRegion = Matter.Query.region(Matter.Composite.allBodies(this.world), {
      min: { x: target.position.x - 140, y: target.position.y - 140 },
      max: { x: target.position.x + 140, y: target.position.y + 140 },
    });
    for (const nb of wakeRegion) {
      if (!nb.isStatic) Matter.Sleeping.set(nb, false);
    }

    // Damp existing momentum slightly on pickup
    Matter.Body.setVelocity(target, {
      x: target.velocity.x * 0.4,
      y: target.velocity.y * 0.4,
    });

    const localOffset = {
      x: Math.max(-12, Math.min(12, x - target.position.x)),
      y: Math.max(-12, Math.min(12, y - target.position.y)),
    };

    const constraint = Matter.Constraint.create({
      pointA: { x, y },
      bodyB: target,
      pointB: localOffset,
      stiffness: 0.16,
      damping: 0.44,
      length: 0,
    });
    Matter.Composite.add(this.world, constraint);
    this.drags.set(pointerId, { body: target, constraint, pointerX: x, pointerY: y });
    soundEngine.playPop(1.08);
    narration.triggerHaptic(8);
    return target;
  }

  moveDrag(pointerId: number, x: number, y: number): void {
    const entry = this.drags.get(pointerId);
    if (!entry) return;
    const clampedX = Math.max(40, Math.min(LOGICAL_W - 40, x));
    const clampedY = Math.max(40, Math.min(LOGICAL_H - 34, y));
    entry.pointerX = clampedX;
    entry.pointerY = clampedY;
    entry.constraint.pointA = { x: clampedX, y: clampedY };
    Matter.Sleeping.set(entry.body, false);
  }

  endDrag(pointerId: number): Matter.Body | null {
    const entry = this.drags.get(pointerId);
    if (!entry) return null;
    Matter.Composite.remove(this.world, entry.constraint);
    this.drags.delete(pointerId);

    const mat = getBodyMeta(entry.body)?.material ?? 'wood';
    const isBouncy = mat === 'ball' || mat === 'metal';
    const damp = isBouncy ? 0.62 : 0.38;
    const maxSpeed = isBouncy ? 13 : 8.5;

    let vx = entry.body.velocity.x * damp;
    let vy = entry.body.velocity.y * damp;
    const spd = Math.hypot(vx, vy);
    if (spd > maxSpeed) {
      const k = maxSpeed / spd;
      vx *= k;
      vy *= k;
    }
    Matter.Body.setVelocity(entry.body, { x: vx, y: vy });
    Matter.Body.setAngularVelocity(entry.body, entry.body.angularVelocity * 0.35);
    return entry.body;
  }

  private isDragged(body: Matter.Body): boolean {
    for (const entry of this.drags.values()) {
      if (entry.body === body) return true;
    }
    return false;
  }

  step(dt: number): void {
    const addMs = Math.min(dt * 1000, FIXED_STEP_MS * 2.5);
    this.accumulatorMs += addMs;

    let steps = 0;
    while (this.accumulatorMs >= FIXED_STEP_MS && steps < 2) {
      this.accumulatorMs -= FIXED_STEP_MS;
      steps++;

      // Stabilize dragged bodies before each physics step
      for (const entry of this.drags.values()) {
        const b = entry.body;
        Matter.Sleeping.set(b, false);
        Matter.Body.setAngularVelocity(b, b.angularVelocity * 0.72);
        const spd = Math.hypot(b.velocity.x, b.velocity.y);
        if (spd > 12) {
          const k = 12 / spd;
          Matter.Body.setVelocity(b, { x: b.velocity.x * k, y: b.velocity.y * k });
        }
      }

      Matter.Engine.update(this.engine, FIXED_STEP_MS);

      const bodies = this.world.bodies;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.isStatic) continue;
        const mat = getBodyMeta(b)?.material ?? 'wood';
        const maxLinear = mat === 'ball' || mat === 'metal' ? 14.5 : 10.5;
        const vx = b.velocity.x;
        const vy = b.velocity.y;
        const spd = Math.hypot(vx, vy);
        if (spd > maxLinear) {
          const k = maxLinear / spd;
          Matter.Body.setVelocity(b, { x: vx * k, y: vy * k });
        }
        const maxAngular = 0.22;
        if (Math.abs(b.angularVelocity) > maxAngular) {
          Matter.Body.setAngularVelocity(b, Math.sign(b.angularVelocity) * maxAngular);
        }
        // Micro-settle resting wooden blocks/toys cleanly without jitter
        if (!b.isSleeping && !this.isDragged(b) && spd < 0.16 && Math.abs(b.angularVelocity) < 0.015) {
          Matter.Body.setVelocity(b, { x: vx * 0.6, y: vy * 0.6 });
          Matter.Body.setAngularVelocity(b, b.angularVelocity * 0.5);
        }
      }
    }
    // Prevent runaway backlog if tab was backgrounded
    if (this.accumulatorMs > FIXED_STEP_MS * 2) {
      this.accumulatorMs = FIXED_STEP_MS;
    }
  }

  dispose(): void {
    this.drags.clear();
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }
}
