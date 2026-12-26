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
  targetAngle: number;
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

export const BOARD_X = 216;
export const BOARD_Y = 128;
export const BOARD_W = 720;
export const BOARD_H = 438;

export const ELEVATOR_X = 144;
export const ELEVATOR_BOTTOM_Y = 588;
export const ELEVATOR_TOP_Y = 104;
export const COLLECTOR_FLOOR_Y = 596;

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

const GLASS_COLORS = ['#DC7558', '#F2C14E', '#7CAE95', '#6798C1', '#9B89C0', '#D97278'];
const FIXED_STEP = 1 / 120;

export function getPegCenter(col: number, row: number): { x: number; y: number } {
  const stepX = BOARD_W / (MARBLE_COLS + 0.3);
  const stepY = BOARD_H / (MARBLE_ROWS + 0.25);
  return {
    x: BOARD_X + stepX * (col + 0.65),
    y: BOARD_Y + stepY * (row + 0.6),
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
  private accumulator = 0;

  constructor(presetId: MarblePreset['id'] = 'chime_cascade') {
    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.45, scale: 0.001 },
      positionIterations: 6,
      velocityIterations: 4,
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
      restitution: 0.3,
      friction: 0.03,
      label: 'frame',
    };
    const rightWall = Matter.Bodies.rectangle(BOARD_X + BOARD_W + 18, 360, 28, 540, opts);
    const leftUpper = Matter.Bodies.rectangle(BOARD_X - 18, 336, 24, 410, opts);
    // Clear slope guiding marbles smoothly leftward into elevator scoop at (144, 594)
    const collector = Matter.Bodies.rectangle(552, COLLECTOR_FLOOR_Y + 2, 796, 24, {
      ...opts,
      angle: -0.068,
      friction: 0.008,
    });
    const liftStop = Matter.Bodies.rectangle(104, 548, 24, 210, opts);
    Matter.Composite.add(this.world, [rightWall, leftUpper, collector, liftStop]);
  }

  private registerModuleBody(body: Matter.Body, mod: MarbleSlotModule): void {
    this.moduleByBody.set(body, mod);
    if (body.parts && body.parts.length > 1) {
      for (const part of body.parts) {
        this.moduleByBody.set(part, mod);
      }
    }
  }

  private bindCollisions(): void {
    Matter.Events.on(this.engine, 'collisionStart', (ev) => {
      for (const pair of ev.pairs) {
        const mod = this.moduleByBody.get(pair.bodyA) ?? this.moduleByBody.get(pair.bodyB);
        const ball = this.ballByBody.get(pair.bodyA) ?? this.ballByBody.get(pair.bodyB);
        if (!mod || !ball || ball.inElevator) continue;

        const key = `${mod.id}_${ball.id}`;
        const prev = this.hitCooldown.get(key) ?? -10;
        if (this.simTime - prev < 0.14) continue;
        this.hitCooldown.set(key, this.simTime);

        const pos = getPegCenter(mod.col, mod.row);
        if (mod.type === 'bell') {
          mod.flash = 1;
          const noteIndex = (mod.col + (MARBLE_ROWS - 1 - mod.row)) % 7;
          this.pendingEvents.bells.push({ noteIndex, x: pos.x, y: pos.y });
          const dir = ball.body.position.x >= pos.x ? 1 : -1;
          Matter.Body.setVelocity(ball.body, {
            x: Math.max(-6, Math.min(6, ball.body.velocity.x + dir * 2.2)),
            y: Math.min(ball.body.velocity.y, -2.9),
          });
        } else if (mod.type === 'gear') {
          mod.flash = 1;
          const hitOffsetX = ball.body.position.x - pos.x;
          const torqueDir = hitOffsetX >= 0 ? 1 : -1;
          mod.angularVel += torqueDir * Math.max(3.6, Math.min(9.5, Math.abs(ball.body.velocity.y) * 1.15 + 3.2));
          this.pendingEvents.gears.push({ x: pos.x, y: pos.y });
        } else if (mod.type === 'bouncer') {
          mod.flash = 1;
          this.pendingEvents.bounces.push({ x: pos.x, y: pos.y });
          const dir = ball.body.position.x >= pos.x ? 0.65 : -0.65;
          Matter.Body.setVelocity(ball.body, {
            x: Math.max(-7, Math.min(7, ball.body.velocity.x + dir * 2.9)),
            y: -8.2,
          });
        } else if (mod.type === 'seesaw') {
          mod.flash = 1;
          mod.seesawDir = mod.seesawDir === 1 ? -1 : 1;
          mod.targetAngle = mod.seesawDir * 0.34;
          this.pendingEvents.seesaws.push({ x: pos.x, y: pos.y });
          Matter.Body.setVelocity(ball.body, {
            x: ball.body.velocity.x + mod.seesawDir * 2.3,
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
        body = Matter.Bodies.rectangle(pos.x, pos.y, 120, 16, {
          isStatic: true,
          angle: 0.28,
          friction: 0.015,
          restitution: 0.18,
          chamfer: { radius: 6 },
        });
        break;
      case 'ramp_left':
        body = Matter.Bodies.rectangle(pos.x, pos.y, 120, 16, {
          isStatic: true,
          angle: -0.28,
          friction: 0.015,
          restitution: 0.18,
          chamfer: { radius: 6 },
        });
        break;
      case 'seesaw':
        body = Matter.Bodies.rectangle(pos.x, pos.y, 118, 16, {
          isStatic: true,
          angle: mod.angle,
          friction: 0.018,
          restitution: 0.22,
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
      case 'gear': {
        // Real 6-blade paddle compound collider rotating dynamically on marble impacts!
        const hub = Matter.Bodies.circle(pos.x, pos.y, 14, { restitution: 0.28, friction: 0.04 });
        const bladeA = Matter.Bodies.rectangle(pos.x, pos.y, 76, 12, { chamfer: { radius: 4 }, restitution: 0.3 });
        const bladeB = Matter.Bodies.rectangle(pos.x, pos.y, 76, 12, {
          angle: Math.PI / 3,
          chamfer: { radius: 4 },
          restitution: 0.3,
        });
        const bladeC = Matter.Bodies.rectangle(pos.x, pos.y, 76, 12, {
          angle: (Math.PI * 2) / 3,
          chamfer: { radius: 4 },
          restitution: 0.3,
        });
        body = Matter.Body.create({
          parts: [hub, bladeA, bladeB, bladeC],
          isStatic: true,
        });
        break;
      }
      case 'bouncer':
        body = Matter.Bodies.circle(pos.x, pos.y, 25, {
          isStatic: true,
          restitution: 1.15,
          friction: 0.01,
        });
        break;
    }
    this.registerModuleBody(body, mod);
    return body;
  }

  setModule(col: number, row: number, type: MarbleModuleType | null, initialFlash = 0.5): void {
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
    const baseAngle =
      type === 'ramp_right' ? 0.28 : type === 'ramp_left' ? -0.28 : type === 'seesaw' ? 0.32 : 0;
    const mod: MarbleSlotModule = {
      id: key,
      col,
      row,
      type,
      angle: baseAngle,
      targetAngle: baseAngle,
      angularVel: 0,
      seesawDir: 1,
      flash: initialFlash,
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
      this.setModule(col, row, 'ramp_left', 0.6);
      return 'ramp_left';
    }
    if (mod.type === 'ramp_left') {
      this.setModule(col, row, 'ramp_right', 0.6);
      return 'ramp_right';
    }
    const idx = MARBLE_MODULE_CYCLE.indexOf(mod.type);
    const next = MARBLE_MODULE_CYCLE[(idx + 1) % MARBLE_MODULE_CYCLE.length];
    this.setModule(col, row, next, 0.6);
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
      this.setModule(spec.col, spec.row, spec.type, 0);
    }
  }

  spawnBall(x: number, material: MarbleMaterial = 'glass'): MarbleBall {
    if (this.balls.length >= MARBLE_MAX_BALLS) {
      const oldest = this.balls.shift();
      if (oldest) Matter.Composite.remove(this.world, oldest.body);
    }
    const clampedX = Math.max(BOARD_X + 26, Math.min(BOARD_X + BOARD_W - 26, x));
    const radius = material === 'steel' ? 16 : material === 'rubber' ? 15 : 15.5;
    const restitution = material === 'rubber' ? 0.86 : material === 'steel' ? 0.34 : 0.5;
    const density = material === 'steel' ? 0.0085 : material === 'rubber' ? 0.002 : 0.0036;
    const color =
      material === 'steel'
        ? '#7D8A96'
        : GLASS_COLORS[(this.nextBallId - 1) % GLASS_COLORS.length];

    const body = Matter.Bodies.circle(clampedX, 118, radius, {
      restitution,
      friction: 0.012,
      frictionAir: 0.0025,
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

  private subStep(dt: number): void {
    this.simTime += dt;
    this.wheelAngle += dt * 1.35;

    // Smoothly rotate dynamic gear paddles (sleep when idle!) and spring-interpolated seesaws
    for (const mod of this.modules.values()) {
      if (mod.flash > 0) mod.flash = Math.max(0, mod.flash - dt * 2.6);
      if (mod.type === 'gear' && mod.body) {
        if (Math.abs(mod.angularVel) > 0.008) {
          mod.angle += mod.angularVel * dt;
          mod.angularVel *= Math.exp(-2.1 * dt);
          Matter.Body.setAngle(mod.body, mod.angle);
        } else if (mod.angularVel !== 0) {
          mod.angularVel = 0;
        }
      } else if (mod.type === 'seesaw' && mod.body) {
        const diff = mod.targetAngle - mod.angle;
        if (Math.abs(diff) > 0.001) {
          mod.angle += diff * Math.min(1, dt * 14);
          Matter.Body.setAngle(mod.body, mod.angle);
        }
      }
    }

    // Move marbles inside the wooden elevator and curve smoothly down the top return chute
    for (const ball of this.balls) {
      if (!ball.inElevator) continue;
      ball.elevatorProgress += dt * 0.52;
      const p = Math.min(1, ball.elevatorProgress);
      let x = ELEVATOR_X;
      let y = ELEVATOR_BOTTOM_Y;
      if (p < 0.82) {
        const liftT = p / 0.82;
        y = ELEVATOR_BOTTOM_Y + (ELEVATOR_TOP_Y - ELEVATOR_BOTTOM_Y) * liftT;
      } else {
        // Curved top chute carrying ball smoothly from (144,104) onto pegboard at (256,126)
        const chuteT = (p - 0.82) / 0.18;
        x = ELEVATOR_X + (BOARD_X + 42 - ELEVATOR_X) * chuteT;
        y = ELEVATOR_TOP_Y + Math.sin(chuteT * Math.PI * 0.5) * 24;
      }
      Matter.Body.setPosition(ball.body, { x, y });
      Matter.Body.setVelocity(ball.body, { x: 0, y: 0 });
      if (p >= 1) {
        ball.inElevator = false;
        ball.elevatorProgress = 0;
        ball.body.isSensor = false;
        Matter.Body.setVelocity(ball.body, { x: 2.8 + Math.random() * 1.1, y: 0.6 });
        this.pendingEvents.liftedCount += 1;
      }
    }

    Matter.Engine.update(this.engine, dt * 1000);

    // Clamp extreme velocities & catch marbles entering the elevator scoop
    for (const ball of this.balls) {
      if (ball.inElevator) continue;
      const spd = Math.hypot(ball.body.velocity.x, ball.body.velocity.y);
      if (spd > 14) {
        const k = 14 / spd;
        Matter.Body.setVelocity(ball.body, {
          x: ball.body.velocity.x * k,
          y: ball.body.velocity.y * k,
        });
      }

      const { x, y } = ball.body.position;
      if (
        this.autoElevator &&
        ((x <= ELEVATOR_X + 46 && y >= 522) || y > COLLECTOR_FLOOR_Y + 42)
      ) {
        ball.inElevator = true;
        ball.elevatorProgress = 0;
        ball.body.isSensor = true;
        Matter.Body.setVelocity(ball.body, { x: 0, y: 0 });
        continue;
      }

      if (y > 538 && Math.abs(ball.body.velocity.x) < 0.3 && Math.abs(ball.body.velocity.y) < 0.3) {
        Matter.Body.setVelocity(ball.body, { x: -2.4, y: -0.5 });
      }
    }
  }

  step(dt: number): MarbleStepEvents {
    const clampedDt = Math.min(0.04, Math.max(0.001, dt));
    this.pendingEvents = {
      bells: [],
      gears: [],
      bounces: [],
      seesaws: [],
      liftedCount: 0,
    };
    this.accumulator += clampedDt;
    let steps = 0;
    while (this.accumulator >= FIXED_STEP && steps < 3) {
      this.accumulator -= FIXED_STEP;
      steps++;
      this.subStep(FIXED_STEP);
    }
    if (this.accumulator > FIXED_STEP * 2) {
      this.accumulator = FIXED_STEP;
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
