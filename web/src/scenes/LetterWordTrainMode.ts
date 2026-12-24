import {
  GameApp,
  PointerEventData,
  fillFullBackdrop,
  fillFullGround,
} from '../engine/appShell';
import { LOGICAL_W } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  WordTrainSpec,
  generateWordCrateOptions,
  generateWordTrainPool,
} from '../data/letterWorldData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawRoundedCard,
  drawSmoothCloud,
  drawWordTrainCar,
  drawWordTrainLocomotive,
  roundRectPath,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';

interface CrateItem {
  id: number;
  letter: string;
  used: boolean;
}

interface FlyingCrate {
  letter: string;
  slotIdx: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  t: number;
}

const CAR_COLORS = ['#5AA9E6', '#6BCB77', '#9B7EDE', '#FF9F1C'];

export class LetterWordTrainMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private pool: WordTrainSpec[] = [];
  private poolCursor = 0;
  private solvedCount = 0;

  private slots: Array<string | null> = [];
  private crates: CrateItem[] = [];
  private nextCrateId = 1;

  private trainOffsetX = 900;
  private trainPhase: 'entering' | 'ready' | 'leaving' = 'entering';
  private wheelSpin = 0;

  private draggingCrateIdx: number | null = null;
  private dragPos = { x: 0, y: 0 };
  private dragStart = { x: 0, y: 0 };
  private flyingCrates: FlyingCrate[] = [];
  private timers: number[] = [];

  private readonly trackY = 426;

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    this.pool = generateWordTrainPool(level, store.getState().ageGroup);
    this.poolCursor = 0;
    this.setupWord(0, speakIntro);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.pool = generateWordTrainPool(level, store.getState().ageGroup);
    this.poolCursor = 0;
    this.setupWord(0, false);
  }

  exit(): void {
    this.clearTimers();
    this.draggingCrateIdx = null;
    this.flyingCrates = [];
  }

  getRepeatInstruction(): string {
    const p = this.currentPuzzle();
    return `Xếp chữ lên toa tàu để ghép từ ${p.spokenWord} nha!`;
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

  private currentPuzzle(): WordTrainSpec {
    return this.pool[this.poolCursor % this.pool.length] ?? this.pool[0];
  }

  private setupWord(idx: number, speakPrompt = false): void {
    this.clearTimers();
    this.poolCursor = ((idx % this.pool.length) + this.pool.length) % this.pool.length;
    const p = this.currentPuzzle();
    this.slots = p.letters.map(() => null);
    this.crates = generateWordCrateOptions(p, this.level).map((letter) => ({
      id: this.nextCrateId++,
      letter,
      used: false,
    }));
    this.trainOffsetX = 960;
    this.trainPhase = 'entering';
    this.draggingCrateIdx = null;
    this.flyingCrates = [];

    if (speakPrompt) {
      soundEngine.playTrainWhistle();
      narration.speak(`Ghép từ ${p.spokenWord} lên tàu hỏa nha!`, {
        clipId: p.clipId ?? 'letters_word_intro',
        priority: 'intro',
      });
    }
  }

  private getCarGeometry(): { locoX: number; carW: number; carH: number; carStartX: number; carGap: number } {
    const count = this.currentPuzzle().letters.length;
    const carW = count >= 3 ? 164 : 186;
    const carH = 128;
    const carGap = 24;
    const totalTrainW = 200 + count * carW + (count - 1) * carGap;
    const locoX = 640 - totalTrainW * 0.5 + 96 + this.trainOffsetX;
    return {
      locoX,
      carW,
      carH,
      carStartX: locoX + 104,
      carGap,
    };
  }

  private getCrateRect(idx: number): { x: number; y: number; w: number; h: number } {
    const total = this.crates.length;
    const w = total >= 5 ? 132 : 150;
    const h = 112;
    const gap = 22;
    const totalW = total * w + (total - 1) * gap;
    const startX = 688 - totalW * 0.5;
    return {
      x: startX + idx * (w + gap),
      y: 556,
      w,
      h,
    };
  }

  private completeWordIfReady(): void {
    if (this.slots.some((s) => s === null) || this.trainPhase === 'leaving') return;
    this.trainPhase = 'leaving';
    this.solvedCount += 1;
    const p = this.currentPuzzle();
    store.addStars('letters', 2);
    store.recordWorldWin('letters', 1);
    soundEngine.playTrainWhistle();
    soundEngine.playSuccessFanfare();
    this.app.particles.burstConfetti(640, 260, 34);
    narration.speak(`${p.spokenWord}!`, {
      clipId: p.clipId,
      priority: 'essential',
    });

    this.schedule(() => {
      this.setupWord(this.poolCursor + 1, false);
    }, 1750);
  }

  private snapCrateToSlot(crateIdx: number, slotIdx: number): boolean {
    const crate = this.crates[crateIdx];
    const p = this.currentPuzzle();
    if (!crate || crate.used || this.slots[slotIdx] !== null) return false;
    if (crate.letter !== p.letters[slotIdx]) return false;

    crate.used = true;
    this.slots[slotIdx] = crate.letter;
    soundEngine.playSnap();
    soundEngine.playMarimba(slotIdx + 1, 0.28);

    const g = this.getCarGeometry();
    const cx = g.carStartX + slotIdx * (g.carW + g.carGap) + g.carW * 0.5;
    this.app.particles.burstStars(cx, this.trackY - g.carH * 0.5, 10);
    this.completeWordIfReady();
    return true;
  }

  update(dt: number): void {
    if (this.trainPhase === 'entering') {
      const dist = this.trainOffsetX;
      this.trainOffsetX = Math.max(0, this.trainOffsetX - Math.max(240, dist * 3.8) * dt);
      this.wheelSpin -= dt * 8.5;
      if (this.trainOffsetX <= 1) {
        this.trainOffsetX = 0;
        this.trainPhase = 'ready';
      }
    } else if (this.trainPhase === 'leaving') {
      this.trainOffsetX -= dt * 560;
      this.wheelSpin -= dt * 11;
    }

    for (let i = this.flyingCrates.length - 1; i >= 0; i--) {
      const fc = this.flyingCrates[i];
      fc.t += dt * 3.8;
      if (fc.t >= 1) {
        this.flyingCrates.splice(i, 1);
        this.slots[fc.slotIdx] = fc.letter;
        soundEngine.playSnap();
        soundEngine.playMarimba(fc.slotIdx + 1, 0.28);
        this.app.particles.burstStars(fc.targetX, fc.targetY, 10);
        this.completeWordIfReady();
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const p = this.currentPuzzle();

    // Sunny countryside sky
    fillFullBackdrop(ctx, '#8CD4FF', '#FFF5D6');
    drawSmoothCloud(ctx, 220 + Math.sin(time * 0.22) * 20, 178, 0.9);
    drawSmoothCloud(ctx, 980 + Math.cos(time * 0.2) * 24, 160, 0.85);

    // Distant rolling hills
    ctx.fillStyle = '#B7EFC5';
    ctx.beginPath();
    ctx.moveTo(-120, 490);
    ctx.quadraticCurveTo(300, 315, 680, 430);
    ctx.quadraticCurveTo(1040, 340, LOGICAL_W + 120, 470);
    ctx.lineTo(LOGICAL_W + 120, 760);
    ctx.lineTo(-120, 760);
    ctx.closePath();
    ctx.fill();

    // Station gravel & wooden sleepers / steel rails
    fillFullGround(ctx, 444, '#E8DFCA', '#B5A188');
    ctx.fillStyle = '#8D6E63';
    for (let sx = -100; sx < LOGICAL_W + 120; sx += 52) {
      ctx.fillRect(sx, 456, 30, 14);
    }
    ctx.fillStyle = '#6C757D';
    ctx.fillRect(-120, 448, LOGICAL_W + 240, 10);

    // Wooden Station Platform
    fillFullGround(ctx, 504, '#E9C48A', '#8D5A2B');

    // Top controls bar (left of Level pill)
    drawRoundedCard(ctx, 20, 88, 300, 50, 18, '#FFFDF7', INK, 4);
    drawCrispText(ctx, `Đã ghép: ${this.solvedCount} đoàn tàu`, 170, 114, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#2D6A4F',
    });

    drawRoundedCard(ctx, 336, 88, 160, 50, 18, '#5AA9E6', INK, 4);
    drawCrispText(ctx, 'Nghe Từ', 416, 114, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    drawRoundedCard(ctx, 512, 88, 162, 50, 18, '#FFD166', INK, 4);
    drawCrispText(ctx, 'Từ Khác →', 593, 114, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Big illustrated Word Target badge floating above train
    drawRoundedCard(ctx, 500, 152, 280, 126, 28, '#FFFDF7', '#FF9F1C', 5);
    drawLetterArt(ctx, p.artKey, 594, 214, 88, time);
    drawCrispText(ctx, p.spokenWord, 712, 216, {
      size: 24,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Animated Locomotive + Word Cars
    const g = this.getCarGeometry();
    drawWordTrainLocomotive(ctx, g.locoX, this.trackY - 14, 1.0, time, this.wheelSpin);

    const firstEmpty = this.slots.indexOf(null);
    p.letters.forEach((targetChar, i) => {
      const cx = g.carStartX + i * (g.carW + g.carGap);
      const showGhost =
        this.level === 1 || (this.level === 2 && i === firstEmpty);
      drawWordTrainCar(
        ctx,
        cx,
        this.trackY - 12,
        g.carW,
        g.carH,
        CAR_COLORS[i % CAR_COLORS.length],
        this.slots[i],
        showGhost ? targetChar : null,
        this.wheelSpin,
        this.trainPhase === 'ready' && i === firstEmpty
      );
    });

    // Station Platform Letter Crates (clear of Bibo x<104!)
    drawCrispText(ctx, 'Chạm hoặc kéo thùng chữ lên toa tàu!', 688, 534, {
      size: 18,
      weight: 700,
      font: FONT_BODY,
      color: '#6E4720',
    });

    this.crates.forEach((crate, idx) => {
      if (crate.used || this.draggingCrateIdx === idx) return;
      const r = this.getCrateRect(idx);
      drawRoundedCard(ctx, r.x, r.y, r.w, r.h, 22, '#FFF5D6', '#8D5A2B', 5);
      drawCrispText(ctx, crate.letter, r.x + r.w * 0.5, r.y + r.h * 0.52, {
        size: 56,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#B54836',
      });
    });

    // Flying auto-loaded crates
    for (const fc of this.flyingCrates) {
      const x = fc.startX + (fc.targetX - fc.startX) * fc.t;
      const y = fc.startY + (fc.targetY - fc.startY) * fc.t - Math.sin(fc.t * Math.PI) * 110;
      drawRoundedCard(ctx, x - 56, y - 50, 112, 100, 20, '#FFF5D6', '#FF9F1C', 4);
      drawCrispText(ctx, fc.letter, x, y + 2, {
        size: 50,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#B54836',
      });
    }

    // Active dragged crate
    if (this.draggingCrateIdx !== null) {
      const crate = this.crates[this.draggingCrateIdx];
      if (crate) {
        drawRoundedCard(ctx, this.dragPos.x - 66, this.dragPos.y - 58, 132, 116, 22, '#FFE9A8', '#FF9F1C', 6);
        roundRectPath(ctx, this.dragPos.x - 66, this.dragPos.y - 58, 132, 116, 22);
        drawCrispText(ctx, crate.letter, this.dragPos.x, this.dragPos.y + 2, {
          size: 56,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#B54836',
        });
      }
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // Speaker button
    if (ev.x >= 336 && ev.x <= 496 && ev.y >= 88 && ev.y <= 138) {
      const p = this.currentPuzzle();
      soundEngine.playTrainWhistle();
      narration.speak(p.spokenWord, { clipId: p.clipId, priority: 'essential' });
      return;
    }

    // Next word button
    if (ev.x >= 512 && ev.x <= 674 && ev.y >= 88 && ev.y <= 138) {
      soundEngine.playPop();
      this.setupWord(this.poolCursor + 1, true);
      return;
    }

    // Tap picture card or locomotive
    if (ev.x >= 500 && ev.x <= 780 && ev.y >= 152 && ev.y <= 278) {
      const p = this.currentPuzzle();
      soundEngine.playTrainWhistle();
      narration.speak(p.spokenWord, { clipId: p.clipId, priority: 'chatter' });
      return;
    }

    if (this.trainPhase !== 'ready') return;

    // Platform letter crates
    for (let i = 0; i < this.crates.length; i++) {
      const crate = this.crates[i];
      if (crate.used) continue;
      const r = this.getCrateRect(i);
      if (ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h) {
        this.draggingCrateIdx = i;
        this.dragPos = { x: ev.x, y: ev.y };
        this.dragStart = { x: ev.x, y: ev.y };
        soundEngine.playPop(1.05);
        return;
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.draggingCrateIdx !== null) {
      this.dragPos = { x: ev.x, y: ev.y };
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.draggingCrateIdx === null) return;
    const crateIdx = this.draggingCrateIdx;
    this.draggingCrateIdx = null;
    const crate = this.crates[crateIdx];
    if (!crate || crate.used || this.trainPhase !== 'ready') return;

    const p = this.currentPuzzle();
    const g = this.getCarGeometry();
    const moved = Math.hypot(ev.x - this.dragStart.x, ev.y - this.dragStart.y);

    // Drag-and-drop onto any matching empty car
    for (let i = 0; i < p.letters.length; i++) {
      const cx = g.carStartX + i * (g.carW + g.carGap) + g.carW * 0.5;
      const cy = this.trackY - g.carH * 0.5;
      if (Math.hypot(ev.x - cx, ev.y - cy) < 115) {
        if (this.snapCrateToSlot(crateIdx, i)) return;
        soundEngine.playGentleTryAgain();
        return;
      }
    }

    // Effortless 1-tap auto-load into next matching empty car!
    if (moved < 24) {
      const targetSlot = this.slots.findIndex((s, i) => s === null && p.letters[i] === crate.letter);
      if (targetSlot >= 0) {
        crate.used = true;
        const r = this.getCrateRect(crateIdx);
        this.flyingCrates.push({
          letter: crate.letter,
          slotIdx: targetSlot,
          startX: r.x + r.w * 0.5,
          startY: r.y + r.h * 0.5,
          targetX: g.carStartX + targetSlot * (g.carW + g.carGap) + g.carW * 0.5,
          targetY: this.trackY - g.carH * 0.5,
          t: 0,
        });
      } else {
        soundEngine.playGentleTryAgain();
      }
    }
  }
}
