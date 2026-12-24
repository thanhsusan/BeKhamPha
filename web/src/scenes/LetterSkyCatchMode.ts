import { GameApp, PointerEventData, fillFullBackdrop } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { VIETNAMESE_LETTERS } from '../data/vietnameseLetters';
import { generateSkyDistractors, getSkyTargetGoal } from '../data/letterWorldData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCloudAirship,
  drawCrispText,
  drawLetterParachute,
  drawRoundedCard,
  drawSmoothCloud,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';
import { drawStarPath } from '../engine/particles';

interface ParachuteItem {
  id: number;
  letterIdx: number;
  x: number;
  y: number;
  vy: number;
  color: string;
  bonusKind?: 'duck' | 'bubble';
}

const CANOPY_COLORS = ['#FF9EBB', '#72EFDD', '#A8DAFF', '#C8B6FF', '#FFBE76', '#95D5B2'];

export class LetterSkyCatchMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private getSelectedIdx: () => number;
  private onSelectIdx: (idx: number) => void;

  private parachutes: ParachuteItem[] = [];
  private nextId = 1;
  private goalCount = 3;
  private caughtCount = 0;

  private airshipX = 640;
  private airshipTargetX = 640;
  private steering = false;
  private beamTimer = 0;
  private beamTarget = { x: 640, y: 300 };
  private spawnTimer = 0;

  constructor(getSelectedIdx: () => number, onSelectIdx: (idx: number) => void) {
    this.getSelectedIdx = getSelectedIdx;
    this.onSelectIdx = onSelectIdx;
  }

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    this.setupRound(this.getSelectedIdx(), speakIntro);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.setupRound(this.getSelectedIdx(), false);
  }

  exit(): void {
    this.steering = false;
    this.parachutes = [];
  }

  getRepeatInstruction(): string {
    const idx = this.getSelectedIdx();
    const entry = VIETNAMESE_LETTERS[idx];
    if (this.level === 3) {
      return `Chữ đầu tiên của từ ${entry.word} là chữ gì nhỉ? Bắt dù ngay nha!`;
    }
    return `Điều khiển khinh khí cầu bắt đủ ${this.goalCount} dù ${entry.spokenName} nha!`;
  }

  private setupRound(targetIdx: number, speakIntro = false): void {
    const safeIdx = ((targetIdx % VIETNAMESE_LETTERS.length) + VIETNAMESE_LETTERS.length) % VIETNAMESE_LETTERS.length;
    this.onSelectIdx(safeIdx);
    this.goalCount = getSkyTargetGoal(this.level);
    this.caughtCount = 0;
    this.parachutes = [];
    this.spawnTimer = 0.2;

    // Seed initial parachutes immediately so the sky looks lively!
    const distractors = generateSkyDistractors(safeIdx, this.level, 3);
    const seedLetters = [safeIdx, distractors[0], safeIdx, distractors[1], distractors[2]];
    seedLetters.forEach((lIdx, i) => {
      this.parachutes.push({
        id: this.nextId++,
        letterIdx: lIdx,
        x: 180 + i * 220,
        y: 190 + (i % 3) * 90,
        vy: 42 + (i % 2) * 14 + this.level * 5,
        color: CANOPY_COLORS[i % CANOPY_COLORS.length],
      });
    });

    if (speakIntro) {
      const entry = VIETNAMESE_LETTERS[safeIdx];
      narration.speak(
        this.level === 3
          ? `Tìm chữ đầu của ${entry.word} nha!`
          : `Bắt dù ${entry.spokenName} cùng khinh khí cầu nha!`,
        { clipId: `letter_${safeIdx}`, priority: 'intro' }
      );
    }
  }

  private catchParachute(p: ParachuteItem): void {
    const targetIdx = this.getSelectedIdx();
    this.airshipTargetX = Math.max(170, Math.min(1110, p.x));
    this.beamTarget = { x: p.x, y: p.y + 32 };
    this.beamTimer = 0.22;

    if (p.bonusKind === 'duck') {
      soundEngine.playSqueakDuck();
      soundEngine.playGiggle();
      this.app.particles.burstConfetti(p.x, p.y + 24, 18);
      return;
    }
    if (p.bonusKind === 'bubble') {
      soundEngine.playBubble();
      this.app.particles.burstStars(p.x, p.y + 24, 12);
      return;
    }

    if (p.letterIdx === targetIdx) {
      this.caughtCount += 1;
      soundEngine.playPop(1.22);
      this.app.particles.burstStars(p.x, p.y + 30, 14);
      const entry = VIETNAMESE_LETTERS[targetIdx];

      if (this.caughtCount >= this.goalCount) {
        store.addStars('letters', 2);
        store.recordWorldWin('letters', 1);
        soundEngine.playSuccessFanfare();
        soundEngine.playPartyHorn();
        this.app.particles.burstConfetti(640, 290, 32);
        narration.speak(`Tuyệt vời! ${entry.spokenName}. ${entry.word}!`, {
          clipId: `letter_${targetIdx}`,
          priority: 'essential',
        });
        this.setupRound((targetIdx + 1) % VIETNAMESE_LETTERS.length, false);
      } else {
        narration.speak(entry.spokenName, {
          clipId: `letter_${targetIdx}`,
          priority: 'chatter',
        });
      }
    } else {
      soundEngine.playBoing();
      const wrong = VIETNAMESE_LETTERS[p.letterIdx];
      narration.speak(wrong.spokenName, {
        clipId: `letter_${p.letterIdx}`,
        priority: 'chatter',
      });
    }
  }

  private spawnParachute(): void {
    const targetIdx = this.getSelectedIdx();
    const targetOnScreen = this.parachutes.filter((p) => !p.bonusKind && p.letterIdx === targetIdx).length;
    const roll = Math.random();
    const x = 160 + Math.random() * 960;

    if (roll < 0.14) {
      this.parachutes.push({
        id: this.nextId++,
        letterIdx: -1,
        x,
        y: 120,
        vy: 56,
        color: '#FFD166',
        bonusKind: Math.random() < 0.5 ? 'duck' : 'bubble',
      });
      return;
    }

    const pickTarget = targetOnScreen < 2 || Math.random() < 0.44;
    const letterIdx = pickTarget
      ? targetIdx
      : generateSkyDistractors(targetIdx, this.level, 3)[Math.floor(Math.random() * 3)] ??
        (targetIdx + 1) % VIETNAMESE_LETTERS.length;

    this.parachutes.push({
      id: this.nextId++,
      letterIdx,
      x,
      y: 120,
      vy: 42 + Math.random() * 18 + this.level * 6,
      color: CANOPY_COLORS[this.nextId % CANOPY_COLORS.length],
    });
  }

  update(dt: number): void {
    this.beamTimer = Math.max(0, this.beamTimer - dt);

    // Smooth airship steering
    const dx = this.airshipTargetX - this.airshipX;
    this.airshipX += dx * Math.min(1, dt * 8.5);

    // Spawn timer
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.parachutes.length < 7) {
      this.spawnTimer = 1.25 - this.level * 0.12;
      this.spawnParachute();
    }

    // Drift & airship catch detection
    for (let i = this.parachutes.length - 1; i >= 0; i--) {
      const p = this.parachutes[i];
      p.y += p.vy * dt;

      if (Math.hypot(p.x - this.airshipX, p.y + 30 - 540) < 76) {
        this.parachutes.splice(i, 1);
        this.catchParachute(p);
        continue;
      }

      if (p.y > LOGICAL_H + 80) {
        this.parachutes.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const targetIdx = this.getSelectedIdx();
    const entry = VIETNAMESE_LETTERS[targetIdx];

    // Bright sky & layered clouds
    fillFullBackdrop(ctx, '#68C5FA', '#E5F7FF');
    drawSmoothCloud(ctx, ((time * 18) % 1500) - 120, 198, 1.0);
    drawSmoothCloud(ctx, (((time * 12) + 640) % 1500) - 120, 310, 0.85);
    drawSmoothCloud(ctx, (((time * 15) + 1120) % 1500) - 120, 224, 0.92);

    // Soft pastel hills at horizon
    ctx.fillStyle = '#B7EFC5';
    ctx.beginPath();
    ctx.moveTo(-120, 650);
    ctx.quadraticCurveTo(320, 560, 740, 635);
    ctx.quadraticCurveTo(1060, 575, LOGICAL_W + 120, 655);
    ctx.lineTo(LOGICAL_W + 120, 760);
    ctx.lineTo(-120, 760);
    ctx.closePath();
    ctx.fill();

    // Floating Letter Parachutes
    for (const p of this.parachutes) {
      const lbl = p.bonusKind ? '' : VIETNAMESE_LETTERS[p.letterIdx].letter;
      drawLetterParachute(ctx, p.x, p.y, lbl, p.color, time, p.bonusKind);
    }

    // Sparkling catch beam
    if (this.beamTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.88)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.airshipX, 530);
      ctx.lineTo(this.beamTarget.x, this.beamTarget.y);
      ctx.stroke();
      ctx.restore();
    }

    // Steerable Cloud Airship
    const tilt = Math.max(-0.22, Math.min(0.22, (this.airshipTargetX - this.airshipX) * 0.002));
    drawCloudAirship(ctx, this.airshipX, 556, 1.05, time, tilt);

    // Top-center Phonics Mission Cloud (clear of Level pill x=1054!)
    drawRoundedCard(ctx, 276, 84, 728, 86, 28, '#FFFDF7', entry.color, 5);
    drawLetterArt(ctx, entry.artKey, 342, 126, 62, time);

    // Level-aware letter display (Lv3 = true phonics challenge!)
    const badgeFill = this.level === 3 ? '#FFD166' : entry.color;
    drawRoundedCard(ctx, 396, 98, 60, 58, 16, badgeFill, INK, 3);
    drawCrispText(ctx, this.level === 3 ? '?' : entry.letter, 426, 128, {
      size: 32,
      weight: 800,
      font: FONT_DISPLAY,
      color: this.level === 3 ? INK : '#FFFDF7',
    });

    drawCrispText(
      ctx,
      this.level === 3 ? `Chữ đầu của "${entry.word}"?` : `${entry.spokenName} — ${entry.word}`,
      646,
      114,
      {
        size: 22,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      }
    );

    // Progress star slots
    for (let i = 0; i < this.goalCount; i++) {
      ctx.save();
      ctx.translate(580 + i * 36, 146);
      ctx.fillStyle = i < this.caughtCount ? '#FFD166' : '#EAE4D8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      drawStarPath(ctx, 13);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Speaker hint button inside mission card
    drawRoundedCard(ctx, 848, 102, 134, 50, 16, '#5AA9E6', INK, 3);
    drawCrispText(ctx, 'Nghe Chữ', 915, 128, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    // Bottom-right "Đổi Chữ Khác" button
    drawRoundedCard(ctx, 1068, 636, 186, 56, 20, '#FFFDF7', INK, 4);
    drawCrispText(ctx, 'Đổi Chữ Khác', 1161, 665, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#7D5A38',
    });

    // Gentle control hint (right of Bibo)
    drawRoundedCard(ctx, 126, 642, 260, 44, 18, '#FFFDF7', INK, 3);
    drawCrispText(ctx, 'Chạm dù hoặc kéo tàu bay!', 256, 665, {
      size: 16,
      weight: 700,
      font: FONT_BODY,
      color: INK,
    });
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Speaker hint
    if (ev.x >= 848 && ev.x <= 982 && ev.y >= 102 && ev.y <= 152) {
      const idx = this.getSelectedIdx();
      const entry = VIETNAMESE_LETTERS[idx];
      soundEngine.playPop();
      narration.speak(`${entry.spokenName}. ${entry.word}.`, {
        clipId: `letter_${idx}`,
        priority: 'essential',
      });
      return;
    }

    // 2. Skip letter button
    if (ev.x >= 1068 && ev.x <= 1254 && ev.y >= 636 && ev.y <= 692) {
      soundEngine.playPop();
      this.setupRound((this.getSelectedIdx() + 1) % VIETNAMESE_LETTERS.length, true);
      return;
    }

    // 3. Direct tap on any parachute (effortless for 3-year-olds!)
    for (let i = this.parachutes.length - 1; i >= 0; i--) {
      const p = this.parachutes[i];
      if (Math.hypot(ev.x - p.x, ev.y - (p.y + 20)) < 68) {
        this.parachutes.splice(i, 1);
        this.catchParachute(p);
        return;
      }
    }

    // 4. Steer airship horizontally
    this.steering = true;
    this.airshipTargetX = Math.max(170, Math.min(1110, ev.x));
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.steering) {
      this.airshipTargetX = Math.max(170, Math.min(1110, ev.x));
    }
  }

  onPointerUp(_ev: PointerEventData): void {
    this.steering = false;
  }
}
