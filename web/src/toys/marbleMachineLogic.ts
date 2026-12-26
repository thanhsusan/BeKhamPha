import Matter from 'matter-js';

export type MarbleModuleType =
  | 'ramp_right'
  | 'ramp_left'
  | 'gear'
  | 'bell'
  | 'seesaw'
  | 'bouncer';

export type MarbleMaterial = 'glass' | 'steel' | 'rubber';

export interface MarblePreset {
  id: 'chime_cascade' | 'twin_mills' | 'seesaw_maze';
  label: string;
  modules: Array<{ col: number; row: number; type: MarbleModuleType }>;
}

export interface MarbleSlotModule {
  id: string;
  col: number;
  row: number;
  type: MarbleModuleType;
  angle: number;
  angularVel: number;
  seesawDir: 1 | -1;
  flash: number;
  body: Matter.Body | null;
}

export interface MarbleBall {
  id: number;
  material: MarbleMaterial;
  radius: number;
  color: string;
  body: Matter.Body;
  inElevator: boolean;
  elevatorProgress: number;
}

export interface MarbleStepEvents {
  bells: Array<{ noteIndex: number; x: number; y: number }>;
  gears: Array<{ x: number; y: number }>;
  bounces: Array<{ x: number; y: number }>;
  seesaws: Array<{ x: number; y: number }>;
  liftedCount: number;
}

export const MARBLE_COLS = 5;
export const MARBLE_ROWS = 3;
export const MARBLE_MAX_BALLS = 16;

export const BOARD_X = 212;
export const BOARD_Y = 122;
export const BOARD_W = 730;
export const BOARD_H = 446;

export const ELEVATOR_X = 148;
export const ELEVATOR_BOTTOM_Y = 588;
export const ELEVATOR_TOP_Y = 104;
export const COLLECTOR_FLOOR_Y = 594;

export const MARBLE_PRESETS: MarblePreset[] = [
  {
    id: 'chime_cascade',
    label: 'Thác Chuông Nhạc',
    modules: [
      { col: 0, row: 0, type: 'ramp_right' },
      { col: 1, row: 0, type: 'bell' },
      { col: 2, row: 0, type: 'seesaw' },
      { col: 3, row: 0, type: 'bell' },
      { col: 4, row: 0, type: 'ramp_left' },
      { col: 1, row: 1, type: 'gear' },
      { col: 2, row: 1, type: 'bell' },
      { col: 3, row: 1, type: 'gear' },
      { col: 0, row: 2, type: 'bouncer' },
      { col: 1, row: 2, type: 'ramp_right' },
      { col: 2, row: 2, type: 'bell' },
      { col: 3, row: 2, type: 'ramp_left' },
      { col: 4, row: 2, type: 'bouncer' },
    ],
  },
  {
    id: 'twin_mills',
    label: 'Cối Xay Đôi',
    modules: [
      { col: 0, row: 0, type: 'ramp_right' },
      { col: 1, row: 0, type: 'gear' },
      { col: 3, row: 0, type: 'gear' },
      { col: 4, row: 0, type: 'ramp_left' },
      { col: 0, row: 1, type: 'bell' },
      { col: 2, row: 1, type: 'bouncer' },
      { col: 4, row: 1, type: 'bell' },
      { col: 1, row: 2, type: 'seesaw' },
      { col: 3, row: 2, type: 'seesaw' },
      { col: 2, row: 2, type: 'bell' },
    ],
  },
  {
    id: 'seesaw_maze',
    label: 'Mê Cung Bập Bênh',
    modules: [
      { col: 1, row: 0, type: 'seesaw' },
      { col: 3, row: 0, type: 'seesaw' },
      { col: 0, row: 1, type: 'ramp_right' },
      { col: 2, row: 1, type: 'seesaw' },
      { col: 4, row: 1, type: 'ramp_left' },
      { col: 0, row: 2, type: 'bell' },
      { col: 1, row: 2, type: 'bouncer' },
      { col: 2, row: 2, type: 'gear' },
      { col: 3, row: 2, type: 'bouncer' },
      { col: 4, row: 2, type: 'bell' },
    ],
  },
];

export const MARBLE_MODULE_CYCLE: MarbleModuleType[] = [
  'ramp_right',
  'ramp_left',
  'gear',
  'bell',
  'seesaw',
  'bouncer',
];

