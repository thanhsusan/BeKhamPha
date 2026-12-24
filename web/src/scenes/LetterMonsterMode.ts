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
import { VIETNAMESE_LETTERS } from '../data/vietnameseLetters';
import {
  LETTER_GROUPS,
  findGroupForLetterIdx,
  generateMonsterRound,
} from '../data/letterWorldData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawAlphabetMonster,
  drawCrispText,
  drawLetterCookie,
  drawRoundedCard,
  drawRubberDuck,
  drawSmoothCloud,
  roundRectPath,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';
import { drawStarPath } from '../engine/particles';

interface TossedCookie {
  kind: 'letter' | 'bonus';
  letterIdx: number;
  startX: number;
  startY: number;
  t: number;
}

export class LetterMonsterMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private getSelectedIdx: () => number;
  private onSelectIdx: (idx: number) => void;
  private onGoTrace: (idx: number) => void;

  private activeGroupIdx = 0;
  private cookieIndices: number[] = [];
  private bonusKind: 'duck' | 'chili' = 'duck';
  private fedStreak = 0;
  private monsterMood: 'idle' | 'happy' | 'sour' | 'spicy' = 'idle';
  private moodTimer = 0;
  private monsterBounce = 0;
  private duckPopTimer = 0;
  private artBounce = 0;
  private roundLocked = false;

  private draggingCookie: { kind: 'letter' | 'bonus'; letterIdx: number } | null = null;
  private dragPos = { x: 0, y: 0 };
  private dragStart = { x: 0, y: 0 };
  private tossing: TossedCookie[] = [];

  private readonly monsterX = 338;
  private readonly monsterY = 356;
  private timers: number[] = [];

  constructor(
    getSelectedIdx: () => number,
    onSelectIdx: (idx: number) => void,
    onGoTrace: (idx: number) => void
  ) {
    this.getSelectedIdx = getSelectedIdx;
    this.onSelectIdx = onSelectIdx;
    this.onGoTrace = onGoTrace;
  }

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    const idx = this.getSelectedIdx();
    this.activeGroupIdx = findGroupForLetterIdx(idx);
    this.setupRound(idx, speakIntro);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.setupRound(this.getSelectedIdx(), false);
  }

  exit(): void {
    this.clearTimers();
    this.draggingCookie = null;
    this.tossing = [];
  }

  getRepeatInstruction(): string {
    const entry = VIETNAMESE_LETTERS[this.getSelectedIdx()];
    return `Cho quái vật Măm Măm ăn bánh ${entry.spokenName} nha!`;
  }

  private clearTimers(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    this.roundLocked = false;
  }

  private schedule(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  private setupRound(targetIdx: number, speakPrompt = false): void {
    this.clearTimers();
    const safeIdx = ((targetIdx % VIETNAMESE_LETTERS.length) + VIETNAMESE_LETTERS.length) % VIETNAMESE_LETTERS.length;
    this.onSelectIdx(safeIdx);
    this.activeGroupIdx = findGroupForLetterIdx(safeIdx);
    const round = generateMonsterRound(safeIdx, this.level);
    this.cookieIndices = round.cookieIndices;
    this.bonusKind = round.bonusKind;
    this.monsterMood = 'idle';
    this.moodTimer = 0;
    this.draggingCookie = null;
    this.tossing = [];
    this.artBounce = 18;

    if (speakPrompt) {
      const entry = VIETNAMESE_LETTERS[safeIdx];
      narration.speak(`Tìm bánh ${entry.spokenName} cho Măm Măm nha!`, {
        clipId: `letter_${safeIdx}`,
        priority: 'intro',
      });
    }
  }

  private getGroupPillRect(idx: number): { x: number; y: number; w: number; h: number } {
    return {
      x: 20 + idx * 127,
      y: 84,
      w: 118,
      h: 40,
    };
  }

  private getCookieSlotPos(slotIdx: number, totalSlots: number): { x: number; y: number } {
    const spacing = totalSlots >= 6 ? 162 : totalSlots === 5 ? 186 : 210;
    const startX = 688 - ((totalSlots - 1) * spacing) * 0.5;
    return {
      x: startX + slotIdx * spacing,
      y: 590,
    };
  }

  private getSpeakerRect(): { x: number; y: number; w: number; h: number } {
    return { x: 596, y: 344, w: 170, h: 56 };
  }

  private getTraceBtnRect(): { x: number; y: number; w: number; h: number } {
    return { x: 782, y: 344, w: 184, h: 56 };
  }

  private feedCookie(kind: 'letter' | 'bonus', letterIdx: number): void {
    if (this.roundLocked) return;
    const targetIdx = this.getSelectedIdx();

    if (kind === 'bonus') {
      this.monsterBounce = 34;
      if (this.bonusKind === 'duck') {
        this.monsterMood = 'happy';
        this.moodTimer = 1.6;
        this.duckPopTimer = 1.4;
        soundEngine.playSqueakDuck();
        soundEngine.playGiggle();
        this.app.particles.burstConfetti(this.monsterX, this.monsterY - 40, 20);
        narration.speak('Úi! Có chú vịt vàng trong bánh nè!', { priority: 'chatter' });
      } else {
        this.monsterMood = 'spicy';
        this.moodTimer = 1.9;
        soundEngine.playSneeze();
        this.app.particles.burstConfetti(this.monsterX, this.monsterY - 30, 24);
        narration.speak('Hắt xì! Bánh ớt cay xè luôn!', { priority: 'chatter' });
      }
      return;
    }

    if (letterIdx === targetIdx) {
      this.roundLocked = true;
      this.monsterMood = 'happy';
      this.moodTimer = 1.5;
      this.monsterBounce = 42;
      this.artBounce = 32;
      this.fedStreak += 1;

      const entry = VIETNAMESE_LETTERS[targetIdx];
      soundEngine.playChomp();
      soundEngine.playSuccessFanfare();
      this.app.particles.burstStars(this.monsterX, this.monsterY - 30, 16);
      this.app.particles.burstConfetti(760, 250, 22);

      if (this.fedStreak % 5 === 0) {
        store.addStars('letters', 2);
        store.recordWorldWin('letters', 1);
        soundEngine.playPartyHorn();
        narration.speak(`Tuyệt vời! ${entry.spokenName}! Thêm 2 ngôi sao nè!`, {
          clipId: `letter_${targetIdx}`,
          priority: 'essential',
        });
      } else {
        store.addStars('letters', 1);
        narration.speak(`${entry.spokenName}. ${entry.word}.`, {
          clipId: `letter_${targetIdx}`,
          priority: 'essential',
        });
      }

      this.schedule(() => {
        const group = LETTER_GROUPS[this.activeGroupIdx];
        const posInGroup = group.indices.indexOf(targetIdx);
        const nextIdx =
          posInGroup >= 0 && posInGroup < group.indices.length - 1
            ? group.indices[posInGroup + 1]
            : (targetIdx + 1) % VIETNAMESE_LETTERS.length;
        this.setupRound(nextIdx, false);
      }, 1150);
    } else {
      this.monsterMood = 'sour';
      this.moodTimer = 0.85;
      this.monsterBounce = 14;
      soundEngine.playBoing();
      soundEngine.playGiggle();
      const clicked = VIETNAMESE_LETTERS[letterIdx];
      narration.speak(`Đây là ${clicked.spokenName}. Tìm lại ${VIETNAMESE_LETTERS[targetIdx].spokenName} nha!`, {
        clipId: `letter_${letterIdx}`,
        priority: 'chatter',
      });
    }
  }

  update(dt: number): void {
    this.monsterBounce = Math.max(0, this.monsterBounce - dt * 95);
    this.artBounce = Math.max(0, this.artBounce - dt * 75);
    this.duckPopTimer = Math.max(0, this.duckPopTimer - dt);

    if (this.moodTimer > 0) {
      this.moodTimer = Math.max(0, this.moodTimer - dt);
      if (this.moodTimer === 0) {
        this.monsterMood = 'idle';
      }
    }

    for (let i = this.tossing.length - 1; i >= 0; i--) {
      const c = this.tossing[i];
      c.t += dt * 3.1;
      if (c.t >= 1) {
        this.tossing.splice(i, 1);
        this.feedCookie(c.kind, c.letterIdx);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const targetIdx = this.getSelectedIdx();
    const entry = VIETNAMESE_LETTERS[targetIdx];

    // Pastel candy-bakery sky & meadow
    fillFullBackdrop(ctx, '#FFDDE8', '#FFF8DC');
    drawSmoothCloud(ctx, 210 + Math.sin(time * 0.25) * 24, 178, 0.88);
    drawSmoothCloud(ctx, 880 + Math.cos(time * 0.22) * 26, 152, 0.82);

    // Distant mint hill
    ctx.fillStyle = '#B7EFC5';
    ctx.beginPath();
    ctx.moveTo(-120, 500);
    ctx.quadraticCurveTo(320, 390, 740, 465);
    ctx.quadraticCurveTo(1060, 415, LOGICAL_W + 120, 490);
    ctx.lineTo(LOGICAL_W + 120, 760);
    ctx.lineTo(-120, 760);
    ctx.closePath();
    ctx.fill();

    // Lollipop bakery trees in background
    for (const [tx, ty, col] of [
      [110, 430, '#FF9EBB'],
      [536, 446, '#FFD166'],
      [1210, 442, '#72EFDD'],
    ] as const) {
      ctx.fillStyle = '#D99B52';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.fillRect(tx - 8, ty - 20, 16, 68);
      ctx.strokeRect(tx - 8, ty - 20, 16, 68);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(tx, ty - 34, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(tx - 10, ty - 46, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    fillFullGround(ctx, 476, '#8CE99A', '#40916C');

    // 8 Letter-Family Group Pills (left of Level pill x=1054)
    LETTER_GROUPS.forEach((g, idx) => {
      const r = this.getGroupPillRect(idx);
      const active = idx === this.activeGroupIdx;
      drawRoundedCard(
        ctx,
        r.x,
        r.y,
        r.w,
        r.h,
        14,
        active ? '#FFD166' : '#FFFDF7',
        active ? '#E09F3E' : INK,
        active ? 4 : 2
      );
      drawCrispText(ctx, g.label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 1, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Dynamic monster eye tracking & mouth anticipation
    let lookX = 0.2;
    let lookY = 0.2;
    let mouthOpen = 0.25;
    if (this.draggingCookie) {
      const dx = this.dragPos.x - this.monsterX;
      const dy = this.dragPos.y - this.monsterY;
      const d = Math.hypot(dx, dy);
      lookX = dx / Math.max(80, d);
      lookY = dy / Math.max(80, d);
      mouthOpen = Math.max(0.2, Math.min(1, 1 - (d - 60) / 360));
    } else if (this.tossing.length > 0 || this.monsterMood === 'happy') {
      mouthOpen = 0.92;
    }

    drawAlphabetMonster(
      ctx,
      this.monsterX,
      this.monsterY - this.monsterBounce,
      1.32,
      time,
      {
        mouthOpen,
        mood: this.monsterMood,
        lookX,
        lookY,
      }
    );

    drawRoundedCard(ctx, this.monsterX - 118, 466, 236, 36, 16, '#FFFDF7', INK, 3);
    drawCrispText(ctx, 'Măm Măm Đói Bụng!', this.monsterX, 485, {
      size: 17,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#7B2CBF',
    });

    // Popping rubber duck surprise!
    if (this.duckPopTimer > 0) {
      const p = 1 - this.duckPopTimer / 1.4;
      const dy = this.monsterY - 96 - Math.sin(p * Math.PI) * 120;
      drawRubberDuck(ctx, this.monsterX + p * 85, dy, 0.95, Math.sin(time * 12) * 0.14);
    }

    // Craving Target Letter & Picture Card (center-right)
    drawRoundedCard(ctx, 574, 146, 412, 278, 28, '#FFFDF7', entry.color, 6);

    // Big target letter badge
    drawRoundedCard(ctx, 598, 168, 152, 152, 26, entry.color, INK, 4);
    drawCrispText(ctx, entry.letter, 674, 248, {
      size: 86,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
      outlineColor: INK,
      outlineWidth: 5,
    });

    // Illustrated word picture
    drawLetterArt(ctx, entry.artKey, 874, 224 - this.artBounce * 0.4, 96, time);
    drawCrispText(ctx, entry.word, 874, 304, {
      size: 24,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    const spk = this.getSpeakerRect();
    drawRoundedCard(ctx, spk.x, spk.y, spk.w, spk.h, 18, '#5AA9E6', INK, 4);
    drawCrispText(ctx, 'Nghe Chữ', spk.x + spk.w * 0.5, spk.y + 29, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    const tr = this.getTraceBtnRect();
    drawRoundedCard(ctx, tr.x, tr.y, tr.w, tr.h, 18, '#52B788', INK, 4);
    drawCrispText(ctx, 'Tập Viết!', tr.x + tr.w * 0.5, tr.y + 29, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    // Right Cookie Party Meter (below Level pill y=78..116)
    drawRoundedCard(ctx, 1012, 146, 244, 278, 26, '#FFF8E8', INK, 5);
    drawCrispText(ctx, 'Tiệc Bánh Sao', 1134, 182, {
      size: 21,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#C97B1A',
    });
    const filled = this.fedStreak % 5;
    for (let i = 0; i < 5; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const sx = row === 0 ? 1076 + col * 58 : 1104 + col * 58;
      const sy = 248 + row * 60;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = i < filled ? '#FFD166' : '#E8E2D5';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      drawStarPath(ctx, 22);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawCrispText(ctx, `Đã ăn: ${this.fedStreak} bánh`, 1134, 384, {
      size: 18,
      weight: 700,
      font: FONT_BODY,
      color: INK,
    });

    // Bottom Bakery Conveyor Tray (clear of Bibo x<104, y>622)
    drawRoundedCard(ctx, 120, 492, 1138, 200, 30, '#FFF5DE', '#C98E4B', 6);
    drawCrispText(ctx, 'Chạm hoặc kéo bánh vào miệng Măm Măm!', 689, 518, {
      size: 18,
      weight: 700,
      font: FONT_BODY,
      color: '#8D5A2B',
    });

    const totalSlots = this.cookieIndices.length + 1; // +1 surprise cookie
    this.cookieIndices.forEach((lIdx, sIdx) => {
      const p = this.getCookieSlotPos(sIdx, totalSlots);
      const lEntry = VIETNAMESE_LETTERS[lIdx];
      const bob = Math.sin(time * 3.2 + sIdx) * 4;
      drawLetterCookie(ctx, p.x, p.y + bob, 56, lEntry.letter, lEntry.color, false);
    });

    // Surprise bonus cookie on right!
    const bp = this.getCookieSlotPos(totalSlots - 1, totalSlots);
    const bBob = Math.sin(time * 4.2 + 2) * 5;
    drawLetterCookie(
      ctx,
      bp.x,
      bp.y + bBob,
      54,
      '?',
      this.bonusKind === 'duck' ? '#FFD166' : '#EF476F',
      true
    );
    drawCrispText(
      ctx,
      this.bonusKind === 'duck' ? 'Bánh Vịt' : 'Bánh Cay',
      bp.x,
      bp.y + 68,
      {
        size: 14,
        weight: 800,
        font: FONT_BODY,
        color: this.bonusKind === 'duck' ? '#C97B1A' : '#D90429',
      }
    );

    // Tossed cookies arcing into monster's mouth
    for (const c of this.tossing) {
      const x = c.startX + (this.monsterX - c.startX) * c.t;
      const y = c.startY + (this.monsterY + 12 - c.startY) * c.t - Math.sin(c.t * Math.PI) * 140;
      const label = c.kind === 'bonus' ? '?' : VIETNAMESE_LETTERS[c.letterIdx].letter;
      const color = c.kind === 'bonus' ? '#FFD166' : VIETNAMESE_LETTERS[c.letterIdx].color;
      drawLetterCookie(ctx, x, y, 52, label, color, true);
    }

    // Active dragged cookie
    if (this.draggingCookie) {
      const label =
        this.draggingCookie.kind === 'bonus'
          ? '?'
          : VIETNAMESE_LETTERS[this.draggingCookie.letterIdx].letter;
      const color =
        this.draggingCookie.kind === 'bonus'
          ? '#FFD166'
          : VIETNAMESE_LETTERS[this.draggingCookie.letterIdx].color;
      drawLetterCookie(ctx, this.dragPos.x, this.dragPos.y, 62, label, color, true);
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Group selector pills
    for (let i = 0; i < LETTER_GROUPS.length; i++) {
      const r = this.getGroupPillRect(i);
      if (ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h) {
        soundEngine.playPop();
        this.activeGroupIdx = i;
        this.setupRound(LETTER_GROUPS[i].indices[0], true);
        return;
      }
    }

    // 2. Speaker button
    const spk = this.getSpeakerRect();
    if (ev.x >= spk.x && ev.x <= spk.x + spk.w && ev.y >= spk.y && ev.y <= spk.y + spk.h) {
      const idx = this.getSelectedIdx();
      const entry = VIETNAMESE_LETTERS[idx];
      soundEngine.playPop();
      narration.speak(`${entry.spokenName}. ${entry.word}.`, {
        clipId: `letter_${idx}`,
        priority: 'essential',
      });
      return;
    }

    // 3. Go Trace button
    const tr = this.getTraceBtnRect();
    if (ev.x >= tr.x && ev.x <= tr.x + tr.w && ev.y >= tr.y && ev.y <= tr.y + tr.h) {
      soundEngine.playPop();
      this.onGoTrace(this.getSelectedIdx());
      return;
    }

    // 4. Cookies (drag OR 1-tap toss)
    if (!this.roundLocked) {
      const totalSlots = this.cookieIndices.length + 1;
      for (let i = 0; i < this.cookieIndices.length; i++) {
        const p = this.getCookieSlotPos(i, totalSlots);
        if (Math.hypot(ev.x - p.x, ev.y - p.y) <= 68) {
          this.draggingCookie = { kind: 'letter', letterIdx: this.cookieIndices[i] };
          this.dragPos = { x: ev.x, y: ev.y };
          this.dragStart = { x: ev.x, y: ev.y };
          soundEngine.playPop(1.05);
          return;
        }
      }
      const bp = this.getCookieSlotPos(totalSlots - 1, totalSlots);
      if (Math.hypot(ev.x - bp.x, ev.y - bp.y) <= 68) {
        this.draggingCookie = { kind: 'bonus', letterIdx: -1 };
        this.dragPos = { x: ev.x, y: ev.y };
        this.dragStart = { x: ev.x, y: ev.y };
        soundEngine.playPop(1.15);
        return;
      }
    }

    // 5. Tickle monster!
    if (Math.hypot(ev.x - this.monsterX, ev.y - this.monsterY) < 120) {
      this.monsterBounce = 28;
      this.monsterMood = 'happy';
      this.moodTimer = 0.8;
      soundEngine.playGiggle();
      return;
    }

    // 6. Tap picture card
    if (ev.x >= 574 && ev.x <= 986 && ev.y >= 146 && ev.y <= 336) {
      const idx = this.getSelectedIdx();
      const entry = VIETNAMESE_LETTERS[idx];
      this.artBounce = 24;
      soundEngine.playPop();
      narration.speak(`${entry.spokenName}. ${entry.word}.`, {
        clipId: `letter_${idx}`,
        priority: 'chatter',
      });
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.draggingCookie) {
      this.dragPos = { x: ev.x, y: ev.y };
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (!this.draggingCookie) return;
    const cookie = this.draggingCookie;
    this.draggingCookie = null;

    const moved = Math.hypot(ev.x - this.dragStart.x, ev.y - this.dragStart.y);
    const nearMouth = Math.hypot(ev.x - this.monsterX, ev.y - this.monsterY) < 175;
    if (nearMouth) {
      this.feedCookie(cookie.kind, cookie.letterIdx);
    } else if (moved < 24) {
      this.tossing.push({
        kind: cookie.kind,
        letterIdx: cookie.letterIdx,
        startX: ev.x,
        startY: ev.y,
        t: 0,
      });
    }
  }
}
