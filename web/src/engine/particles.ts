export type ParticleKind =
  | 'star'
  | 'heart'
  | 'confetti'
  | 'dust'
  | 'water'
  | 'smoke'
  | 'flame'
  | 'sparkle'
  | 'bubble'
  | 'rain'
  | 'ripple'
  | 'floatText';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
  gravity: number;
  kind: ParticleKind;
  text?: string;
}

const CONFETTI_COLORS = ['#FF6B6B', '#FFD166', '#4ECDC4', '#5AA9E6', '#9B7EDE', '#6BCB77'];

export class ParticleSystem {
  private items: Particle[] = [];

  clear(): void {
    this.items = [];
  }

  spawn(p: Partial<Particle> & { x: number; y: number; kind: ParticleKind }): void {
    if (this.items.length >= 140) {
      this.items.shift();
    }
    this.items.push({
      vx: 0,
      vy: 0,
      size: 10,
      color: '#FFD166',
      alpha: 1,
      life: 0,
      maxLife: 0.9,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 6,
      gravity: 220,
      ...p,
    });
  }

  burstStars(x: number, y: number, count = 12): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const spd = 120 + Math.random() * 190;
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        size: 10 + Math.random() * 8,
        color: i % 2 === 0 ? '#FFD166' : '#FFB703',
        maxLife: 0.85 + Math.random() * 0.35,
        gravity: 280,
        kind: 'star',
      });
    }
  }

  burstConfetti(x: number, y: number, count = 24): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 240;
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 140,
        size: 7 + Math.random() * 6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        maxLife: 1.1 + Math.random() * 0.5,
        gravity: 260,
        kind: 'confetti',
      });
    }
  }

  burstHearts(x: number, y: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 80,
        vy: -70 - Math.random() * 90,
        size: 11 + Math.random() * 6,
        color: i % 2 === 0 ? '#FF6B8B' : '#F26B5B',
        maxLife: 1.15 + Math.random() * 0.35,
        gravity: -20,
        kind: 'heart',
      });
    }
  }

  puffDust(x: number, y: number, count = 5): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 70,
        vy: -20 - Math.random() * 40,
        size: 7 + Math.random() * 6,
        color: '#EBD9B9',
        maxLife: 0.45 + Math.random() * 0.2,
        gravity: 20,
        kind: 'dust',
      });
    }
  }

  emitSmoke(x: number, y: number): void {
    this.spawn({
      x: x + (Math.random() - 0.5) * 10,
      y,
      vx: (Math.random() - 0.5) * 25 - 12,
      vy: -45 - Math.random() * 35,
      size: 10 + Math.random() * 9,
      color: 'rgba(255,255,255,0.85)',
      maxLife: 1.1,
      gravity: -15,
      kind: 'smoke',
    });
  }

  emitWater(x: number, y: number, vx: number, vy: number): void {
    this.spawn({
      x,
      y,
      vx: vx + (Math.random() - 0.5) * 30,
      vy: vy + (Math.random() - 0.5) * 20,
      size: 6 + Math.random() * 4,
      color: '#5EC8F2',
      maxLife: 0.75,
      gravity: 340,
      kind: 'water',
    });
  }

  emitFlame(x: number, y: number): void {
    this.spawn({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vx: (Math.random() - 0.5) * 40,
      vy: 140 + Math.random() * 110,
      size: 10 + Math.random() * 8,
      color: Math.random() > 0.4 ? '#FF9F1C' : '#FF595E',
      maxLife: 0.35,
      gravity: 50,
      kind: 'flame',
    });
  }

  emitRipple(x: number, y: number, color = 'rgba(255, 183, 3, 0.72)'): void {
    this.spawn({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 16,
      color,
      maxLife: 0.42,
      gravity: 0,
      vRot: 0,
      rotation: 0,
      kind: 'ripple',
    });
  }

  emitFloatingText(x: number, y: number, text: string, color = '#FFB703'): void {
    this.spawn({
      x,
      y,
      vx: 0,
      vy: -68,
      size: 28,
      color,
      maxLife: 1.05,
      gravity: 0,
      vRot: 0,
      rotation: 0,
      kind: 'floatText',
      text,
    });
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.items.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.items) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      if (p.rotation !== 0) ctx.rotate(p.rotation);

      if (p.kind === 'star') {
        drawStarPath(ctx, p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#3B312B';
        ctx.stroke();
      } else if (p.kind === 'heart') {
        drawHeartPath(ctx, p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#3B312B';
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      } else if (p.kind === 'water' || p.kind === 'rain') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.7, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'ripple') {
        const progress = p.life / p.maxLife;
        const r = p.size + progress * 34;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, 4 * (1 - progress));
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'floatText' && p.text) {
        const progress = p.life / p.maxLife;
        const sc = progress < 0.18 ? 0.7 + (progress / 0.18) * 0.45 : 1.05;
        ctx.scale(sc, sc);
        ctx.font = "800 28px 'Baloo 2', 'Nunito', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#3B312B';
        ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, 0, 0);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (p.kind === 'smoke' ? 0.7 + (1 - p.alpha) * 0.7 : 0.65), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

export function drawStarPath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawHeartPath(ctx: CanvasRenderingContext2D, size: number): void {
  const s = size * 0.7;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s, -s * 0.45, -s * 1.1, s * 0.4, 0, s * 1.15);
  ctx.bezierCurveTo(s * 1.1, s * 0.4, s, -s * 0.45, 0, s * 0.35);
  ctx.closePath();
}

export class SpringValue {
  value: number;
  target: number;
  velocity = 0;
  stiffness: number;
  damping: number;

  constructor(initial = 1, stiffness = 240, damping = 18) {
    this.value = initial;
    this.target = initial;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  impulse(vel: number): void {
    this.velocity += vel;
  }

  update(dt: number): number {
    const force = (this.target - this.value) * this.stiffness;
    this.velocity = (this.velocity + force * dt) * Math.exp(-this.damping * dt);
    this.value += this.velocity * dt;
    return this.value;
  }
}
