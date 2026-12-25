import { GameApp, PointerEventData } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { VIETNAMESE_LETTERS } from '../data/vietnameseLetters';
import { BONDING_CARDS } from '../data/familyData';
import {
  AddSubTask,
  CountTask,
  generateAddSubTask,
  generateCountTask,
  numberToVi,
} from '../data/mathLogicData';
import {
  CourseSpec,
  MissionKind,
  getMissionStarWorld,
} from './makerCatalog';
import { drawSprite } from '../assets/spriteLoader';
import { drawHeartPath, drawStarPath } from '../engine/particles';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawIconPlay,
  drawIconSpeaker,
  drawIconWrench,
  drawRoundedCard,
  roundRectPath,
} from '../graphics/uiKit';

type ShapeType = 'circle' | 'square' | 'triangle' | 'rect';

const SHAPE_META: Record<ShapeType, { label: string; color: string }> = {
  circle: { label: 'Tròn', color: '#FF6B6B' },
  square: { label: 'Vuông', color: '#5AA9E6' },
  triangle: { label: 'Tam giác', color: '#FFD166' },
  rect: { label: 'Chữ nhật', color: '#6BCB77' },
};

const DIACRITIC_TWINS: Record<string, string[]> = {
  A: ['Ă', 'Â'],
  Ă: ['A', 'Â'],
  Â: ['A', 'Ă'],
  D: ['Đ'],
  Đ: ['D'],
  E: ['Ê'],
  Ê: ['E'],
  O: ['Ô', 'Ơ'],
  Ô: ['O', 'Ơ'],
  Ơ: ['O', 'Ô'],
  U: ['Ư'],
  Ư: ['U'],
};

const SPEAKER_X = 1096;
const SPEAKER_Y = 172;

export class MissionOverlay {
  private mode: 'closed' | 'mission' | 'victory' = 'closed';
  private kind: MissionKind = 'letter_gate';
  private level: DifficultyLevel = 1;
  private course!: CourseSpec;
  private app!: GameApp;
  private doneDelay = 0;
  private finished = false;
  private onMissionCleared: () => void;
  private onBackToWorkshop: () => void;
  private onNextCourse: () => void;

  // letter_gate
  private targetIdx = 0;
  private letterChoices: number[] = [];

  // shape_bridge
  private shapeSlots: Array<{ shape: ShapeType; filled: boolean }> = [];
  private shapeChoices: ShapeType[] = ['circle', 'square', 'triangle', 'rect'];
  private dragShape: { shape: ShapeType; x: number; y: number } | null = null;

  // math_delivery
  private countTask: CountTask | null = null;
  private addSubTask: AddSubTask | null = null;
  private countedSet = new Set<number>();
  private poppedSet = new Set<number>();
  private itemBounces: number[] = [];

  // victory bonding
  private bondingIdx = 0;
  private bondingDone = false;

  constructor(callbacks: {
    onMissionCleared: () => void;
    onBackToWorkshop: () => void;
    onNextCourse: () => void;
  }) {
    this.onMissionCleared = callbacks.onMissionCleared;
    this.onBackToWorkshop = callbacks.onBackToWorkshop;
    this.onNextCourse = callbacks.onNextCourse;
  }

  isOpen(): boolean {
    return this.mode !== 'closed';
  }

  isVictory(): boolean {
    return this.mode === 'victory';
  }

  close(): void {
    this.mode = 'closed';
    this.dragShape = null;
  }

  openMission(course: CourseSpec, level: DifficultyLevel, app: GameApp): void {
    this.course = course;
    this.kind = course.missionKind;
    this.level = level;
    this.app = app;
    this.mode = 'mission';
    this.finished = false;
    this.doneDelay = 0;
    this.dragShape = null;

    if (this.kind === 'letter_gate') {
      this.setupLetterGate();
      narration.speak('Cổng chữ cái đang khóa! Tìm đúng chữ cái giống hình để mở cổng nha!', {
        clipId: 'maker_q_letter',
        priority: 'intro',
      });
    } else if (this.kind === 'shape_bridge') {
      this.setupShapeBridge();
      narration.speak('Cầu gỗ bị thiếu mảnh! Chọn đúng hình khối lắp vô cho xe qua nha!', {
        clipId: 'maker_q_shape',
        priority: 'intro',
      });
    } else {
      this.setupMathDelivery();
      narration.speak('Chú Gấu cần đủ đồ ăn nè! Chạm đếm rồi chọn đúng con số nha!', {
        clipId: 'maker_q_math',
        priority: 'intro',
      });
    }
  }

