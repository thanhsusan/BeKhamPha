export type ParticleKind =
  | 'star'
  | 'heart'
  | 'confetti'
  | 'dust'
  | 'water'
  | 'smoke'
  | 'steam'
  | 'flame'
  | 'sparkle'
  | 'bubble'
  | 'foam'
  | 'juice'
  | 'note'
  | 'chimeRing'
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

const CONFETTI_COLORS = ['#E07A5F', '#F2C14E', '#81B29A', '#6D9DC5', '#9F8DC3', '#D97278'];

export class ParticleSystem {
  private items: Particle[] = [];

  private writeCursor = 0;

  clear(): void {
    this.items.length = 0;
    this.writeCursor = 0;
  }

  spawn(p: Partial<Particle> & { x: number; y: number; kind: ParticleKind }): void {
    const entry: Particle = {
      vx: 0,
      vy: 0,
      size: 10,
      color: '#F2C14E',
      alpha: 1,
      life: 0,
      maxLife: 0.9,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 4,
      gravity: 220,
      ...p,
    };
    if (this.items.length >= 96) {
      // Ring overwrite instead of O(N) Array.shift()
      this.items[this.writeCursor % 96] = entry;
      this.writeCursor = (this.writeCursor + 1) % 96;
      return;
    }
    this.items.push(entry);
  }

