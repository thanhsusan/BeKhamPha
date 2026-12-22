import Matter from 'matter-js';
import {
  GameApp,
  PointerEventData,
  Scene,
  fillFullBackdrop,
  fillFullGround,
} from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W, PhysicsSandbox, getBodyMeta } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  LetterEntry,
  VIETNAMESE_LETTERS,
  WORD_PUZZLES,
  WordPuzzle,
} from '../data/vietnameseLetters';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawModeTab,
  drawRoundedCard,
  drawRubberDuck,
  drawWoodBlock,
  radialShade,
  roundRectPath,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';
import { drawHeartPath, drawStarPath } from '../engine/particles';

type LetterMode = 'blocks' | 'bubbles' | 'trace' | 'word';
type BrushKind = 'rainbow' | 'star' | 'heart' | 'confetti';

interface LetterBubble {
  id: number;
  letterIdx: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  tint: string;
  isDuck?: boolean;
}

export class VietnameseLettersScene implements Scene {
  id = 'letters' as const;
  title = 'Vườn Chữ Cái Việt';
  private app!: GameApp;
  private mode: LetterMode = 'blocks';

  private page = 0;
  private readonly pageSize = 6;
  private selectedLetterIdx = 0;
  private sandbox: PhysicsSandbox | null = null;
  private blockBodies: Matter.Body[] = [];

  // Bubble Popping Game state!
  private bubbles: LetterBubble[] = [];
  private bubbleTargetIdx = 0;
  private bubblePoppedCount = 0;
  private nextBubbleId = 1;

  private traceIdx = 0;
  private strokeIdx = 0;
  private strokeProgress = 0;
  private draggingCar = false;
  private carPos = { x: 0, y: 0 };
  private paintedPoints: Array<{ x: number; y: number; color: string; brush: BrushKind }> = [];
  private activeBrush: BrushKind = 'rainbow';
  private traceCompleteFreeDraw = false;
  private freeDrawing = false;
  private artBounce = 0;