  openVictory(course: CourseSpec, deliveriesCount: number, app: GameApp): void {
    this.course = course;
    this.app = app;
    this.mode = 'victory';
    this.finished = false;
    this.bondingDone = false;
    this.bondingIdx = deliveriesCount % BONDING_CARDS.length;
    app.particles.burstConfetti(640, 250, 40);
    soundEngine.playPartyHorn();
    narration.speak('Hoan hô! Cư dân cảm ơn kỹ sư tí hon giỏi quá trời!', {
      clipId: 'maker_mission_done',
      priority: 'intro',
    });
  }

  getRepeatInfo(): { text: string; clipId?: string } {
    if (this.mode === 'victory') {
      return {
        text: BONDING_CARDS[this.bondingIdx].prompt,
        clipId: `bonding_${this.bondingIdx}`,
      };
    }
    if (this.kind === 'letter_gate') {
      const e = VIETNAMESE_LETTERS[this.targetIdx];
      return { text: `Tìm chữ ${e.spokenName} nha con!`, clipId: `letter_${this.targetIdx}` };
    }
    if (this.kind === 'shape_bridge') {
      return { text: 'Cầu gỗ bị thiếu mảnh! Chọn đúng hình khối lắp vô cho xe qua nha!', clipId: 'maker_q_shape' };
    }
    return { text: 'Chú Gấu cần đủ đồ ăn nè! Chạm đếm rồi chọn đúng con số nha!', clipId: 'maker_q_math' };
  }

  private setupLetterGate(): void {
    const idx = Math.floor(Math.random() * VIETNAMESE_LETTERS.length);
    this.targetIdx = idx;
    const need = this.level === 1 ? 3 : this.level === 2 ? 4 : 5;
    const set: number[] = [idx];
    if (this.level >= 2) {
      const twins = DIACRITIC_TWINS[VIETNAMESE_LETTERS[idx].letter] ?? [];
      for (const tw of twins) {
        if (set.length >= need) break;
        const ti = VIETNAMESE_LETTERS.findIndex((e) => e.letter === tw);
        if (ti >= 0 && !set.includes(ti)) set.push(ti);
      }
    }
    let cursor = (idx * 7 + 3) % VIETNAMESE_LETTERS.length;
    let guard = 0;
    while (set.length < need && guard++ < 80) {
      if (!set.includes(cursor)) set.push(cursor);
      cursor = (cursor + 5) % VIETNAMESE_LETTERS.length;
    }
    for (let i = set.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [set[i], set[j]] = [set[j], set[i]];
    }
    this.letterChoices = set;
  }

  private setupShapeBridge(): void {
    const pool: ShapeType[] = ['circle', 'square', 'triangle', 'rect'];
    const count = this.level === 1 ? 2 : this.level === 2 ? 3 : 4;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    this.shapeSlots = shuffled.slice(0, count).map((s) => ({ shape: s, filled: false }));
    this.shapeChoices = [...pool].sort(() => Math.random() - 0.5);
  }

  private setupMathDelivery(): void {
    const age = store.getState().ageGroup;
    this.countedSet.clear();
    this.poppedSet.clear();
    if (this.level === 1) {
      this.countTask = generateCountTask(age, 1);
      this.addSubTask = null;
      this.itemBounces = new Array(this.countTask.count).fill(0);
    } else {
      this.countTask = null;
      this.addSubTask = generateAddSubTask(age, this.level);
      const total = this.addSubTask.op === '+' ? this.addSubTask.a + this.addSubTask.b : this.addSubTask.a;
      this.itemBounces = new Array(total).fill(0);
    }
  }