  burstStars(x: number, y: number, count = 12): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const spd = 110 + Math.random() * 170;
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        size: 9 + Math.random() * 7,
        color: i % 2 === 0 ? '#F7D06B' : '#E9B13A',
        maxLife: 0.8 + Math.random() * 0.3,
        gravity: 260,
        kind: 'star',
      });
    }
  }

  burstConfetti(x: number, y: number, count = 24): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 100 + Math.random() * 220;
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 130,
        size: 7 + Math.random() * 5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        maxLife: 1.05 + Math.random() * 0.45,
        gravity: 250,
        kind: 'confetti',
      });
    }
  }

  burstHearts(x: number, y: number, count = 7): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 65,
        vy: -65 - Math.random() * 75,
        size: 10 + Math.random() * 6,
        color: i % 2 === 0 ? '#E07A5F' : '#D97278',
        maxLife: 1.1 + Math.random() * 0.3,
        gravity: -18,
        vRot: (Math.random() - 0.5) * 1.2,
        rotation: (Math.random() - 0.5) * 0.3,
        kind: 'heart',
      });
    }
  }

  puffDust(x: number, y: number, count = 4): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 60,
        vy: -18 - Math.random() * 34,
        size: 6 + Math.random() * 5,
        color: '#EBD9B9',
        maxLife: 0.42 + Math.random() * 0.18,
        gravity: 20,
        kind: 'dust',
      });
    }
  }

  emitSmoke(x: number, y: number): void {
    this.emitSteam(x, y, 1);
  }

  emitSteam(x: number, y: number, count = 1): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 18 - 6,
        vy: -36 - Math.random() * 24,
        size: 9 + Math.random() * 8,
        color: 'rgba(255, 253, 247, 0.72)',
        maxLife: 1.25 + Math.random() * 0.35,
        gravity: -14,
        rotation: 0,
        vRot: 0,
        kind: 'steam',
      });
    }
  }

  emitWater(x: number, y: number, vx: number, vy: number): void {
    this.spawn({
      x,
      y,
      vx: vx + (Math.random() - 0.5) * 28,
      vy: vy + (Math.random() - 0.5) * 18,
      size: 5 + Math.random() * 4,
      color: '#6D9DC5',
      maxLife: 0.7,
      gravity: 340,
      rotation: 0,
      vRot: 0,
      kind: 'water',
    });
  }

  emitJuice(x: number, y: number, color: string, count = 6): void {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * (0.15 + Math.random() * 0.7);
      const spd = 70 + Math.random() * 110;
      this.spawn({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 4 + Math.random() * 4.5,
        color,
        maxLife: 0.42 + Math.random() * 0.22,
        gravity: 380,
        rotation: 0,
        vRot: 0,
        kind: 'juice',
      });
    }
  }

  emitFoam(x: number, y: number, count = 4): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 32,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 44,
        vy: -28 - Math.random() * 46,
        size: 7 + Math.random() * 7,
        color: '#E9F5FC',
        maxLife: 0.85 + Math.random() * 0.4,
        gravity: -16,
        rotation: 0,
        vRot: 0,
        kind: 'foam',
      });
    }
  }

  emitNote(x: number, y: number, color = '#E07A5F', double = false): void {
    this.spawn({
      x: x + (Math.random() - 0.5) * 16,
      y,
      vx: (Math.random() - 0.5) * 26,
      vy: -56 - Math.random() * 24,
      size: 22 + Math.random() * 6,
      color,
      maxLife: 0.95 + Math.random() * 0.25,
      gravity: -8,
      rotation: (Math.random() - 0.5) * 0.25,
      vRot: (Math.random() - 0.5) * 0.5,
      kind: 'note',
      text: double ? '♫' : '♪',
    });
  }

  emitChimeRing(x: number, y: number, color = '#E9B13A'): void {
    this.spawn({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 24,
      color,
      maxLife: 0.55,
      gravity: 0,
      rotation: 0,
      vRot: 0,
      kind: 'chimeRing',
    });
  }

  emitFlame(x: number, y: number): void {
    this.spawn({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vx: (Math.random() - 0.5) * 35,
      vy: 130 + Math.random() * 90,
      size: 9 + Math.random() * 7,
      color: Math.random() > 0.4 ? '#F2954E' : '#E05B47',
      maxLife: 0.34,
      gravity: 40,
      kind: 'flame',
    });
  }

  emitRipple(x: number, y: number, color = 'rgba(198, 149, 94, 0.34)'): void {
    this.spawn({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 12,
      color,
      maxLife: 0.36,
      gravity: 0,
      vRot: 0,
      rotation: 0,
      kind: 'ripple',
    });
  }

  emitFloatingText(x: number, y: number, text: string, color = '#F2C14E'): void {
    this.spawn({
      x,
      y,
      vx: 0,
      vy: -60,
      size: 26,
      color,
      maxLife: 1.0,
      gravity: 0,
      vRot: 0,
      rotation: 0,
      kind: 'floatText',
      text,
    });
  }

  update(dt: number): void {
    let write = 0;
    const len = this.items.length;
    for (let i = 0; i < len; i++) {
      const p = this.items[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        continue;
      }
      if (p.kind === 'note') {
        p.x += Math.sin(p.life * 7.5 + p.size) * 26 * dt;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
      this.items[write++] = p;
    }
    this.items.length = write;
    if (this.writeCursor >= write) this.writeCursor = 0;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.items) {
      const progress = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = p.kind === 'ripple' ? p.alpha * 0.55 : p.alpha;
      ctx.translate(p.x, p.y);
      if (p.rotation !== 0) ctx.rotate(p.rotation);

      if (p.kind === 'star') {
        drawStarPath(ctx, p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#3C312B';
        ctx.stroke();
      } else if (p.kind === 'heart') {
        drawHeartPath(ctx, p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#3C312B';
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      } else if (p.kind === 'water' || p.kind === 'rain' || p.kind === 'juice') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.58, 0, Math.PI * 2);
        ctx.fill();
        if (p.kind === 'juice') {
          ctx.fillStyle = 'rgba(255,253,247,0.45)';
          ctx.beginPath();
          ctx.arc(-p.size * 0.16, -p.size * 0.16, p.size * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (p.kind === 'foam' || p.kind === 'bubble') {
        const r = p.size * (0.68 + progress * 0.28);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.strokeStyle = 'rgba(130, 180, 210, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.3, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'note' && p.text) {
        const sc = 0.85 + Math.sin(Math.min(1, progress * 3) * Math.PI * 0.5) * 0.28;
        ctx.scale(sc, sc);
        ctx.font = `800 ${Math.round(p.size)}px 'Baloo 2', 'Nunito', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = '#FFFDF7';
        ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, 0, 0);
      } else if (p.kind === 'chimeRing') {
        const r = p.size + progress * 34;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, 3.6 * (1 - progress));
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'ripple') {
        const r = p.size + progress * 22;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 2.6 * (1 - progress));
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'steam' || p.kind === 'smoke') {
        const r = p.size * (0.65 + progress * 1.1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'floatText' && p.text) {
        const sc = progress < 0.18 ? 0.7 + (progress / 0.18) * 0.45 : 1.05;
        ctx.scale(sc, sc);
        ctx.font = "800 26px 'Baloo 2', 'Nunito', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#3C312B';
        ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, 0, 0);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.62, 0, Math.PI * 2);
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