  private puzzleIdx = 0;
  private activePuzzlePool: WordPuzzle[] = [];
  private wordSlots: Array<string | null> = [];
  private wordTiles: Matter.Body[] = [];
  private level: DifficultyLevel = 1;
  private quizTargetIdx: number | null = null;

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('letters');
    this.page = 0;
    this.selectedLetterIdx = 0;
    this.switchMode('blocks', true);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    if (this.mode === 'blocks') {
      this.setupBlocksPage();
      if (level === 3) this.pickBlocksQuizTarget();
      else this.quizTargetIdx = null;
    } else if (this.mode === 'bubbles') {
      this.setupBubbleRound();
    } else if (this.mode === 'word') {
      this.puzzleIdx = 0;
      this.setupWordPuzzle(0);
    }
  }

  exit(): void {
    this.sandbox?.dispose();
    this.sandbox = null;
  }

  getRepeatInstruction(): string {
    if (this.mode === 'bubbles') {
      const target = VIETNAMESE_LETTERS[this.bubbleTargetIdx];
      return `Chạm nổ bong bóng mang chữ ${target.spokenName} nha!`;
    }
    if (this.mode === 'blocks') {
      if (this.level === 3 && this.quizTargetIdx !== null) {
        const entry = VIETNAMESE_LETTERS[this.quizTargetIdx];
        return `Chạm tìm ${entry.spokenName} nha!`;
      }
      return 'Chạm vào khối chữ để nghe đọc nha!';
    }
    if (this.mode === 'trace') {
      return 'Kéo xe chạy theo nét đứt nha!';
    }
    return 'Kéo chữ vào ô trống để ghép từ nha!';
  }

  private switchMode(next: LetterMode, isInitial = false): void {
    this.mode = next;
    this.sandbox?.dispose();
    this.sandbox = null;
    this.blockBodies = [];
    this.wordTiles = [];

    if (next === 'blocks') {
      this.setupBlocksPage();
      if (this.level === 3) {
        this.pickBlocksQuizTarget();
      } else {
        this.quizTargetIdx = null;
        if (isInitial) {
          narration.speak('Vườn Chữ Cái nè!', { clipId: 'letters_intro', priority: 'intro' });
        }
      }
    } else if (next === 'bubbles') {
      this.setupBubbleRound();
    } else if (next === 'trace') {
      this.setupTraceLetter(this.traceIdx);
    } else {
      this.setupWordPuzzle(this.puzzleIdx);
    }
  }

  private setupBubbleRound(): void {
    this.bubbleTargetIdx = Math.floor(Math.random() * VIETNAMESE_LETTERS.length);
    this.bubblePoppedCount = 0;
    this.bubbles = [];
    const targetCount = this.level === 1 ? 4 : this.level === 2 ? 6 : 7;
    for (let i = 0; i < targetCount; i++) {
      this.spawnBubble(i < 2, 260 + Math.random() * 340);
    }
    const entry = VIETNAMESE_LETTERS[this.bubbleTargetIdx];
    narration.speak(`${entry.spokenName}. ${entry.word}.`, {
      clipId: `letter_${this.bubbleTargetIdx}`,
      priority: 'essential',
    });
  }

  private spawnBubble(forceTarget: boolean, yOverride?: number): void {
    const tints = ['#FFB3C6', '#BDE0FE', '#CAFFBF', '#FFD6A5', '#E0C3FC', '#A0E7E5'];
    let lIdx = this.bubbleTargetIdx;
    if (!forceTarget) {
      let guard = 0;
      do {
        lIdx = Math.floor(Math.random() * VIETNAMESE_LETTERS.length);
        guard++;
      } while (lIdx === this.bubbleTargetIdx && guard < 10);
    }
    const speedBase = this.level === 1 ? 36 : this.level === 2 ? 54 : 74;
    const r = this.level === 1 ? 54 : this.level === 2 ? 48 : 44;
    let bx = 140 + Math.random() * (LOGICAL_W - 280);
    for (let attempt = 0; attempt < 8; attempt++) {
      const cand = 140 + Math.random() * (LOGICAL_W - 280);
      const tooClose = this.bubbles.some((b) => b.y > 420 && Math.abs(b.x - cand) < r * 2.1);
      bx = cand;
      if (!tooClose) break;
    }
    const isDuck = !forceTarget && !this.bubbles.some((b) => b.isDuck) && Math.random() < 0.22;
    this.bubbles.push({
      id: this.nextBubbleId++,
      letterIdx: lIdx,
      x: bx,
      y: yOverride ?? 670 + Math.random() * 60,
      r: isDuck ? 48 : r,
      vy: isDuck ? speedBase * 0.8 : speedBase + Math.random() * 24,
      phase: Math.random() * Math.PI * 2,
      tint: isDuck ? '#FFE599' : tints[Math.floor(Math.random() * tints.length)],
      isDuck,
    });
  }

  private pickBlocksQuizTarget(): void {
    const start = this.page * this.pageSize;
    const end = Math.min(VIETNAMESE_LETTERS.length, start + this.pageSize);
    this.quizTargetIdx = start + Math.floor(Math.random() * Math.max(1, end - start));
    const target = VIETNAMESE_LETTERS[this.quizTargetIdx];
    narration.speak(`${target.spokenName}. ${target.word}.`, {
      clipId: `letter_${this.quizTargetIdx}`,
      priority: 'essential',
    });
  }

  private setupBlocksPage(): void {
    this.sandbox?.dispose();
    this.sandbox = new PhysicsSandbox({
      gravityY: 1.8,
      particles: this.app.particles,
      bounds: { left: 132, top: 348, right: LOGICAL_W - 132, bottom: 614 },
    });
    const table = Matter.Bodies.rectangle(LOGICAL_W / 2, 642, LOGICAL_W + 400, 56, {
      isStatic: true,
      restitution: 0.02,
      friction: 0.9,
      frictionStatic: 1.0,
    });
    this.sandbox.addBody(table, { kind: 'table', material: 'wood', draggable: false });

    const start = this.page * this.pageSize;
    const slice = VIETNAMESE_LETTERS.slice(start, start + this.pageSize);
    this.selectedLetterIdx = start;
    this.blockBodies = [];

    const startBX = LOGICAL_W / 2 - ((slice.length - 1) * 166) / 2;
    slice.forEach((entry, i) => {
      const globalIdx = start + i;
      const bx = startBX + i * 166;
      const by = 528;
      const body = Matter.Bodies.rectangle(bx, by, 98, 98, {
        restitution: 0.05,
        friction: 0.88,
        frictionStatic: 0.95,
        frictionAir: 0.035,
      });
      this.sandbox!.addBody(body, {
        kind: 'letterBlock',
        material: 'wood',
        draggable: true,
        label: entry.letter,
        color: entry.color,
        data: { entry, globalIdx },
      });
      this.blockBodies.push(body);
    });
  }

  private getCurrentTraceLetter(): LetterEntry {
    return VIETNAMESE_LETTERS[this.traceIdx % VIETNAMESE_LETTERS.length];
  }

  private traceToScreen(pt: [number, number]): { x: number; y: number } {
    const boardX = 302;
    const boardY = 130;
    const boardSize = 420;
    return {
      x: boardX + pt[0] * boardSize,
      y: boardY + pt[1] * boardSize,
    };
  }

  private setupTraceLetter(idx: number): void {
    this.traceIdx = (idx + VIETNAMESE_LETTERS.length) % VIETNAMESE_LETTERS.length;
    this.strokeIdx = 0;
    this.strokeProgress = 0;
    this.paintedPoints = [];
    this.draggingCar = false;
    this.traceCompleteFreeDraw = false;
    this.freeDrawing = false;
    const entry = this.getCurrentTraceLetter();
    this.carPos = this.traceToScreen(entry.strokes[0][0]);
    narration.speak(`Tập tô ${entry.spokenName}.`, {
      clipId: `letter_${this.traceIdx}`,
      priority: 'essential',
    });
  }

  private refreshPuzzlePool(): void {
    if (this.level === 1) {
      this.activePuzzlePool = WORD_PUZZLES.filter((p) => p.letters.length === 2);
    } else if (this.level === 3) {
      this.activePuzzlePool = WORD_PUZZLES.filter((p) => p.letters.length >= 3);
    } else {
      const age = store.getState().ageGroup;
      this.activePuzzlePool =
        age === '3-4' ? WORD_PUZZLES.filter((p) => p.minAge === '3-4') : WORD_PUZZLES;
    }
  }

  private getCurrentPuzzle(): WordPuzzle {
    if (this.activePuzzlePool.length === 0) this.refreshPuzzlePool();
    return this.activePuzzlePool[this.puzzleIdx % this.activePuzzlePool.length];
  }

  private setupWordPuzzle(idx: number): void {
    this.refreshPuzzlePool();
    this.puzzleIdx = (idx + this.activePuzzlePool.length) % this.activePuzzlePool.length;
    const puzzle = this.getCurrentPuzzle();
    const globalWordIdx = WORD_PUZZLES.indexOf(puzzle);
    this.wordSlots = puzzle.letters.map(() => null);

    this.sandbox?.dispose();
    this.sandbox = new PhysicsSandbox({
      gravityY: 1.8,
      particles: this.app.particles,
      bounds: { left: 40, top: 120, right: LOGICAL_W - 40, bottom: 614 },
    });
    const shelf = Matter.Bodies.rectangle(LOGICAL_W / 2, 642, LOGICAL_W + 400, 56, {
      isStatic: true,
      restitution: 0.02,
      friction: 0.9,
      frictionStatic: 1.0,
    });
    this.sandbox.addBody(shelf, { kind: 'table', material: 'wood', draggable: false });

    const extraCount = this.level === 1 ? 1 : this.level === 2 ? 2 : 3;
    const extraPool = ['A', 'B', 'C', 'M', 'O', 'T', 'N', 'E', 'H', 'U'];
    const letters = [...puzzle.letters];
    while (letters.length < Math.min(6, puzzle.letters.length + extraCount)) {
      const pick = extraPool[Math.floor(Math.random() * extraPool.length)];
      if (!letters.includes(pick)) letters.push(pick);
    }
    letters.sort(() => Math.random() - 0.5);

    this.wordTiles = [];
    const tileColors = ['#FFD166', '#7BDFF2', '#FF9F9F', '#8CD790', '#D0BFFF'];
    const span = 128;
    const startTileX = LOGICAL_W / 2 - ((letters.length - 1) * span) / 2;
    letters.forEach((ch, i) => {
      const tx = startTileX + i * span;
      const body = Matter.Bodies.rectangle(tx, 532, 92, 92, {
        restitution: 0.05,
        friction: 0.88,
        frictionStatic: 0.95,
        frictionAir: 0.035,
      });
      this.sandbox!.addBody(body, {
        kind: 'wordTile',
        material: 'wood',
        draggable: true,
        label: ch,
        color: tileColors[i % tileColors.length],
      });
      this.wordTiles.push(body);
    });

    narration.speak(`${puzzle.spokenWord}.`, {
      clipId: globalWordIdx >= 0 ? `word_${globalWordIdx}` : 'letters_word_intro',
      priority: 'essential',
    });
  }

  update(dt: number): void {
    if (this.artBounce > 0) this.artBounce = Math.max(0, this.artBounce - dt * 2.8);
    this.sandbox?.step(dt);

    if (this.mode === 'bubbles') {
      const targetDesired = this.level === 1 ? 4 : this.level === 2 ? 6 : 7;
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        b.phase += dt * 1.9;
        b.y -= b.vy * dt;
        b.x += Math.sin(b.phase) * 20 * dt;
        if (b.y < 218) {
          this.bubbles.splice(i, 1);
        }
      }
      const targetOnScreen = this.bubbles.filter((b) => b.letterIdx === this.bubbleTargetIdx).length;
      while (this.bubbles.length < targetDesired) {
        this.spawnBubble(targetOnScreen === 0 || Math.random() < 0.34);
      }
      return;
    }

    if (this.mode === 'word' && this.sandbox) {
      const puzzle = this.getCurrentPuzzle();
      const slotW = 104;
      const startX = LOGICAL_W / 2 - (puzzle.letters.length * (slotW + 18) - 18) / 2 + slotW / 2;
      const slotY = 340;

      for (let t = this.wordTiles.length - 1; t >= 0; t--) {
        const tile = this.wordTiles[t];
        const label = getBodyMeta(tile)?.label ?? '';
        for (let s = 0; s < puzzle.letters.length; s++) {
          if (this.wordSlots[s] !== null) continue;
          if (label !== puzzle.letters[s]) continue;
          const sx = startX + s * (slotW + 18);
          const dist = Math.hypot(tile.position.x - sx, tile.position.y - slotY);
          if (dist < 110 && dist >= 64) {
            Matter.Body.applyForce(tile, tile.position, {
              x: (sx - tile.position.x) * 0.00018,
              y: (slotY - tile.position.y) * 0.00018,
            });
          }
          if (dist < 64) {
            this.wordSlots[s] = label;
            this.sandbox.removeBody(tile);
            this.wordTiles.splice(t, 1);
            soundEngine.playSnap();
            this.app.particles.burstStars(sx, slotY, 8);
            if (this.wordSlots.every((v) => v !== null)) {
              store.addStars('letters', 1);
              soundEngine.playPartyHorn();
              this.app.particles.burstConfetti(LOGICAL_W / 2, 260, 26);
              this.app.particles.burstHearts(LOGICAL_W / 2, 180, 10);
              this.app.particles.emitFloatingText(LOGICAL_W / 2, 130, 'QUÁ ĐỈNH!', '#FF758F');
              const gIdx = WORD_PUZZLES.indexOf(puzzle);
              void narration.celebrate(
                `Tuyệt vời! Ghép đúng ${puzzle.spokenWord} rồi!`,
                'math_good',
                gIdx >= 0 ? `word_${gIdx}` : undefined
              );
              window.setTimeout(() => {
                if (this.mode === 'word' && this.app.getCurrentSceneId() === 'letters') {
                  this.setupWordPuzzle(this.puzzleIdx + 1);
                }
              }, 2600);
            }
            break;
          }
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#FFF0E5', '#FAF3E3');
    if (this.mode !== 'bubbles') {
      fillFullGround(ctx, 614, '#E6C28F', INK);
    }

    this.renderModeBar(ctx);

    if (this.mode === 'blocks') this.renderBlocksMode(ctx, time);
    else if (this.mode === 'bubbles') this.renderBubblesMode(ctx, time);
    else if (this.mode === 'trace') this.renderTraceMode(ctx, time);
    else this.renderWordMode(ctx, time);
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{ id: LetterMode; label: string; icon: 'abc_block' | 'bubble' | 'pencil' | 'word_puzzle' }> = [
      { id: 'blocks', label: '29 Chữ Cái', icon: 'abc_block' },
      { id: 'bubbles', label: 'Bong Bóng', icon: 'bubble' },
      { id: 'trace', label: 'Bé Tập Tô', icon: 'pencil' },
      { id: 'word', label: 'Ghép Từ', icon: 'word_puzzle' },
    ];
    tabs.forEach((t, i) => {
      const x = 104 + i * 218;
      drawModeTab(ctx, x, 14, 206, 60, {
        icon: t.icon,
        label: t.label,
        active: this.mode === t.id,
      });
    });
  }

  private renderBubblesMode(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#C8EEFF', '#E8F7FF', '#FFF6EA');
    fillFullGround(ctx, 650, '#A5E3B3', INK);

    // Subtle rising meadow grass blades
    ctx.save();
    ctx.strokeStyle = '#52B788';
    ctx.lineWidth = 3;
    for (let gx = 40; gx < LOGICAL_W; gx += 68) {
      ctx.beginPath();
      ctx.moveTo(gx, 654);
      ctx.quadraticCurveTo(gx + Math.sin(time * 2 + gx) * 6, 634, gx + 4, 626);
      ctx.stroke();
    }
    ctx.restore();

    // Iridescent Soap Bubbles
    for (const b of this.bubbles) {
      const item = VIETNAMESE_LETTERS[b.letterIdx];
      ctx.save();
      ctx.translate(b.x, b.y);
      const grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.35, b.r * 0.1, 0, 0, b.r);
      grad.addColorStop(0, 'rgba(255,255,255,0.92)');
      grad.addColorStop(0.55, `${b.tint}B8`);
      grad.addColorStop(1, 'rgba(130, 190, 255, 0.72)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Specular glass crescent
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.36, -b.r * 0.36, b.r * 0.24, b.r * 0.12, -0.65, 0, Math.PI * 2);
      ctx.fill();

      if (b.isDuck) {
        drawRubberDuck(ctx, 0, 2, 0.85, Math.sin(time * 5 + b.phase) * 0.1);
      } else {
        drawCrispText(ctx, item.letter, 0, 3, {
          size: Math.round(b.r * 0.92),
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
          outlineColor: 'rgba(255,255,255,0.7)',
          outlineWidth: 4,
        });
      }
      ctx.restore();
    }

    // Top compact Target Banner (safely below subtitle pill!)
    const target = VIETNAMESE_LETTERS[this.bubbleTargetIdx];
    drawRoundedCard(ctx, 290, 118, 700, 72, 24, 'rgba(255,253,247,0.95)', INK, 4);
    drawLetterArt(ctx, target.artKey, 344, 154, 56, time);
    drawCrispText(
      ctx,
      this.level === 3 ? '?' : target.letter,
      416,
      155,
      {
        size: 46,
        weight: 800,
        font: FONT_DISPLAY,
        color: this.level === 3 ? '#F26B5B' : target.color,
        outlineColor: INK,
        outlineWidth: 5,
      }
    );
    drawCrispText(ctx, `Bắt bóng: ${target.word}`, 464, 141, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
      align: 'left',
    });
    drawCrispText(ctx, 'Chạm vào khung để nghe lại', 464, 168, {
      size: 13,
      weight: 700,
      font: FONT_BODY,
      color: '#6D5D52',
      align: 'left',
    });
    // 5-star progress dots
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i < this.bubblePoppedCount ? '#FFB703' : '#E6DCC8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(822 + i * 32, 154, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Re-roll target button on right
    drawRoundedCard(ctx, LOGICAL_W - 205, 650, 160, 48, 18, '#FFD166', INK, 4);
    drawCrispText(ctx, 'Đổi chữ >', LOGICAL_W - 125, 675, { size: 17, font: FONT_DISPLAY });
  }

  private renderBlocksMode(ctx: CanvasRenderingContext2D, time: number): void {
    const entry = VIETNAMESE_LETTERS[this.selectedLetterIdx] ?? VIETNAMESE_LETTERS[0];
    const hideQuizAnswer = this.level === 3 && this.quizTargetIdx !== null;
    drawRoundedCard(ctx, 260, 116, 760, 184, 28, '#FFFDF9', INK, 6);

    if (hideQuizAnswer) {
      drawCrispText(ctx, '?', 382, 212, {
        size: 108,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#F26B5B',
        outlineColor: INK,
        outlineWidth: 8,
      });
      drawCrispText(ctx, 'Nghe & Tìm Chữ!', 680, 182, {
        size: 32,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#E63946',
      });
      drawCrispText(ctx, 'Chạm khung này để nghe lại câu hỏi nha!', 680, 224, {
        size: 18,
        weight: 700,
        font: FONT_BODY,
        color: '#5E4F45',
      });
    } else {
      drawCrispText(ctx, entry.letter, 382, 212, {
        size: 108,
        weight: 800,
        font: FONT_DISPLAY,
        color: entry.color,
        outlineColor: INK,
        outlineWidth: 8,
      });

      const artSc = 1 + Math.sin(this.artBounce * Math.PI) * 0.22;
      ctx.save();
      ctx.translate(540, 206);
      ctx.scale(artSc, artSc);
      drawLetterArt(ctx, entry.artKey, 0, 0, 110, time);
      ctx.restore();

      drawCrispText(ctx, entry.word, 636, 178, {
        size: 31,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
        align: 'left',
      });

      ctx.save();
      ctx.fillStyle = '#5E4F45';
      ctx.font = `700 18px ${FONT_BODY}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      this.drawWrapped(ctx, entry.sentence, 636, 220, 344, 24);
      ctx.restore();
    }

    drawCrispText(ctx, 'Chạm để nghe lại', 926, 282, {
      size: 12.5,
      weight: 700,
      font: FONT_BODY,
      color: '#8A7B6D',
    });

    const totalPages = Math.ceil(VIETNAMESE_LETTERS.length / this.pageSize);
    // Page indicator pill neatly BELOW sample card & ABOVE wooden blocks — never occluded!
    drawRoundedCard(ctx, LOGICAL_W / 2 - 140, 310, 280, 34, 15, 'rgba(255,253,247,0.95)', INK, 2);
    drawCrispText(
      ctx,
      this.level === 3 && this.quizTargetIdx !== null
        ? `Cấp 3: Tìm "${VIETNAMESE_LETTERS[this.quizTargetIdx].spokenName}"!`
        : `Trang ${this.page + 1}/${totalPages}`,
      LOGICAL_W / 2,
      328,
      {
        size: 16,
        font: FONT_DISPLAY,
        color: this.level === 3 ? '#E63946' : INK,
      }
    );

    drawRoundedCard(ctx, 46, 435, 72, 74, 22, '#FFE599', INK, 4);
    drawRoundedCard(ctx, LOGICAL_W - 118, 435, 72, 74, 22, '#FFE599', INK, 4);
    drawCrispText(ctx, '<', 82, 472, { size: 32, font: FONT_DISPLAY });
    drawCrispText(ctx, '>', LOGICAL_W - 82, 472, { size: 32, font: FONT_DISPLAY });

    this.renderQuickLetterBar(ctx);

    for (const b of this.blockBodies) {
      const meta = getBodyMeta(b);
      const data = meta?.data as { globalIdx?: number } | undefined;
      const isSelected = data?.globalIdx === this.selectedLetterIdx;
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      drawWoodBlock(ctx, 98, 98, meta?.color ?? '#FFD166', meta?.label, 18);
      // Silly peeking cartoon eyes & cheeky smile on the active selected block!
      if (isSelected) {
        const blink = (time % 3.6) > 3.45;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        if (blink) {
          ctx.beginPath();
          ctx.moveTo(-22, -31);
          ctx.lineTo(-10, -31);
          ctx.moveTo(10, -31);
          ctx.lineTo(22, -31);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(-16, -31, 6.5, 0, Math.PI * 2);
          ctx.arc(16, -31, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(-15, -31, 3, 0, Math.PI * 2);
          ctx.arc(17, -31, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private renderQuickLetterBar(ctx: CanvasRenderingContext2D): void {
    const startX = 114;
    const step = 38.6;
    const by = 656;
    VIETNAMESE_LETTERS.forEach((item, idx) => {
      const x = startX + idx * step;
      const selected =
        (this.mode === 'blocks' && idx === this.selectedLetterIdx) ||
        (this.mode === 'trace' && idx === this.traceIdx);
      const traced = store.getState().tracedLetters.includes(item.letter);
      drawRoundedCard(
        ctx,
        x,
        by,
        35,
        38,
        10,
        selected ? '#FFD166' : traced ? '#D8F3DC' : 'rgba(255,253,247,0.92)',
        INK,
        selected ? 3 : 2
      );
      drawCrispText(ctx, item.letter, x + 17.5, by + 20, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private renderTraceMode(ctx: CanvasRenderingContext2D, time: number): void {
    const entry = this.getCurrentTraceLetter();
    const traced = store.getState().tracedLetters.includes(entry.letter);

    // Montessori wooden easel frame (x = 290, y = 118, w = 444, h = 444)
    drawRoundedCard(ctx, 290, 118, 444, 444, 34, '#D9A76A', INK, 7);
    drawRoundedCard(ctx, 302, 130, 420, 420, 26, '#FFFDF9', INK, 0);

    // Subtle handwriting grid lines
    ctx.save();
    ctx.strokeStyle = 'rgba(90,169,230,0.18)';
    ctx.lineWidth = 2;
    for (const ly of [235, 340, 445]) {
      ctx.beginPath();
      ctx.moveTo(322, ly);
      ctx.lineTo(702, ly);
      ctx.stroke();
    }
    ctx.restore();

    drawRoundedCard(ctx, 766, 118, 368, 364, 28, '#FFF5E1', INK, 5);
    drawLetterArt(ctx, entry.artKey, 950, 250, 132, time);

    drawCrispText(ctx, entry.word, 950, 364, {
      size: 28,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    drawCrispText(
      ctx,
      traced ? 'Đã tập tô xong!' : `Nét ${this.strokeIdx + 1}/${entry.strokes.length}`,
      950,
      408,
      {
        size: 18,
        weight: 800,
        font: FONT_BODY,
        color: traced ? '#2A9D8F' : '#6D5D52',
      }
    );

    ctx.save();
    entry.strokes.forEach((stroke, idx) => {
      ctx.beginPath();
      stroke.forEach((pt, pIdx) => {
        const sc = this.traceToScreen(pt);
        if (pIdx === 0) ctx.moveTo(sc.x, sc.y);
        else ctx.lineTo(sc.x, sc.y);
      });
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = idx === this.strokeIdx ? 34 : 26;
      ctx.strokeStyle =
        idx < this.strokeIdx ? '#8CD790' : idx === this.strokeIdx ? '#E8DEC8' : '#F3EDE0';
      ctx.stroke();

      ctx.setLineDash([10, 12]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = idx === this.strokeIdx ? '#F26B5B' : '#B5A89B';
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Animated glowing guiding bead gliding along active stroke
    const curStroke = entry.strokes[this.strokeIdx];
    if (curStroke && curStroke.length >= 2) {
      const segCount = curStroke.length - 1;
      const tPos = ((time * 0.55) % 1) * segCount;
      const sIdx = Math.min(segCount - 1, Math.floor(tPos));
      const frac = tPos - sIdx;
      const a = this.traceToScreen(curStroke[sIdx]);
      const b = this.traceToScreen(curStroke[sIdx + 1]);
      const gx = a.x + (b.x - a.x) * frac;
      const gy = a.y + (b.y - a.y) * frac;
      ctx.fillStyle = 'rgba(255, 183, 3, 0.52)';
      ctx.beginPath();
      ctx.arc(gx, gy, 15, 0, Math.PI * 2);
      ctx.fill();

      const nextPt = this.traceToScreen(
        curStroke[Math.min(curStroke.length - 1, this.strokeProgress + 1)]
      );
      const pulseR = 16 + Math.sin(time * 5) * 4;
      ctx.strokeStyle = 'rgba(242, 107, 91, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(nextPt.x, nextPt.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (curStroke && curStroke.length >= 2) {
      const endPt = this.traceToScreen(curStroke[curStroke.length - 1]);
      ctx.save();
      ctx.translate(endPt.x, endPt.y - 16);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 16);
      ctx.lineTo(0, -14);
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      roundRectPath(ctx, 0, -14, 18, 12, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4 Creative Magic Brush buttons vertically on left of easel (x = 176..258)
    const brushes: Array<{ id: BrushKind; label: string; bg: string }> = [
      { id: 'rainbow', label: 'Tròn', bg: '#FFE599' },
      { id: 'star', label: 'Sao', bg: '#FFD166' },
      { id: 'heart', label: 'Tim', bg: '#FFCAD4' },
      { id: 'confetti', label: 'Kẹo', bg: '#BDE0FE' },
    ];
    brushes.forEach((br, idx) => {
      const by = 148 + idx * 94;
      const active = this.activeBrush === br.id;
      drawRoundedCard(ctx, 176, by, 82, 78, 18, active ? br.bg : 'rgba(255,253,247,0.94)', INK, active ? 5 : 2.5);
      ctx.save();
      ctx.translate(217, by + 30);
      if (br.id === 'star') {
        drawStarPath(ctx, 14);
        ctx.fillStyle = '#FF9F1C';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (br.id === 'heart') {
        drawHeartPath(ctx, 15);
        ctx.fillStyle = '#F26B5B';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (br.id === 'confetti') {
        ctx.fillStyle = '#5AA9E6';
        ctx.fillRect(-11, -7, 10, 10);
        ctx.fillStyle = '#6BCB77';
        ctx.fillRect(2, -10, 10, 10);
        ctx.fillStyle = '#F26B5B';
        ctx.fillRect(-4, 4, 10, 10);
      } else {
        ctx.fillStyle = '#9B7EDE';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
      drawCrispText(ctx, br.label, 217, by + 62, { size: 13.5, font: FONT_DISPLAY, color: INK });
    });

    // Glittering magic brush paint trail
    const rainbow = ['#FF6B6B', '#FFB703', '#FFD166', '#6BCB77', '#4ECDC4', '#5AA9E6', '#9B7EDE'];
    this.paintedPoints.forEach((p, idx) => {
      const col = rainbow[idx % rainbow.length];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = col;
      if (p.brush === 'star') {
        drawStarPath(ctx, 14);
        ctx.fill();
      } else if (p.brush === 'heart') {
        drawHeartPath(ctx, 14);
        ctx.fill();
      } else if (p.brush === 'confetti') {
        ctx.rotate((idx * 0.7) % Math.PI);
        ctx.fillRect(-10, -7, 20, 14);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Mini toy car guide
    let carAngle = 0;
    if (curStroke && curStroke.length >= 2) {
      const p0 = this.traceToScreen(curStroke[Math.min(curStroke.length - 2, this.strokeProgress)]);
      const p1 = this.traceToScreen(curStroke[Math.min(curStroke.length - 1, this.strokeProgress + 1)]);
      carAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    }
    ctx.save();
    ctx.translate(this.carPos.x, this.carPos.y);
    ctx.rotate(carAngle);
    ctx.fillStyle = radialShade(ctx, -4, -4, 24, '#F26B5B', 24, -22);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, -22, -15, 44, 30, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B8E8FC';
    roundRectPath(ctx, 2, -10, 12, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // All 3 navigation buttons neatly aligned beneath the illustration card!
    drawRoundedCard(ctx, 766, 500, 112, 54, 18, '#FFE599', INK, 4);
    drawRoundedCard(ctx, 894, 500, 112, 54, 18, '#7BDFF2', INK, 4);
    drawRoundedCard(ctx, 1022, 500, 112, 54, 18, '#FFD166', INK, 4);
    drawCrispText(ctx, '< Trước', 822, 528, { size: 17, font: FONT_DISPLAY });
    drawCrispText(ctx, 'Tô lại', 950, 528, { size: 17, font: FONT_DISPLAY });
    drawCrispText(ctx, 'Sau >', 1078, 528, { size: 17, font: FONT_DISPLAY });
    this.renderQuickLetterBar(ctx);
  }

  private renderWordMode(ctx: CanvasRenderingContext2D, time: number): void {
    const puzzle = this.getCurrentPuzzle();
    drawRoundedCard(ctx, 180, 130, 128, 36, 14, '#FFFDF7', INK, 2.5);
    drawCrispText(ctx, `Từ ${this.puzzleIdx + 1}/${this.activePuzzlePool.length}`, 244, 149, {
      size: 15,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#2A9D8F',
    });

    const celebrateHop = this.wordSlots.every((v) => v !== null) ? -Math.abs(Math.sin(time * 9)) * 12 : 0;
    drawRoundedCard(ctx, LOGICAL_W / 2 - 140, 118 + celebrateHop, 280, 146, 26, '#FFFDF9', INK, 5);
    drawLetterArt(ctx, puzzle.artKey, LOGICAL_W / 2, 178 + celebrateHop, 86, time);
    drawCrispText(ctx, puzzle.spokenWord.toUpperCase(), LOGICAL_W / 2, 240 + celebrateHop, {
      size: 21,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    const slotW = 104;
    const startX = LOGICAL_W / 2 - (puzzle.letters.length * (slotW + 18) - 18) / 2;
    const slotY = 288;
    puzzle.letters.forEach((ch, idx) => {
      const sx = startX + idx * (slotW + 18);
      const filled = this.wordSlots[idx];
      if (filled) {
        ctx.save();
        ctx.translate(sx + slotW / 2, slotY + 52);
        drawWoodBlock(ctx, slotW, 104, '#6BCB77', filled, 18);
        ctx.restore();
      } else {
        drawRoundedCard(ctx, sx, slotY, slotW, 104, 18, '#FFF7E4', '#C4B39B', 0);
        if (this.level < 3) {
          drawCrispText(ctx, ch, sx + slotW / 2, slotY + 54, {
            size: 48,
            weight: 800,
            font: FONT_DISPLAY,
            color: 'rgba(59, 49, 43, 0.24)',
          });
        } else {
          drawCrispText(ctx, '?', sx + slotW / 2, slotY + 54, {
            size: 44,
            weight: 800,
            font: FONT_DISPLAY,
            color: 'rgba(242, 107, 91, 0.45)',
          });
        }
      }
    });

    // Subtle magnetic glow beam when tile approaches matching slot
    for (const t of this.wordTiles) {
      const label = getBodyMeta(t)?.label ?? '';
      for (let s = 0; s < puzzle.letters.length; s++) {
        if (this.wordSlots[s] !== null || label !== puzzle.letters[s]) continue;
        const scx = startX + s * (slotW + 18) + slotW / 2;
        if (Math.hypot(t.position.x - scx, t.position.y - (slotY + 52)) < 160) {
          ctx.save();
          ctx.strokeStyle = 'rgba(107,203,119,0.55)';
          ctx.lineWidth = 4;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(t.position.x, t.position.y);
          ctx.lineTo(scx, slotY + 52);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }

    for (const t of this.wordTiles) {
      const meta = getBodyMeta(t);
      ctx.save();
      ctx.translate(t.position.x, t.position.y);
      ctx.rotate(t.angle);
      drawWoodBlock(ctx, 92, 92, meta?.color ?? '#FFD166', meta?.label, 18);
      ctx.restore();
    }

    drawRoundedCard(ctx, LOGICAL_W - 210, 642, 165, 50, 18, '#7BDFF2', INK, 4);
    drawCrispText(ctx, 'Từ tiếp theo >', LOGICAL_W - 127, 668, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
    });
  }

  private drawWrapped(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxW: number,
    lineH: number
  ): void {
    const words = text.split(' ');
    let line = '';
    let cy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = w;
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, cy);
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 12 && ev.y <= 76) {
      const ids: LetterMode[] = ['blocks', 'bubbles', 'trace', 'word'];
      for (let i = 0; i < 4; i++) {
        const bx = 104 + i * 218;
        if (ev.x >= bx && ev.x <= bx + 206) {
          soundEngine.playPop();
          this.switchMode(ids[i]);
          return;
        }
      }
    }

    if (this.mode === 'bubbles') {
      if (ev.x >= LOGICAL_W - 205 && ev.x <= LOGICAL_W - 45 && ev.y >= 650 && ev.y <= 698) {
        this.setupBubbleRound();
        soundEngine.playPop();
        return;
      }
      if (ev.x >= 290 && ev.x <= 990 && ev.y >= 118 && ev.y <= 190) {
        const target = VIETNAMESE_LETTERS[this.bubbleTargetIdx];
        narration.speak(`${target.spokenName}. ${target.word}.`, {
          clipId: `letter_${this.bubbleTargetIdx}`,
          priority: 'essential',
        });
        return;
      }
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        if (Math.hypot(ev.x - b.x, ev.y - b.y) <= b.r + 12) {
          const item = VIETNAMESE_LETTERS[b.letterIdx];
          this.bubbles.splice(i, 1);
          if (b.isDuck) {
            soundEngine.playSqueakDuck();
            this.app.particles.burstConfetti(b.x, b.y, 18);
            this.app.particles.emitFloatingText(b.x, b.y - 24, 'CHÍT!', '#FFD166');
            return;
          }
          soundEngine.playBubble();
          this.app.particles.burstStars(b.x, b.y, 10);
          if (b.letterIdx === this.bubbleTargetIdx) {
            this.bubblePoppedCount += 1;
            soundEngine.playMarimba(this.bubblePoppedCount + 1, 0.25);
            narration.triggerHaptic(12);
            if (this.bubblePoppedCount >= 5) {
              store.addStars('letters', 1);
              this.app.particles.burstConfetti(b.x, b.y, 26);
              void narration.celebrate(`Giỏi quá! Đúng chữ ${item.spokenName} rồi!`, 'praise');
              window.setTimeout(() => {
                if (this.mode === 'bubbles' && this.app.getCurrentSceneId() === 'letters') {
                  this.setupBubbleRound();
                }
              }, 1600);
            } else {
              narration.speak(item.spokenName, { clipId: `letter_${b.letterIdx}`, priority: 'chatter' });
            }
          } else {
            // Kindly pronounce the popped bubble so kids keep learning playfully
            narration.speak(item.spokenName, { clipId: `letter_${b.letterIdx}`, priority: 'chatter' });
          }
          return;
        }
      }
      return;
    }

    if ((this.mode === 'blocks' || this.mode === 'trace') && ev.y >= 654 && ev.y <= 696 && ev.x >= 114) {
      const idx = Math.floor((ev.x - 114) / 38.6);
      if (idx >= 0 && idx < VIETNAMESE_LETTERS.length) {
        soundEngine.playPop(1.05);
        if (this.mode === 'blocks') {
          this.page = Math.floor(idx / this.pageSize);
          this.setupBlocksPage();
          this.selectedLetterIdx = idx;
          const entry = VIETNAMESE_LETTERS[idx];
          narration.speak(`${entry.spokenName}. ${entry.word}.`, {
            clipId: `letter_${idx}`,
            priority: 'essential',
          });
        } else {
          this.setupTraceLetter(idx);
        }
        return;
      }
    }

    if (this.mode === 'blocks') {
      const totalPages = Math.ceil(VIETNAMESE_LETTERS.length / this.pageSize);
      if (ev.x >= 46 && ev.x <= 118 && ev.y >= 435 && ev.y <= 509) {
        this.page = (this.page - 1 + totalPages) % totalPages;
        soundEngine.playWoodClack(0.7, 1.1);
        this.setupBlocksPage();
        if (this.level === 3) this.pickBlocksQuizTarget();
        return;
      }
      if (ev.x >= LOGICAL_W - 118 && ev.x <= LOGICAL_W - 46 && ev.y >= 435 && ev.y <= 509) {
        this.page = (this.page + 1) % totalPages;
        soundEngine.playWoodClack(0.7, 1.2);
        this.setupBlocksPage();
        if (this.level === 3) this.pickBlocksQuizTarget();
        return;
      }

      if (ev.x >= 260 && ev.x <= 1020 && ev.y >= 116 && ev.y <= 300) {
        const readIdx = this.level === 3 && this.quizTargetIdx !== null ? this.quizTargetIdx : this.selectedLetterIdx;
        const entry = VIETNAMESE_LETTERS[readIdx];
        this.artBounce = 1;
        soundEngine.playBoing();
        this.app.particles.burstStars(540, 206, 10);
        narration.speak(`${entry.spokenName}. ${entry.word}.`, {
          clipId: `letter_${readIdx}`,
          priority: 'essential',
        });
        return;
      }

      const hit = this.sandbox?.startDrag(ev.id, ev.x, ev.y);
      if (hit) {
        const data = getBodyMeta(hit)?.data as { entry?: LetterEntry; globalIdx?: number } | undefined;
        if (data?.entry && typeof data.globalIdx === 'number') {
          this.selectedLetterIdx = data.globalIdx;
          if (this.level === 3 && this.quizTargetIdx !== null) {
            if (data.globalIdx === this.quizTargetIdx) {
              store.addStars('letters', 1);
              this.app.particles.burstConfetti(hit.position.x, hit.position.y, 18);
              void narration.celebrate(`Đúng rồi! ${data.entry.spokenName}!`, 'math_good');
              window.setTimeout(() => {
                if (this.mode === 'blocks' && this.level === 3 && this.app.getCurrentSceneId() === 'letters') {
                  this.pickBlocksQuizTarget();
                }
              }, 1600);
            } else {
              void narration.encourage('Thử lại nha con!');
            }
          } else {
            narration.speak(`${data.entry.spokenName}. ${data.entry.word}.`, {
              clipId: `letter_${data.globalIdx}`,
              priority: 'essential',
            });
          }
        }
      }
      return;
    }

    if (this.mode === 'trace') {
      // 4 Magic Brush picker buttons on left
      if (ev.x >= 176 && ev.x <= 258) {
        const brushIds: BrushKind[] = ['rainbow', 'star', 'heart', 'confetti'];
        for (let i = 0; i < 4; i++) {
          const by = 148 + i * 94;
          if (ev.y >= by && ev.y <= by + 78) {
            this.activeBrush = brushIds[i];
            soundEngine.playPop(1.25);
            this.app.particles.burstStars(217, by + 39, 6);
            return;
          }
        }
      }
      if (ev.y >= 500 && ev.y <= 554) {
        if (ev.x >= 766 && ev.x <= 878) {
          this.setupTraceLetter(this.traceIdx - 1);
          return;
        }
        if (ev.x >= 894 && ev.x <= 1006) {
          this.setupTraceLetter(this.traceIdx);
          return;
        }
        if (ev.x >= 1022 && ev.x <= 1134) {
          this.setupTraceLetter(this.traceIdx + 1);
          return;
        }
      }
      if (Math.hypot(ev.x - this.carPos.x, ev.y - this.carPos.y) <= 56) {
        this.draggingCar = true;
        soundEngine.playPop(1.2);
        return;
      }
      if (this.traceCompleteFreeDraw && ev.x >= 306 && ev.x <= 718 && ev.y >= 134 && ev.y <= 546) {
        this.freeDrawing = true;
        this.paintedPoints.push({ x: ev.x, y: ev.y, color: '#FFD166', brush: this.activeBrush });
        if (this.paintedPoints.length > 220) this.paintedPoints.shift();
        soundEngine.playPop(1.3);
      }
      return;
    }

    if (ev.x >= LOGICAL_W - 210 && ev.x <= LOGICAL_W - 45 && ev.y >= 642 && ev.y <= 692) {
      this.setupWordPuzzle(this.puzzleIdx + 1);
      return;
    }
    this.sandbox?.startDrag(ev.id, ev.x, ev.y);
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.mode === 'trace' && this.freeDrawing) {
      if (ev.x >= 306 && ev.x <= 718 && ev.y >= 134 && ev.y <= 546) {
        this.paintedPoints.push({ x: ev.x, y: ev.y, color: '#FFD166', brush: this.activeBrush });
        if (this.paintedPoints.length > 220) this.paintedPoints.shift();
      }
      return;
    }
    if (this.mode === 'trace' && this.draggingCar) {
      const entry = this.getCurrentTraceLetter();
      const stroke = entry.strokes[this.strokeIdx];
      if (!stroke) return;
      const nextIdx = Math.min(stroke.length - 1, this.strokeProgress + 1);
      const targetPt = this.traceToScreen(stroke[nextIdx]);
      if (Math.hypot(ev.x - targetPt.x, ev.y - targetPt.y) < 48) {
        this.carPos = targetPt;
        this.paintedPoints.push({ ...targetPt, color: entry.color, brush: this.activeBrush });
        this.strokeProgress = nextIdx;
        soundEngine.playMarimba(nextIdx % 6, 0.14);
        this.app.particles.burstStars(targetPt.x, targetPt.y, 4);

        if (this.strokeProgress >= stroke.length - 1) {
          if (this.strokeIdx < entry.strokes.length - 1) {
            this.strokeIdx += 1;
            this.strokeProgress = 0;
            this.carPos = this.traceToScreen(entry.strokes[this.strokeIdx][0]);
            this.draggingCar = false;
            narration.speak('Giỏi lắm! Nét tiếp theo nha!', {
              clipId: 'letters_trace_next',
              priority: 'chatter',
            });
          } else {
            this.draggingCar = false;
            this.traceCompleteFreeDraw = true;
            store.markLetterTraced(entry.letter);
            store.addStars('letters', 1);
            soundEngine.playPartyHorn();
            this.app.particles.burstConfetti(512, 340, 26);
            this.app.particles.emitFloatingText(512, 160, 'TÔ TỰ DO!', '#2A9D8F');
            void narration.celebrate(`Tuyệt vời! Bé đã tô xong chữ ${entry.spokenName}!`);
          }
        }
      }
      return;
    }
    this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.draggingCar = false;
    this.freeDrawing = false;
    this.sandbox?.endDrag(ev.id);
  }
}
