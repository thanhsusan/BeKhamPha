import {
  GameApp,
  PointerEventData,
  fillFullBackdrop,
  fillFullGround,
} from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { store } from '../state/store';
import { VIETNAMESE_LETTERS } from '../data/vietnameseLetters';
import {
  LETTER_GROUPS,
  TRACE_BUDDIES,
  TraceBuddySpec,
  findGroupForLetterIdx,
  hasVietnameseDiacritic,
} from '../data/letterWorldData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawRoundedCard,
  drawSmoothCloud,
  roundRectPath,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';
import { drawHeartPath, drawStarPath } from '../engine/particles';

interface StickerStamp {
  x: number;
  y: number;
  kind: 'star' | 'heart';
  color: string;
  size: number;
}

export class LetterTraceMode {
  private app!: GameApp;
  private getSelectedIdx: () => number;
  private onSelectIdx: (idx: number) => void;

  private activeGroupIdx = 0;
  private buddyIdx = 0;
  private strokeIdx = 0;
  private strokeProgress = 0;
  private dragging = false;
  private complete = false;
  private artBounce = 0;
  private lastNoteBucket = -1;
  private trailDots: Array<{ x: number; y: number; color: string }> = [];
  private stickers: StickerStamp[] = [];

  private readonly boardX = 124;
  private readonly boardY = 104;
  private readonly boardW = 548;
  private readonly boardH = 462;

  constructor(getSelectedIdx: () => number, onSelectIdx: (idx: number) => void) {
    this.getSelectedIdx = getSelectedIdx;
    this.onSelectIdx = onSelectIdx;
  }

  enter(app: GameApp, speakIntro = false): void {
    this.app = app;
    this.loadLetter(this.getSelectedIdx(), speakIntro);
  }

  exit(): void {
    this.dragging = false;
  }

  getRepeatInstruction(): string {
    const entry = VIETNAMESE_LETTERS[this.getSelectedIdx()];
    if (this.complete) return 'Giỏi lắm! Chạm bảng để dán sticker hoặc qua chữ mới nha!';
    return `Kéo nhân vật đi theo nét đứt để viết ${entry.spokenName} nha!`;
  }

  private loadLetter(idx: number, speakPrompt = false): void {
    const safeIdx = ((idx % VIETNAMESE_LETTERS.length) + VIETNAMESE_LETTERS.length) % VIETNAMESE_LETTERS.length;
    this.onSelectIdx(safeIdx);
    this.activeGroupIdx = findGroupForLetterIdx(safeIdx);
    this.strokeIdx = 0;
    this.strokeProgress = 0;
    this.dragging = false;
    this.complete = false;
    this.lastNoteBucket = -1;
    this.trailDots = [];
    this.stickers = [];
    this.artBounce = 20;

    if (speakPrompt) {
      const entry = VIETNAMESE_LETTERS[safeIdx];
      narration.speak(`Kéo theo nét đứt viết ${entry.spokenName} nha!`, {
        clipId: 'letters_trace_intro',
        priority: 'intro',
      });
    }
  }

  private getBuddy(): TraceBuddySpec {
    return TRACE_BUDDIES[this.buddyIdx] ?? TRACE_BUDDIES[0];
  }

  private toBoardPos(nx: number, ny: number): { x: number; y: number } {
    const padX = 86;
    const padY = 44;
    return {
      x: this.boardX + padX + nx * (this.boardW - padX * 2),
      y: this.boardY + padY + ny * (this.boardH - padY * 2),
    };
  }

