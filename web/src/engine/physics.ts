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

export class PhysicsSandbox {
  engine: Matter.Engine;
  world: Matter.World;
  drags = new Map<number, DragEntry>();
  private walls: Matter.Body[] = [];
  private particles?: ParticleSystem;

  constructor(options?: {
    gravityY?: number;
    particles?: ParticleSystem;
    bounds?: { left: number; top: number; right: number; bottom: number };
    enableFoley?: boolean;
  }) {
    this.engine = Matter.Engine.create({
      enableSleeping: false,
      gravity: { x: 0, y: options?.gravityY ?? 1.05, scale: 0.001 },
    });
    this.world = this.engine.world;
    this.particles = options?.particles;

    const b = options?.bounds ?? { left: 24, top: 20, right: LOGICAL_W - 24, bottom: LOGICAL_H - 20 };
    this.createBoundaryWalls(b);

    if (options?.enableFoley !== false) {
      Matter.Events.on(this.engine, 'collisionStart', (ev) => {
        for (const pair of ev.pairs) {
          const mA = getBodyMeta(pair.bodyA)?.material ?? 'wood';
          const mB = getBodyMeta(pair.bodyB)?.material ?? 'wood';
          const dvx = pair.bodyA.velocity.x - pair.bodyB.velocity.x;
          const dvy = pair.bodyA.velocity.y - pair.bodyB.velocity.y;
          const speed = Math.hypot(dvx, dvy);
          if (speed > 1.8) {
            soundEngine.playCollision(mA, mB, speed);
            if (speed > 4.2 && this.particles && pair.collision.supports?.[0]) {
              const pt = pair.collision.supports[0];
              this.particles.puffDust(pt.x, pt.y, 4);
            }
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
      restitution: 0.35,
      friction: 0.65,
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
    setBodyMeta(body, meta);
    Matter.Composite.add(this.world, body);
    return body;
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

    const localOffset = {
      x: Math.max(-24, Math.min(24, x - target.position.x)),
      y: Math.max(-24, Math.min(24, y - target.position.y)),
    };

    const constraint = Matter.Constraint.create({
      pointA: { x, y },
      bodyB: target,
      pointB: localOffset,
      stiffness: 0.24,
      damping: 0.22,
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
  }

  endDrag(pointerId: number): Matter.Body | null {
    const entry = this.drags.get(pointerId);
    if (!entry) return null;
    Matter.Composite.remove(this.world, entry.constraint);
    this.drags.delete(pointerId);

    // Clamp release velocity so small objects never tunnel through walls
    const vx = entry.body.velocity.x;
    const vy = entry.body.velocity.y;
    const spd = Math.hypot(vx, vy);
    const maxSpeed = 24;
    if (spd > maxSpeed) {
      const k = maxSpeed / spd;
      Matter.Body.setVelocity(entry.body, { x: vx * k, y: vy * k });
    }
    return entry.body;
  }

  step(dt: number): void {
    const clampedMs = Math.min(22, Math.max(4, dt * 1000));
    Matter.Engine.update(this.engine, clampedMs);
  }

  dispose(): void {
    this.drags.clear();
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }
}