const GLASS_COLORS = ['#E07A5F', '#F2C14E', '#81B29A', '#6D9DC5', '#9F8DC3', '#D97278'];

export function getPegCenter(col: number, row: number): { x: number; y: number } {
  const stepX = BOARD_W / (MARBLE_COLS + 0.35);
  const stepY = BOARD_H / (MARBLE_ROWS + 0.25);
  return {
    x: BOARD_X + stepX * (col + 0.68),
    y: BOARD_Y + stepY * (row + 0.62),
  };
}

export class MarbleMachineSimulation {
  engine: Matter.Engine;
  world: Matter.World;
  modules = new Map<string, MarbleSlotModule>();
  balls: MarbleBall[] = [];
  nextBallId = 1;
  wheelAngle = 0;
  autoElevator = true;
  private moduleByBody = new WeakMap<Matter.Body, MarbleSlotModule>();
  private ballByBody = new WeakMap<Matter.Body, MarbleBall>();
  private pendingEvents: MarbleStepEvents = {
    bells: [],
    gears: [],
    bounces: [],
    seesaws: [],
    liftedCount: 0,
  };
  private hitCooldown = new Map<string, number>();
  private simTime = 0;

  constructor(presetId: MarblePreset['id'] = 'chime_cascade') {
    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.35, scale: 0.001 },
      positionIterations: 8,
      velocityIterations: 6,
    });
    this.world = this.engine.world;
    this.buildFrameWalls();
    this.bindCollisions();
    this.loadPreset(presetId);
  }

  private slotKey(col: number, row: number): string {
    return `${col},${row}`;
  }

  private buildFrameWalls(): void {
    const opts: Matter.IBodyDefinition = {
      isStatic: true,
      restitution: 0.35,
      friction: 0.04,
      label: 'frame',
    };
    const rightWall = Matter.Bodies.rectangle(BOARD_X + BOARD_W + 18, 360, 28, 560, opts);
    const leftUpper = Matter.Bodies.rectangle(BOARD_X - 18, 326, 24, 420, opts);
    // Angled collector ramp guiding marbles leftward into the wooden elevator wheel
    const collector = Matter.Bodies.rectangle(552, COLLECTOR_FLOOR_Y + 6, 800, 24, {
      ...opts,
      angle: -0.055,
      friction: 0.01,
    });
    const liftStop = Matter.Bodies.rectangle(108, 540, 24, 220, opts);
    Matter.Composite.add(this.world, [rightWall, leftUpper, collector, liftStop]);
  }

  private bindCollisions(): void {
    Matter.Events.on(this.engine, 'collisionStart', (ev) => {
      for (const pair of ev.pairs) {
        const modA = this.moduleByBody.get(pair.bodyA);
        const modB = this.moduleByBody.get(pair.bodyB);
        const ballA = this.ballByBody.get(pair.bodyA);
        const ballB = this.ballByBody.get(pair.bodyB);
        const mod = modA ?? modB;
        const ball = ballA ?? ballB;
        if (!mod || !ball) continue;

        const key = `${mod.id}_${ball.id}`;
        const prev = this.hitCooldown.get(key) ?? -10;
        if (this.simTime - prev < 0.16) continue;
        this.hitCooldown.set(key, this.simTime);

        const pos = getPegCenter(mod.col, mod.row);
        if (mod.type === 'bell') {
          mod.flash = 1;
          const noteIndex = (mod.col + (MARBLE_ROWS - 1 - mod.row)) % 7;
          this.pendingEvents.bells.push({ noteIndex, x: pos.x, y: pos.y });
          // Gentle kick so marbles never stall on top of bells
          const dir = ball.body.position.x >= pos.x ? 1 : -1;
          Matter.Body.setVelocity(ball.body, {
            x: ball.body.velocity.x + dir * 2.1,
            y: Math.min(ball.body.velocity.y, -2.6),
          });
        } else if (mod.type === 'gear') {
          mod.flash = 1;
          mod.angularVel += (ball.body.position.x >= pos.x ? 1 : -1) * 5.2;
          this.pendingEvents.gears.push({ x: pos.x, y: pos.y });
        } else if (mod.type === 'bouncer') {
          mod.flash = 1;
          this.pendingEvents.bounces.push({ x: pos.x, y: pos.y });
          const dir = ball.body.position.x >= pos.x ? 0.6 : -0.6;
          Matter.Body.setVelocity(ball.body, {
            x: ball.body.velocity.x + dir * 2.8,
            y: -8.6,
          });
        } else if (mod.type === 'seesaw') {
          mod.flash = 1;
          mod.seesawDir = mod.seesawDir === 1 ? -1 : 1;
          mod.angle = mod.seesawDir * 0.34;
          if (mod.body) Matter.Body.setAngle(mod.body, mod.angle);
          this.pendingEvents.seesaws.push({ x: pos.x, y: pos.y });
          Matter.Body.setVelocity(ball.body, {
            x: ball.body.velocity.x + mod.seesawDir * 2.4,
            y: ball.body.velocity.y * 0.9,
          });
        }
      }
    });
  }

  private createModuleBody(mod: MarbleSlotModule): Matter.Body {
    const pos = getPegCenter(mod.col, mod.row);
    let body: Matter.Body;
    switch (mod.type) {
      case 'ramp_right':
        body = Matter.Bodies.rectangle(pos.x, pos.y, 122, 16, {
          isStatic: true,
          angle: 0.28,
          friction: 0.02,
          restitution: 0.2,
          chamfer: { radius: 6 },
        });
        break;
      case 'ramp_left':
        body = Matter.Bodies.rectangle(pos.x, pos.y, 122, 16, {
          isStatic: true,
          angle: -0.28,
          friction: 0.02,
          restitution: 0.2,
          chamfer: { radius: 6 },
        });
        break;
      case 'seesaw':
        body = Matter.Bodies.rectangle(pos.x, pos.y, 118, 16, {
          isStatic: true,
          angle: mod.seesawDir * 0.34,
          friction: 0.02,
          restitution: 0.24,
          chamfer: { radius: 6 },
        });
        break;
      case 'bell':
        body = Matter.Bodies.circle(pos.x, pos.y, 26, {
          isStatic: true,
          restitution: 0.72,
          friction: 0.01,
        });
        break;
      case 'gear':
        body = Matter.Bodies.circle(pos.x, pos.y, 24, {
          isStatic: true,
          restitution: 0.45,
          friction: 0.04,
        });
        break;
      case 'bouncer':
        body = Matter.Bodies.circle(pos.x, pos.y, 25, {
          isStatic: true,
          restitution: 1.15,
          friction: 0.01,
        });
        break;
    }
    this.moduleByBody.set(body, mod);
    return body;
  }

  setModule(col: number, row: number, type: MarbleModuleType | null): void {
    if (col < 0 || col >= MARBLE_COLS || row < 0 || row >= MARBLE_ROWS) return;
    const key = this.slotKey(col, row);
    const existing = this.modules.get(key);
    if (existing?.body) {
      Matter.Composite.remove(this.world, existing.body);
    }
    if (!type) {
      this.modules.delete(key);
      return;
    }
    const mod: MarbleSlotModule = {
      id: key,
      col,
      row,
      type,
      angle: type === 'ramp_right' ? 0.28 : type === 'ramp_left' ? -0.28 : type === 'seesaw' ? 0.34 : 0,
      angularVel: 0,
      seesawDir: 1,
      flash: 0.6,
      body: null,
    };
    mod.body = this.createModuleBody(mod);
    this.modules.set(key, mod);
    Matter.Composite.add(this.world, mod.body);
  }

  rotateModuleAt(col: number, row: number): MarbleModuleType | null {
    const mod = this.modules.get(this.slotKey(col, row));
    if (!mod) return null;
    if (mod.type === 'ramp_right') {
      this.setModule(col, row, 'ramp_left');
      return 'ramp_left';
    }
    if (mod.type === 'ramp_left') {
      this.setModule(col, row, 'ramp_right');
      return 'ramp_right';
    }
    const idx = MARBLE_MODULE_CYCLE.indexOf(mod.type);
    const next = MARBLE_MODULE_CYCLE[(idx + 1) % MARBLE_MODULE_CYCLE.length];
    this.setModule(col, row, next);
    return next;
  }

  getModule(col: number, row: number): MarbleSlotModule | undefined {
    return this.modules.get(this.slotKey(col, row));
  }

  loadPreset(presetId: MarblePreset['id']): void {
    const preset = MARBLE_PRESETS.find((p) => p.id === presetId) ?? MARBLE_PRESETS[0];
    for (const mod of this.modules.values()) {
      if (mod.body) Matter.Composite.remove(this.world, mod.body);
    }
    this.modules.clear();
    for (const spec of preset.modules) {
      this.setModule(spec.col, spec.row, spec.type);
    }
  }

  spawnBall(x: number, material: MarbleMaterial = 'glass'): MarbleBall {
    if (this.balls.length >= MARBLE_MAX_BALLS) {
      const oldest = this.balls.shift();
      if (oldest) Matter.Composite.remove(this.world, oldest.body);
    }
    const clampedX = Math.max(BOARD_X + 26, Math.min(BOARD_X + BOARD_W - 26, x));
    const radius = material === 'steel' ? 16 : material === 'rubber' ? 15 : 15.5;
    const restitution = material === 'rubber' ? 0.88 : material === 'steel' ? 0.35 : 0.52;
    const density = material === 'steel' ? 0.008 : material === 'rubber' ? 0.002 : 0.0035;
    const color =
      material === 'steel'
        ? '#7D8A96'
        : GLASS_COLORS[(this.nextBallId - 1) % GLASS_COLORS.length];

    const body = Matter.Bodies.circle(clampedX, 92, radius, {
      restitution,
      friction: 0.015,
      frictionAir: 0.003,
      density,
      label: 'marble',
    });
    const ball: MarbleBall = {
      id: this.nextBallId++,
      material,
      radius,
      color,
      body,
      inElevator: false,
      elevatorProgress: 0,
    };
    this.ballByBody.set(body, ball);
    this.balls.push(ball);
    Matter.Composite.add(this.world, body);
    return ball;
  }

  clearBalls(): void {
    for (const b of this.balls) {
      Matter.Composite.remove(this.world, b.body);
    }
    this.balls = [];
  }

  step(dt: number): MarbleStepEvents {
    const safeDt = Math.min(0.035, Math.max(0.001, dt));
    this.simTime += safeDt;
    this.wheelAngle += safeDt * 1.4;
    this.pendingEvents = {
      bells: [],
      gears: [],
      bounces: [],
      seesaws: [],
      liftedCount: 0,
    };

    // Animate module visuals
    for (const mod of this.modules.values()) {
      if (mod.flash > 0) mod.flash = Math.max(0, mod.flash - safeDt * 2.8);
      if (mod.type === 'gear') {
        mod.angle += mod.angularVel * safeDt;
        mod.angularVel *= Math.exp(-2.4 * safeDt);
      }
    }

    // Handle balls currently riding the left wooden elevator wheel back up
    for (const ball of this.balls) {
      if (ball.inElevator) {
        ball.elevatorProgress += safeDt * 0.58;
        const p = Math.min(1, ball.elevatorProgress);
        const y = ELEVATOR_BOTTOM_Y + (ELEVATOR_TOP_Y - ELEVATOR_BOTTOM_Y) * p;
        const x = ELEVATOR_X + Math.sin(p * Math.PI) * -10;
        Matter.Body.setPosition(ball.body, { x, y });
        Matter.Body.setVelocity(ball.body, { x: 0, y: 0 });
        if (p >= 1) {
          ball.inElevator = false;
          ball.elevatorProgress = 0;
          Matter.Body.setPosition(ball.body, { x: BOARD_X + 42, y: 92 });
          Matter.Body.setVelocity(ball.body, { x: 2.8 + Math.random() * 1.4, y: 0.4 });
          this.pendingEvents.liftedCount += 1;
        }
      }
    }

    Matter.Engine.update(this.engine, safeDt * 1000);

    // Check balls entering elevator scoop at bottom-left or drifting below frame
    for (const ball of this.balls) {
      if (ball.inElevator) continue;
      const { x, y } = ball.body.position;
      if (
        this.autoElevator &&
        ((x <= ELEVATOR_X + 46 && y >= 520) || y > COLLECTOR_FLOOR_Y + 45)
      ) {
        ball.inElevator = true;
        ball.elevatorProgress = 0;
        Matter.Body.setVelocity(ball.body, { x: 0, y: 0 });
        continue;
      }
      // Subtle anti-stall nudge if ball sits motionless near bottom collector
      if (y > 545 && Math.abs(ball.body.velocity.x) < 0.35 && Math.abs(ball.body.velocity.y) < 0.35) {
        Matter.Body.setVelocity(ball.body, { x: -2.2, y: -0.6 });
      }
    }

    return this.pendingEvents;
  }

  dispose(): void {
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
    this.balls = [];
    this.modules.clear();
  }
}