  private sampleStroke(
    stroke: Array<[number, number]>,
    t: number
  ): { x: number; y: number; angle: number } {
    if (stroke.length < 2) {
      const p = this.toBoardPos(stroke[0]?.[0] ?? 0.5, stroke[0]?.[1] ?? 0.5);
      return { x: p.x, y: p.y, angle: 0 };
    }
    const clamped = Math.max(0, Math.min(1, t));
    const segCount = stroke.length - 1;
    const scaled = clamped * segCount;
    const seg = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - seg;
    const a = this.toBoardPos(stroke[seg][0], stroke[seg][1]);
    const b = this.toBoardPos(stroke[seg + 1][0], stroke[seg + 1][1]);
    return {
      x: a.x + (b.x - a.x) * localT,
      y: a.y + (b.y - a.y) * localT,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }

  private drawBuddyToken(ctx: CanvasRenderingContext2D, buddy: TraceBuddySpec, x: number, y: number, r: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = buddy.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (buddy.id === 'racer') {
      ctx.fillStyle = '#FFFDF7';
      roundRectPath(ctx, -r * 0.58, -r * 0.25, r * 1.16, r * 0.5, 6);
      ctx.fill();
      ctx.stroke();
    } else if (buddy.id === 'dino') {
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, r * 0.2);
      ctx.lineTo(0, -r * 0.52);
      ctx.lineTo(r * 0.4, r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (buddy.id === 'rocket') {
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(r * 0.36, r * 0.38);
      ctx.lineTo(-r * 0.36, r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFD166';
      drawStarPath(ctx, r * 0.58);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private advanceTracing(px: number, py: number): void {
    const entry = VIETNAMESE_LETTERS[this.getSelectedIdx()];
    const stroke = entry.strokes[this.strokeIdx];
    if (!stroke || this.complete) return;

    const buddy = this.getBuddy();
    // Look ahead from current progress for generous child-friendly magnetic snap
    let bestT = this.strokeProgress;
    let bestDist = Infinity;
    const steps = 28;
    const startT = Math.max(0, this.strokeProgress - 0.02);
    const endT = Math.min(1, this.strokeProgress + 0.32);

    for (let i = 0; i <= steps; i++) {
      const candT = startT + ((endT - startT) * i) / steps;
      const pt = this.sampleStroke(stroke, candT);
      const d = Math.hypot(px - pt.x, py - pt.y);
      if (d < bestDist) {
        bestDist = d;
        bestT = candT;
      }
    }

    if (bestDist <= 88 && bestT > this.strokeProgress) {
      this.strokeProgress = bestT;
      const pos = this.sampleStroke(stroke, this.strokeProgress);
      const col = buddy.trailColors[this.trailDots.length % buddy.trailColors.length];
      this.trailDots.push({ x: pos.x, y: pos.y, color: col });

      const bucket = Math.floor(this.strokeProgress * 6);
      if (bucket > this.lastNoteBucket) {
        this.lastNoteBucket = bucket;
        soundEngine.playMarimba(bucket % 7, 0.24);
      }

      if (this.strokeProgress >= 0.94) {
        this.strokeProgress = 1;
        soundEngine.playSnap();
        this.app.particles.burstStars(pos.x, pos.y, 10);

        if (this.strokeIdx < entry.strokes.length - 1) {
          this.strokeIdx += 1;
          this.strokeProgress = 0;
          this.lastNoteBucket = -1;
          narration.speak('Giỏi lắm! Nét tiếp theo nha!', {
            clipId: 'letters_trace_next',
            priority: 'chatter',
          });
        } else {
          this.complete = true;
          this.dragging = false;
          this.artBounce = 38;
          store.markLetterTraced(entry.letter);
          store.addStars('letters', 1);
          store.recordWorldWin('letters', 1);
          soundEngine.playSuccessFanfare();
          this.app.particles.burstConfetti(this.boardX + this.boardW * 0.5, this.boardY + this.boardH * 0.5, 30);
          narration.speak(`${entry.spokenName}. ${entry.word}.`, {
            clipId: `letter_${this.getSelectedIdx()}`,
            priority: 'essential',
          });
        }
      }
    }
  }

  update(dt: number): void {
    this.artBounce = Math.max(0, this.artBounce - dt * 80);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const idx = this.getSelectedIdx();
    const entry = VIETNAMESE_LETTERS[idx];
    const buddy = this.getBuddy();
    const tracedList = store.getState().tracedLetters;
    const isDiacritic = hasVietnameseDiacritic(entry.letter);

    // Scenic pastel garden
    fillFullBackdrop(ctx, '#D4F3FF', '#FFF6DA');
    drawSmoothCloud(ctx, 260 + Math.sin(time * 0.2) * 20, 128, 0.85);
    drawSmoothCloud(ctx, 920 + Math.cos(time * 0.2) * 24, 152, 0.78);
    fillFullGround(ctx, 578, '#8CE99A', '#40916C');

    // Left Tracing Board Slate
    drawRoundedCard(ctx, this.boardX, this.boardY, this.boardW, this.boardH, 30, '#FFFDF7', '#D99B52', 7);

    // Subtle lined paper guides
    ctx.strokeStyle = 'rgba(90, 169, 230, 0.22)';
    ctx.lineWidth = 2;
    for (const ly of [0.18, 0.5, 0.84]) {
      const py = this.toBoardPos(0.5, ly).y;
      ctx.beginPath();
      ctx.moveTo(this.boardX + 34, py);
      ctx.lineTo(this.boardX + this.boardW - 34, py);
      ctx.stroke();
    }

    // Draw all strokes (wide road bed)
    entry.strokes.forEach((stroke, sIdx) => {
      const isActive = !this.complete && sIdx === this.strokeIdx;
      const isDone = this.complete || sIdx < this.strokeIdx;
      const isAccentStroke = isDiacritic && sIdx === entry.strokes.length - 1;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      stroke.forEach(([nx, ny], pIdx) => {
        const p = this.toBoardPos(nx, ny);
        if (pIdx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });

      ctx.strokeStyle = isDone ? entry.color : isAccentStroke ? '#FFE6A3' : '#EAE4D8';
      ctx.lineWidth = isActive ? 42 : 34;
      ctx.stroke();

      if (!isDone) {
        ctx.strokeStyle = isActive ? (isAccentStroke ? '#FF9F1C' : '#5AA9E6') : '#C8C0B4';
        ctx.lineWidth = 5;
        ctx.setLineDash([12, 12]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    });

    // Colorful painted trail dots along traced path
    for (const d of this.trailDots) {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 17, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active start/buddy indicator
    if (!this.complete) {
      const activeStroke = entry.strokes[this.strokeIdx];
      if (activeStroke) {
        const pos = this.sampleStroke(activeStroke, this.strokeProgress);
        const pulse = 1 + Math.sin(time * 6) * 0.1;
        this.drawBuddyToken(ctx, buddy, pos.x, pos.y, 26 * pulse);

        // Numbered start dot if beginning of stroke
        if (this.strokeProgress < 0.12) {
          const sp = this.toBoardPos(activeStroke[0][0], activeStroke[0][1]);
          drawCrispText(ctx, `${this.strokeIdx + 1}`, sp.x, sp.y + 1, {
            size: 18,
            weight: 800,
            font: FONT_DISPLAY,
            color: INK,
          });
        }
      }
    } else {
      drawRoundedCard(ctx, this.boardX + 124, this.boardY + 14, 300, 44, 18, '#FFE9A8', '#FF9F1C', 3);
      drawCrispText(ctx, 'Chạm bảng dán Sticker!', this.boardX + this.boardW * 0.5, this.boardY + 37, {
        size: 19,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#9E611E',
      });
    }

    // Sticker stamps placed by the child!
    for (const st of this.stickers) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.fillStyle = st.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      if (st.kind === 'star') drawStarPath(ctx, st.size);
      else drawHeartPath(ctx, st.size);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Right Showcase Card (below Level pill y=78..116)
    drawRoundedCard(ctx, 700, 128, 556, 264, 28, '#FFFDF7', entry.color, 6);
    drawLetterArt(ctx, entry.artKey, 818, 224 - this.artBounce * 0.35, 112, time);
    drawCrispText(ctx, entry.letter, 1020, 194, {
      size: 62,
      weight: 800,
      font: FONT_DISPLAY,
      color: entry.color,
      outlineColor: INK,
      outlineWidth: 3,
    });
    drawCrispText(ctx, entry.word, 1020, 250, {
      size: 26,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    drawCrispText(ctx, entry.sentence, 978, 294, {
      size: 16,
      weight: 700,
      font: FONT_BODY,
      color: '#5C544E',
    });

    // Action buttons inside showcase card
    drawRoundedCard(ctx, 724, 326, 152, 48, 16, '#5AA9E6', INK, 3);
    drawCrispText(ctx, 'Nghe Chữ', 800, 351, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });
    drawRoundedCard(ctx, 892, 326, 144, 48, 16, '#FFD166', INK, 3);
    drawCrispText(ctx, 'Tô Lại', 964, 351, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    drawRoundedCard(ctx, 1052, 326, 180, 48, 16, '#52B788', INK, 3);
    drawCrispText(ctx, 'Chữ Tiếp →', 1142, 351, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    // Lower Right: 4 Tracer Buddies + Mastery Counter
    drawRoundedCard(ctx, 700, 408, 556, 158, 26, '#FFF8E8', INK, 5);
    drawCrispText(ctx, `Chọn bạn dẫn đường • Đã viết ${tracedList.length}/29 chữ`, 978, 434, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#7D5A38',
    });
    TRACE_BUDDIES.forEach((b, i) => {
      const bx = 720 + i * 132;
      const by = 456;
      const active = i === this.buddyIdx;
      drawRoundedCard(ctx, bx, by, 120, 92, 18, active ? '#FFE9A8' : '#FFFDF7', active ? '#FF9F1C' : INK, 3);
      this.drawBuddyToken(ctx, b, bx + 60, by + 36, 20);
      drawCrispText(ctx, b.label, bx + 60, by + 74, {
        size: 15,
        weight: 800,
        font: FONT_BODY,
        color: INK,
      });
    });

    // Bottom 29-Letter Quick Navigator Ribbon (clear of Bibo!)
    drawRoundedCard(ctx, 124, 586, 1132, 110, 26, '#FFFDF7', INK, 5);
    const group = LETTER_GROUPS[this.activeGroupIdx];

    drawRoundedCard(ctx, 142, 608, 128, 66, 18, '#E6D8C3', INK, 3);
    drawCrispText(ctx, '← Nhóm', 206, 642, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    drawRoundedCard(ctx, 1110, 608, 128, 66, 18, '#E6D8C3', INK, 3);
    drawCrispText(ctx, 'Nhóm →', 1174, 642, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    const cardW = 148;
    const gap = 22;
    const totalW = group.indices.length * cardW + (group.indices.length - 1) * gap;
    const startX = 690 - totalW * 0.5;
    group.indices.forEach((lIdx, i) => {
      const lEntry = VIETNAMESE_LETTERS[lIdx];
      const cx = startX + i * (cardW + gap);
      const isNow = lIdx === idx;
      const done = tracedList.includes(lEntry.letter);
      drawRoundedCard(
        ctx,
        cx,
        602,
        cardW,
        78,
        20,
        isNow ? lEntry.color : done ? '#EBFBEE' : '#F4F1EA',
        isNow ? '#FF9F1C' : done ? '#52B788' : INK,
        isNow ? 4 : 3
      );
      drawCrispText(ctx, lEntry.letter, cx + cardW * 0.5, 642, {
        size: 38,
        weight: 800,
        font: FONT_DISPLAY,
        color: isNow ? '#FFFDF7' : INK,
      });
      if (done) {
        ctx.save();
        ctx.translate(cx + cardW - 22, 622);
        ctx.fillStyle = '#FFD166';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        drawStarPath(ctx, 12);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Showcase buttons
    if (ev.x >= 724 && ev.x <= 876 && ev.y >= 326 && ev.y <= 374) {
      const idx = this.getSelectedIdx();
      const entry = VIETNAMESE_LETTERS[idx];
      soundEngine.playPop();
      narration.speak(`${entry.spokenName}. ${entry.word}.`, {
        clipId: `letter_${idx}`,
        priority: 'essential',
      });
      return;
    }
    if (ev.x >= 892 && ev.x <= 1036 && ev.y >= 326 && ev.y <= 374) {
      soundEngine.playPop();
      this.loadLetter(this.getSelectedIdx(), false);
      return;
    }
    if (ev.x >= 1052 && ev.x <= 1232 && ev.y >= 326 && ev.y <= 374) {
      soundEngine.playPop();
      this.loadLetter((this.getSelectedIdx() + 1) % VIETNAMESE_LETTERS.length, true);
      return;
    }

    // 2. Buddy picker
    for (let i = 0; i < TRACE_BUDDIES.length; i++) {
      const bx = 720 + i * 132;
      if (ev.x >= bx && ev.x <= bx + 120 && ev.y >= 456 && ev.y <= 548) {
        this.buddyIdx = i;
        soundEngine.playSnap();
        return;
      }
    }

    // 3. Bottom Navigator
    if (ev.x >= 142 && ev.x <= 270 && ev.y >= 608 && ev.y <= 674) {
      this.activeGroupIdx = (this.activeGroupIdx + LETTER_GROUPS.length - 1) % LETTER_GROUPS.length;
      soundEngine.playPop();
      this.loadLetter(LETTER_GROUPS[this.activeGroupIdx].indices[0], true);
      return;
    }
    if (ev.x >= 1110 && ev.x <= 1238 && ev.y >= 608 && ev.y <= 674) {
      this.activeGroupIdx = (this.activeGroupIdx + 1) % LETTER_GROUPS.length;
      soundEngine.playPop();
      this.loadLetter(LETTER_GROUPS[this.activeGroupIdx].indices[0], true);
      return;
    }
    const group = LETTER_GROUPS[this.activeGroupIdx];
    const cardW = 148;
    const gap = 22;
    const totalW = group.indices.length * cardW + (group.indices.length - 1) * gap;
    const startX = 690 - totalW * 0.5;
    for (let i = 0; i < group.indices.length; i++) {
      const cx = startX + i * (cardW + gap);
      if (ev.x >= cx && ev.x <= cx + cardW && ev.y >= 602 && ev.y <= 680) {
        soundEngine.playPop();
        this.loadLetter(group.indices[i], true);
        return;
      }
    }

    // 4. Board: sticker stamp if completed, else begin tracing
    if (
      ev.x >= this.boardX &&
      ev.x <= this.boardX + this.boardW &&
      ev.y >= this.boardY &&
      ev.y <= this.boardY + this.boardH
    ) {
      if (this.complete) {
        soundEngine.playPop(1.2);
        const cols = ['#FFD166', '#FF758F', '#4ECDC4', '#9B7EDE', '#6BCB77'];
        this.stickers.push({
          x: ev.x,
          y: ev.y,
          kind: this.stickers.length % 2 === 0 ? 'star' : 'heart',
          color: cols[this.stickers.length % cols.length],
          size: 16 + Math.random() * 8,
        });
        if (this.stickers.length > 24) this.stickers.shift();
      } else {
        this.dragging = true;
        this.advanceTracing(ev.x, ev.y);
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.dragging && !this.complete) {
      this.advanceTracing(ev.x, ev.y);
    }
  }

  onPointerUp(_ev: PointerEventData): void {
    this.dragging = false;
  }
}