  update(dt: number): void {
    if (this.mode !== 'mission') return;
    for (let i = 0; i < this.itemBounces.length; i++) {
      if (this.itemBounces[i] > 0) this.itemBounces[i] = Math.max(0, this.itemBounces[i] - dt * 3.5);
    }
    if (this.finished) {
      this.doneDelay -= dt;
      if (this.doneDelay <= 0) {
        this.mode = 'closed';
        this.onMissionCleared();
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.mode === 'closed') return;

    ctx.save();
    ctx.fillStyle = 'rgba(28, 34, 48, 0.42)';
    ctx.fillRect(-160, -100, 1600, 920);
    ctx.restore();

    drawRoundedCard(ctx, 118, 136, 1044, 540, 32, '#FFF9EE', INK, 8);

    // Speaker replay button
    drawRoundedCard(ctx, SPEAKER_X - 28, SPEAKER_Y - 28, 56, 56, 18, '#FFE066', INK, 4);
    drawIconSpeaker(ctx, SPEAKER_X, SPEAKER_Y, 26, INK);

    if (this.mode === 'victory') {
      this.renderVictory(ctx, time);
      return;
    }

    if (this.kind === 'letter_gate') this.renderLetterGate(ctx, time);
    else if (this.kind === 'shape_bridge') this.renderShapeBridge(ctx, time);
    else this.renderMathDelivery(ctx, time);

    if (this.dragShape) {
      this.drawShapePiece(ctx, this.dragShape.shape, this.dragShape.x, this.dragShape.y, 44, true);
    }
  }

  private renderLetterGate(ctx: CanvasRenderingContext2D, time: number): void {
    const entry = VIETNAMESE_LETTERS[this.targetIdx];
    drawCrispText(ctx, 'CỔNG CHỮ CÁI VIỆT', 640, 174, {
      size: 26,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    // Target badge card
    drawRoundedCard(ctx, 370, 214, 540, 232, 28, '#FFF2C6', '#FF9F1C', 5);
    drawSprite(ctx, 'char_villager_cat', 456, 330 + Math.sin(time * 3) * 4, 132);
    drawCrispText(ctx, entry.letter, 690, 304, {
      size: 112,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });
    drawCrispText(ctx, `${entry.spokenName} — ${entry.word}`, 690, 404, {
      size: 22,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Big letter tiles
    const n = this.letterChoices.length;
    const gap = 26;
    const w = n >= 5 ? 142 : 162;
    const startX = 640 - (n * w + (n - 1) * gap) * 0.5;
    this.letterChoices.forEach((lIdx, i) => {
      const e = VIETNAMESE_LETTERS[lIdx];
      const bx = startX + i * (w + gap);
      drawRoundedCard(ctx, bx, 496, w, 140, 26, '#FFFDF7', e.color, 6);
      drawCrispText(ctx, e.letter, bx + w * 0.5, 568, {
        size: 68,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private renderShapeBridge(ctx: CanvasRenderingContext2D, time: number): void {
    drawCrispText(ctx, 'SỬA CẦU GỖ HÌNH KHỐI', 640, 174, {
      size: 26,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#2A6F97',
    });

    // Bridge deck backdrop
    drawRoundedCard(ctx, 168, 224, 944, 232, 26, '#E8F4FF', '#5AA9E6', 4);
    ctx.save();
    ctx.fillStyle = '#B9834E';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, 190, 326, 900, 96, 16);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const n = this.shapeSlots.length;
    const gap = 58;
    const startX = 640 - ((n - 1) * (108 + gap)) * 0.5;
    this.shapeSlots.forEach((slot, i) => {
      const cx = startX + i * (108 + gap);
      const cy = 374;
      if (slot.filled) {
        this.drawShapePiece(ctx, slot.shape, cx, cy, 42, true);
      } else {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#FFF5D6';
        ctx.strokeStyle = '#FF9F1C';
        ctx.setLineDash([7, 6]);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        this.drawShapePiece(ctx, slot.shape, cx, cy, 34, false);
      }
    });

    // Bottom draggable/tappable shape wooden pieces
    drawCrispText(ctx, 'Chạm hoặc kéo hình gỗ lắp vào ô trống nha!', 640, 480, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#6C5D52',
    });
    const cw = 180;
    const cgap = 34;
    const csx = 640 - (4 * cw + 3 * cgap) * 0.5;
    this.shapeChoices.forEach((sh, i) => {
      const bx = csx + i * (cw + cgap);
      drawRoundedCard(ctx, bx, 508, cw, 136, 24, '#FFFDF7', SHAPE_META[sh].color, 5);
      this.drawShapePiece(ctx, sh, bx + cw * 0.5, 560 + Math.sin(time * 3 + i) * 2, 34, true);
      drawCrispText(ctx, SHAPE_META[sh].label, bx + cw * 0.5, 622, {
        size: 17,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private drawShapePiece(
    ctx: CanvasRenderingContext2D,
    shape: ShapeType,
    cx: number,
    cy: number,
    r: number,
    solid: boolean
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = solid ? SHAPE_META[shape].color : 'rgba(59,47,39,0.18)';
    ctx.strokeStyle = solid ? INK : '#8B7968';
    ctx.lineWidth = solid ? 3.2 : 2.6;
    ctx.lineJoin = 'round';
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (shape === 'square') {
      roundRectPath(ctx, -r * 0.88, -r * 0.88, r * 1.76, r * 1.76, 10);
      ctx.fill();
      ctx.stroke();
    } else if (shape === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.lineTo(r * 0.98, r * 0.82);
      ctx.lineTo(-r * 0.98, r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      roundRectPath(ctx, -r * 1.18, -r * 0.68, r * 2.36, r * 1.36, 10);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderMathDelivery(ctx: CanvasRenderingContext2D, time: number): void {
    drawCrispText(ctx, 'ĐẾM SỐ GIAO HÀNG CHO CHÚ GẤU', 640, 174, {
      size: 26,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    drawRoundedCard(ctx, 168, 212, 944, 276, 26, '#FFF4DA', '#FFB703', 4);
    drawSprite(ctx, 'char_villager_bear', 246, 366, 128);

    if (this.countTask) {
      const n = this.countTask.count;
      const cols = Math.min(5, n);
      const rows = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const rowCnt = r === rows - 1 ? n - r * cols : cols;
        const ix = 690 - ((rowCnt - 1) * 58) + c * 116;
        const iy = rows === 1 ? 350 : 302 + r * 98;
        const b = Math.sin((this.itemBounces[i] ?? 0) * Math.PI) * 18;
        ctx.save();
        ctx.translate(ix, iy - b);
        drawStarPath(ctx, 32);
        ctx.fillStyle = this.countedSet.has(i) ? '#FFD166' : '#FFE7A3';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
        if (this.countedSet.has(i)) {
          drawRoundedCard(ctx, ix + 14, iy - 44 - b, 30, 30, 15, '#FF595E', INK, 0);
          drawCrispText(ctx, String(i + 1), ix + 29, iy - 28 - b, {
            size: 16,
            weight: 800,
            font: FONT_DISPLAY,
            color: '#FFFDF7',
          });
        }
      }
      this.renderNumberChoices(ctx, this.countTask.options);
    } else if (this.addSubTask) {
      const t = this.addSubTask;
      const eq = t.op === '+' ? `${t.a}  +  ${t.b}  =  ?` : `${t.a}  -  ${t.b}  =  ?`;
      drawCrispText(ctx, eq, 690, 256, { size: 44, weight: 800, font: FONT_DISPLAY, color: '#B54836' });
      const total = t.op === '+' ? t.a + t.b : t.a;
      const cols = Math.min(6, total);
      for (let i = 0; i < total; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const ix = 690 - ((Math.min(cols, total) - 1) * 48) + c * 96;
        const iy = 338 + r * 78;
        const popped = t.op === '-' && this.poppedSet.has(i);
        ctx.save();
        ctx.globalAlpha = popped ? 0.25 : 1;
        ctx.fillStyle = i < t.a ? '#FF6B6B' : '#5AA9E6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ix, iy + Math.sin(time * 3 + i) * 3, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      this.renderNumberChoices(ctx, t.options);
    }
  }

  private renderNumberChoices(ctx: CanvasRenderingContext2D, opts: number[]): void {
    const gap = 36;
    const w = 154;
    const startX = 640 - (opts.length * w + (opts.length - 1) * gap) * 0.5;
    opts.forEach((v, i) => {
      const bx = startX + i * (w + gap);
      drawRoundedCard(ctx, bx, 520, w, 118, 26, '#FFFDF7', '#5AA9E6', 6);
      drawCrispText(ctx, String(v), bx + w * 0.5, 580, {
        size: 58,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#2A6F97',
      });
    });
  }

  private renderVictory(ctx: CanvasRenderingContext2D, time: number): void {
    drawCrispText(ctx, `${this.course.residentName.toUpperCase()} CẢM ƠN CON!`, 640, 178, {
      size: 32,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    drawSprite(ctx, this.course.residentSprite, 280, 396 + Math.sin(time * 4) * 6, 170);
    drawSprite(ctx, 'char_dino', 1000, 398 + Math.sin(time * 4 + 1) * 6, 150);

    // 3 Stars
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(550 + i * 90, 246 + Math.sin(time * 5 + i) * 5);
      drawStarPath(ctx, i === 1 ? 34 : 26);
      ctx.fillStyle = '#FFD166';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Bonding card with Ba Má
    const card = BONDING_CARDS[this.bondingIdx];
    drawRoundedCard(ctx, 376, 304, 528, 176, 26, '#FFF2F5', '#FF758F', 5);
    drawCrispText(ctx, `♥ ${card.title.toUpperCase()}`, 640, 338, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#D64161',
    });
    this.drawWrappedText(ctx, store.formatPrompt(card.prompt), 640, 384, 480, 24);

    if (!this.bondingDone) {
      drawRoundedCard(ctx, 490, 424, 300, 44, 20, '#FF758F', INK, 3);
      ctx.save();
      ctx.translate(526, 446);
      drawHeartPath(ctx, 12);
      ctx.fillStyle = '#FFFDF7';
      ctx.fill();
      ctx.restore();
      drawCrispText(ctx, 'Con làm rồi với Ba Má!', 652, 447, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
      });
    } else {
      drawCrispText(ctx, 'Yêu thương quá trời! +2 ★', 640, 446, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#2A9D8F',
      });
    }

    // Bottom CTAs: Back to Workshop / Next Course
    drawRoundedCard(ctx, 270, 528, 334, 92, 26, '#FFE599', INK, 6);
    drawIconWrench(ctx, 330, 574, 36, INK);
    drawCrispText(ctx, 'VỀ XƯỞNG CHẾ TIẾP', 462, 575, {
      size: 21,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    drawRoundedCard(ctx, 676, 528, 334, 92, 26, '#6BCB77', INK, 6);
    drawIconPlay(ctx, 738, 574, 32, '#FFFDF7');
    drawCrispText(ctx, 'ĐI ĐỊA HÌNH KHÁC', 868, 575, {
      size: 21,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
      outlineColor: INK,
      outlineWidth: 3.5,
    });
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    startY: number,
    maxW: number,
    lineH: number
  ): void {
    ctx.save();
    ctx.font = `700 16px ${FONT_BODY}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, cx, startY + i * lineH));
    ctx.restore();
  }

  onPointerDown(ev: PointerEventData): boolean {
    if (this.mode === 'closed') return false;

    if (Math.hypot(ev.x - SPEAKER_X, ev.y - SPEAKER_Y) <= 34) {
      const info = this.getRepeatInfo();
      soundEngine.playPop(1.2);
      narration.speak(info.text, { clipId: info.clipId, interrupt: true, priority: 'essential' });
      return true;
    }

    if (this.mode === 'victory') {
      if (!this.bondingDone && ev.x >= 490 && ev.x <= 790 && ev.y >= 424 && ev.y <= 468) {
        this.bondingDone = true;
        store.incrementBonding();
        store.recordWorldWin('family', 2);
        soundEngine.playSuccessFanfare();
        this.app.particles.burstHearts(640, 410, 16);
        void narration.celebrate(BONDING_CARDS[this.bondingIdx].praise, 'praise');
        return true;
      }
      if (ev.x >= 270 && ev.x <= 604 && ev.y >= 528 && ev.y <= 620) {
        soundEngine.playWoodClack(0.7, 1.1);
        this.mode = 'closed';
        this.onBackToWorkshop();
        return true;
      }
      if (ev.x >= 676 && ev.x <= 1010 && ev.y >= 528 && ev.y <= 620) {
        soundEngine.playCarHorn();
        this.mode = 'closed';
        this.onNextCourse();
        return true;
      }
      return true;
    }

    if (this.finished) return true;

    if (this.kind === 'letter_gate') {
      const n = this.letterChoices.length;
      const gap = 26;
      const w = n >= 5 ? 142 : 162;
      const startX = 640 - (n * w + (n - 1) * gap) * 0.5;
      for (let i = 0; i < n; i++) {
        const bx = startX + i * (w + gap);
        if (ev.x >= bx && ev.x <= bx + w && ev.y >= 496 && ev.y <= 636) {
          const picked = this.letterChoices[i];
          if (picked === this.targetIdx) {
            store.markLetterTraced(VIETNAMESE_LETTERS[picked].letter);
            this.completeMission();
          } else {
            void narration.encourage('Chưa đúng chữ rồi, con nhìn lại chữ ở trên nha!');
          }
          return true;
        }
      }
    } else if (this.kind === 'shape_bridge') {
      const cw = 180;
      const cgap = 34;
      const csx = 640 - (4 * cw + 3 * cgap) * 0.5;
      for (let i = 0; i < 4; i++) {
        const bx = csx + i * (cw + cgap);
        if (ev.x >= bx && ev.x <= bx + cw && ev.y >= 508 && ev.y <= 644) {
          const sh = this.shapeChoices[i];
          this.dragShape = { shape: sh, x: ev.x, y: ev.y };
          soundEngine.playPop(1.1);
          return true;
        }
      }
    } else if (this.kind === 'math_delivery') {
      if (this.countTask) {
        const n = this.countTask.count;
        const cols = Math.min(5, n);
        const rows = Math.ceil(n / cols);
        for (let i = 0; i < n; i++) {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const rowCnt = r === rows - 1 ? n - r * cols : cols;
          const ix = 690 - ((rowCnt - 1) * 58) + c * 116;
          const iy = rows === 1 ? 350 : 302 + r * 98;
          if (Math.hypot(ev.x - ix, ev.y - iy) <= 44) {
            this.countedSet.add(i);
            this.itemBounces[i] = 1;
            const num = this.countedSet.size;
            soundEngine.playMarimba(num, 0.25);
            narration.speak(numberToVi(num), { clipId: `num_${num}`, priority: 'essential' });
            return true;
          }
        }
        this.checkMathOptions(ev, this.countTask.options, this.countTask.count);
      } else if (this.addSubTask) {
        const t = this.addSubTask;
        if (t.op === '-') {
          const cols = Math.min(6, t.a);
          for (let i = 0; i < t.a; i++) {
            const r = Math.floor(i / cols);
            const c = i % cols;
            const ix = 690 - ((Math.min(cols, t.a) - 1) * 48) + c * 96;
            const iy = 338 + r * 78;
            if (!this.poppedSet.has(i) && this.poppedSet.size < t.b && Math.hypot(ev.x - ix, ev.y - iy) <= 36) {
              this.poppedSet.add(i);
              soundEngine.playPop(1.3);
              return true;
            }
          }
        }
        this.checkMathOptions(ev, t.options, t.answer);
      }
    }
    return true;
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.dragShape) {
      this.dragShape.x = ev.x;
      this.dragShape.y = ev.y;
    }
  }

  onPointerUp(): void {
    if (!this.dragShape) return;
    const sh = this.dragShape.shape;
    this.dragShape = null;
    const slot = this.shapeSlots.find((s) => !s.filled && s.shape === sh);
    if (slot) {
      slot.filled = true;
      soundEngine.playSnap();
      this.app.particles.burstStars(640, 360, 12);
      if (this.shapeSlots.every((s) => s.filled)) {
        this.completeMission();
      }
    } else {
      void narration.encourage('Chưa khớp hình trên cầu, thử hình khác nha con!');
    }
  }

  private checkMathOptions(ev: PointerEventData, opts: number[], answer: number): void {
    const gap = 36;
    const w = 154;
    const startX = 640 - (opts.length * w + (opts.length - 1) * gap) * 0.5;
    for (let i = 0; i < opts.length; i++) {
      const bx = startX + i * (w + gap);
      if (ev.x >= bx && ev.x <= bx + w && ev.y >= 520 && ev.y <= 638) {
        if (opts[i] === answer) {
          this.completeMission();
        } else {
          void narration.encourage('Đếm lại chút xíu nha con!');
        }
        return;
      }
    }
  }

  private completeMission(): void {
    if (this.finished) return;
    this.finished = true;
    this.doneDelay = 0.95;
    store.recordWorldWin(getMissionStarWorld(this.kind), 2);
    this.app.particles.burstConfetti(640, 300, 32);
    void narration.celebrate('Đúng rồi! Cổng mở ra rồi, mình chạy tiếp nha!', 'praise');
  }
}
