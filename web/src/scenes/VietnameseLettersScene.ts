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
  drawRoundedCard,
  drawWoodBlock,
  roundRectPath,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';

type LetterMode = 'blocks' | 'trace' | 'word';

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

  private traceIdx = 0;
  private strokeIdx = 0;
  private strokeProgress = 0;
  private draggingCar = false;
  private carPos = { x: 0, y: 0 };
  private paintedPoints: Array<{ x: number; y: number; color: string }> = [];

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
    } else if (next === 'trace') {
      this.setupTraceLetter(this.traceIdx);
    } else {
      this.setupWordPuzzle(this.puzzleIdx);
    }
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
      gravityY: 1.0,
      particles: this.app.particles,
      bounds: { left: 40, top: 120, right: LOGICAL_W - 40, bottom: 622 },
    });
    const table = Matter.Bodies.rectangle(LOGICAL_W / 2, 650, LOGICAL_W + 400, 56, {
      isStatic: true,
      friction: 0.7,
    });
    this.sandbox.addBody(table, { kind: 'table', material: 'wood', draggable: false });

    const start = this.page * this.pageSize;
    const slice = VIETNAMESE_LETTERS.slice(start, start + this.pageSize);
    this.selectedLetterIdx = start;
    this.blockBodies = [];

    slice.forEach((entry, i) => {
      const globalIdx = start + i;
      const bx = 250 + i * 155;
      const by = 430 + (i % 2) * 35;
      const body = Matter.Bodies.rectangle(bx, by, 98, 98, {
        restitution: 0.35,
        friction: 0.55,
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
    const boardX = 360;
    const boardY = 132;
    const boardSize = 430;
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
      gravityY: 0.9,
      particles: this.app.particles,
      bounds: { left: 40, top: 120, right: LOGICAL_W - 40, bottom: 625 },
    });
    const shelf = Matter.Bodies.rectangle(LOGICAL_W / 2, 650, LOGICAL_W + 400, 56, {
      isStatic: true,
      friction: 0.65,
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
      const body = Matter.Bodies.rectangle(tx, 500, 92, 92, {
        restitution: 0.35,
        friction: 0.5,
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
    this.sandbox?.step(dt);

    if (this.mode === 'word' && this.sandbox) {
      const puzzle = this.getCurrentPuzzle();
      const slotW = 104;
      const startX = LOGICAL_W / 2 - (puzzle.letters.length * (slotW + 18) - 18) / 2 + slotW / 2;
      const slotY = 362;

      for (let t = this.wordTiles.length - 1; t >= 0; t--) {
        const tile = this.wordTiles[t];
        const label = getBodyMeta(tile)?.label ?? '';
        for (let s = 0; s < puzzle.letters.length; s++) {
          if (this.wordSlots[s] !== null) continue;
          if (label !== puzzle.letters[s]) continue;
          const sx = startX + s * (slotW + 18);
          const dist = Math.hypot(tile.position.x - sx, tile.position.y - slotY);
          // Subtle magnetic pull when close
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
              this.app.particles.burstConfetti(LOGICAL_W / 2, 260, 24);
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
    fillFullGround(ctx, 622, '#E6C28F', INK);

    this.renderModeBar(ctx);

    if (this.mode === 'blocks') {
      this.renderBlocksMode(ctx, time);
    } else if (this.mode === 'trace') {
      this.renderTraceMode(ctx, time);
    } else {
      this.renderWordMode(ctx, time);
    }
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    // Cozy pastel paper bunting along upper corners
    const flags = [
      { x: 106, c: '#FFADAD' },
      { x: 142, c: '#FFD166' },
      { x: 178, c: '#7BDFF2' },
      { x: 902, c: '#A8DADC' },
      { x: 938, c: '#FFD166' },
      { x: 974, c: '#FFADAD' },
    ];
    ctx.save();
    for (const f of flags) {
      ctx.fillStyle = f.c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(f.x, 0);
      ctx.lineTo(f.x + 28, 0);
      ctx.lineTo(f.x + 14, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    const tabs: Array<{ id: LetterMode; label: string }> = [
      { id: 'blocks', label: '29 Chữ Cái' },
      { id: 'trace', label: 'Bé Tập Tô' },
      { id: 'word', label: 'Ghép Từ Vui' },
    ];
    tabs.forEach((t, i) => {
      const x = 260 + i * 205;
      const active = this.mode === t.id;
      drawRoundedCard(ctx, x, 20, 188, 52, 20, active ? '#FFD166' : '#FFFDF7', INK, active ? 5 : 3);
      drawCrispText(ctx, t.label, x + 94, 47, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private renderBlocksMode(ctx: CanvasRenderingContext2D, time: number): void {
    const entry = VIETNAMESE_LETTERS[this.selectedLetterIdx] ?? VIETNAMESE_LETTERS[0];
    const hideQuizAnswer = this.level === 3 && this.quizTargetIdx !== null;
    drawRoundedCard(ctx, 270, 118, 740, 196, 28, '#FFFDF9', INK, 6);

    if (hideQuizAnswer) {
      drawCrispText(ctx, '?', 392, 222, {
        size: 112,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#F26B5B',
        outlineColor: INK,
        outlineWidth: 8,
      });
      drawCrispText(ctx, 'Nghe & Tìm Chữ!', 680, 188, {
        size: 32,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#E63946',
      });
      drawCrispText(ctx, 'Chạm khung này để nghe lại câu hỏi nha!', 680, 232, {
        size: 18,
        weight: 700,
        font: FONT_BODY,
        color: '#5E4F45',
      });
    } else {
      // Crisp Baloo 2 Letter (stroke BEFORE fill!)
      drawCrispText(ctx, entry.letter, 392, 222, {
        size: 112,
        weight: 800,
        font: FONT_DISPLAY,
        color: entry.color,
        outlineColor: INK,
        outlineWidth: 8,
      });

      drawLetterArt(ctx, entry.artKey, 548, 214, 116, time);

      drawCrispText(ctx, entry.word, 642, 184, {
        size: 32,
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
      this.drawWrapped(ctx, entry.sentence, 642, 228, 336, 25);
      ctx.restore();
    }

    // Tap speaker hint
    drawCrispText(ctx, 'Chạm để nghe lại', 918, 294, {
      size: 13,
      weight: 700,
      font: FONT_BODY,
      color: '#8A7B6D',
    });

    const totalPages = Math.ceil(VIETNAMESE_LETTERS.length / this.pageSize);
    drawRoundedCard(ctx, 56, 368, 74, 74, 22, '#FFE599', INK, 4);
    drawRoundedCard(ctx, LOGICAL_W - 130, 368, 74, 74, 22, '#FFE599', INK, 4);
    drawCrispText(ctx, '<', 93, 405, { size: 32, font: FONT_DISPLAY });
    drawCrispText(ctx, '>', LOGICAL_W - 93, 405, { size: 32, font: FONT_DISPLAY });
    drawCrispText(
      ctx,
      this.level === 3 && this.quizTargetIdx !== null
        ? `Cấp 3: Tìm "${VIETNAMESE_LETTERS[this.quizTargetIdx].spokenName}"!`
        : `Trang ${this.page + 1}/${totalPages}`,
      LOGICAL_W / 2,
      598,
      {
        size: 16,
        font: FONT_DISPLAY,
        color: this.level === 3 ? '#E63946' : INK,
      }
    );

    // Quick 29-letter jump strip across bottom
    this.renderQuickLetterBar(ctx);

    for (const b of this.blockBodies) {
      const meta = getBodyMeta(b);
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      drawWoodBlock(ctx, 98, 98, meta?.color ?? '#FFD166', meta?.label, 18);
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

    drawRoundedCard(ctx, 360, 132, 430, 430, 32, '#FFFDF9', INK, 6);
    drawRoundedCard(ctx, 840, 160, 320, 365, 28, '#FFF5E1', INK, 5);
    drawLetterArt(ctx, entry.artKey, 1000, 274, 128, time);

    drawCrispText(ctx, entry.word, 1000, 386, {
      size: 28,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    drawCrispText(
      ctx,
      traced ? 'Đã tập tô xong!' : `Nét ${this.strokeIdx + 1}/${entry.strokes.length}`,
      1000,
      428,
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

    // Pulsing guide ring at next checkpoint
    const curStroke = entry.strokes[this.strokeIdx];
    if (curStroke) {
      const nextPt = this.traceToScreen(
        curStroke[Math.min(curStroke.length - 1, this.strokeProgress + 1)]
      );
      const pulseR = 16 + Math.sin(time * 5) * 4;
      ctx.strokeStyle = 'rgba(242, 107, 91, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(nextPt.x, nextPt.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Checkered Finish Flag at end of current stroke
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

    // Rainbow glowing paint trail!
    const rainbow = ['#FF6B6B', '#FFB703', '#FFD166', '#6BCB77', '#4ECDC4', '#5AA9E6', '#9B7EDE'];
    this.paintedPoints.forEach((p, idx) => {
      ctx.fillStyle = rainbow[idx % rainbow.length];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Mini toy car guide aligned gently along stroke tangent
    let carAngle = 0;
    if (curStroke && curStroke.length >= 2) {
      const p0 = this.traceToScreen(curStroke[Math.min(curStroke.length - 2, this.strokeProgress)]);
      const p1 = this.traceToScreen(curStroke[Math.min(curStroke.length - 1, this.strokeProgress + 1)]);
      carAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    }
    ctx.save();
    ctx.translate(this.carPos.x, this.carPos.y);
    ctx.rotate(carAngle);
    ctx.fillStyle = '#F26B5B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, -20, -14, 40, 28, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawRoundedCard(ctx, 215, 315, 100, 68, 22, '#FFE599', INK, 4);
    drawRoundedCard(ctx, 840, 545, 150, 52, 18, '#7BDFF2', INK, 4);
    drawRoundedCard(ctx, 1010, 545, 150, 52, 18, '#FFD166', INK, 4);
    drawCrispText(ctx, '< Trước', 265, 350, { size: 20, font: FONT_DISPLAY });
    drawCrispText(ctx, 'Tô lại', 915, 572, { size: 20, font: FONT_DISPLAY });
    drawCrispText(ctx, 'Chữ sau >', 1085, 572, { size: 20, font: FONT_DISPLAY });
    this.renderQuickLetterBar(ctx);
  }

  private renderWordMode(ctx: CanvasRenderingContext2D, time: number): void {
    const puzzle = this.getCurrentPuzzle();
    // Progress pill ribbon for Word Puzzles
    drawRoundedCard(ctx, 180, 146, 128, 36, 14, '#FFFDF7', INK, 2.5);
    drawCrispText(ctx, `Từ ${this.puzzleIdx + 1}/${this.activePuzzlePool.length}`, 244, 165, {
      size: 15,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#2A9D8F',
    });

    const celebrateHop = this.wordSlots.every((v) => v !== null) ? -Math.abs(Math.sin(time * 9)) * 12 : 0;
    drawRoundedCard(ctx, LOGICAL_W / 2 - 140, 142 + celebrateHop, 280, 150, 26, '#FFFDF9', INK, 5);
    drawLetterArt(ctx, puzzle.artKey, LOGICAL_W / 2, 204 + celebrateHop, 90, time);
    drawCrispText(ctx, puzzle.spokenWord.toUpperCase(), LOGICAL_W / 2, 268 + celebrateHop, {
      size: 22,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    const slotW = 104;
    const startX = LOGICAL_W / 2 - (puzzle.letters.length * (slotW + 18) - 18) / 2;
    const slotY = 310;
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
        // Lv.3 hides faint letter hint so older kids recall spelling from memory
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
    if (ev.y >= 20 && ev.y <= 72) {
      if (ev.x >= 260 && ev.x <= 448) {
        soundEngine.playPop();
        this.switchMode('blocks');
        return;
      }
      if (ev.x >= 465 && ev.x <= 653) {
        soundEngine.playPop();
        this.switchMode('trace');
        return;
      }
      if (ev.x >= 670 && ev.x <= 858) {
        soundEngine.playPop();
        this.switchMode('word');
        return;
      }
    }

    // Quick 29-letter jump bar hit-test (blocks & trace)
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
      if (ev.x >= 56 && ev.x <= 130 && ev.y >= 368 && ev.y <= 442) {
        this.page = (this.page - 1 + totalPages) % totalPages;
        soundEngine.playWoodClack(0.7, 1.1);
        this.setupBlocksPage();
        if (this.level === 3) this.pickBlocksQuizTarget();
        return;
      }
      if (ev.x >= LOGICAL_W - 130 && ev.x <= LOGICAL_W - 56 && ev.y >= 368 && ev.y <= 442) {
        this.page = (this.page + 1) % totalPages;
        soundEngine.playWoodClack(0.7, 1.2);
        this.setupBlocksPage();
        if (this.level === 3) this.pickBlocksQuizTarget();
        return;
      }

      if (ev.x >= 270 && ev.x <= 1010 && ev.y >= 118 && ev.y <= 314) {
        const readIdx = this.level === 3 && this.quizTargetIdx !== null ? this.quizTargetIdx : this.selectedLetterIdx;
        const entry = VIETNAMESE_LETTERS[readIdx];
        soundEngine.playMarimba(3);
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
              void narration.encourage('Chưa đúng rồi, chọn lại nha!');
            }
          } else {
            this.app.particles.burstStars(hit.position.x, hit.position.y, 6);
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
      if (ev.x >= 215 && ev.x <= 315 && ev.y >= 315 && ev.y <= 383) {
        soundEngine.playPop();
        this.setupTraceLetter(this.traceIdx - 1);
        return;
      }
      if (ev.x >= 840 && ev.x <= 990 && ev.y >= 545 && ev.y <= 597) {
        soundEngine.playPop();
        this.setupTraceLetter(this.traceIdx);
        return;
      }
      if (ev.x >= 1010 && ev.x <= 1160 && ev.y >= 545 && ev.y <= 597) {
        soundEngine.playPop();
        this.setupTraceLetter(this.traceIdx + 1);
        return;
      }

      if (Math.hypot(ev.x - this.carPos.x, ev.y - this.carPos.y) <= 70) {
        this.draggingCar = true;
        soundEngine.playCarHorn();
      }
      return;
    }

    if (this.mode === 'word') {
      if (ev.x >= LOGICAL_W - 210 && ev.x <= LOGICAL_W - 45 && ev.y >= 642 && ev.y <= 692) {
        soundEngine.playPop();
        this.setupWordPuzzle(this.puzzleIdx + 1);
        return;
      }
      if (ev.x >= LOGICAL_W / 2 - 140 && ev.x <= LOGICAL_W / 2 + 140 && ev.y >= 142 && ev.y <= 292) {
        const p = this.getCurrentPuzzle();
        const gIdx = WORD_PUZZLES.indexOf(p);
        narration.speak(`Từ ${p.spokenWord}`, { clipId: gIdx >= 0 ? `word_${gIdx}` : undefined });
        return;
      }
      this.sandbox?.startDrag(ev.id, ev.x, ev.y);
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.mode === 'trace' && this.draggingCar) {
      const entry = this.getCurrentTraceLetter();
      const stroke = entry.strokes[this.strokeIdx];
      if (!stroke || stroke.length < 2) return;

      const nextPtIdx = Math.min(stroke.length - 1, this.strokeProgress + 1);
      const targetScreen = this.traceToScreen(stroke[nextPtIdx]);
      const prevScreen = this.traceToScreen(stroke[this.strokeProgress]);

      const distToSegment = Math.hypot(ev.x - targetScreen.x, ev.y - targetScreen.y);
      const distFromPrev = Math.hypot(ev.x - prevScreen.x, ev.y - prevScreen.y);
      if (distToSegment < 165 || distFromPrev < 165) {
        this.carPos.x = this.carPos.x * 0.45 + ev.x * 0.55;
        this.carPos.y = this.carPos.y * 0.45 + ev.y * 0.55;
        const rainbow = ['#FF6B6B', '#FFB703', '#6BCB77', '#5AA9E6', '#9B7EDE'];
        this.paintedPoints.push({
          x: this.carPos.x,
          y: this.carPos.y,
          color: rainbow[this.paintedPoints.length % rainbow.length],
        });
      }

      if (Math.hypot(this.carPos.x - targetScreen.x, this.carPos.y - targetScreen.y) < 46) {
        this.strokeProgress += 1;
        soundEngine.playMarimba(this.strokeProgress, 0.16);
        if (this.strokeProgress >= stroke.length - 1) {
          this.strokeIdx += 1;
          this.strokeProgress = 0;
          if (this.strokeIdx >= entry.strokes.length) {
            this.draggingCar = false;
            store.markLetterTraced(entry.letter);
            store.addStars('letters', 1);
            this.app.particles.burstConfetti(575, 340, 22);
            void narration.celebrate(
              `Xuất sắc! Tô xong ${entry.spokenName} rồi!`,
              'math_good',
              `letter_${this.traceIdx}`
            );
          } else {
            this.carPos = this.traceToScreen(entry.strokes[this.strokeIdx][0]);
            this.draggingCar = false;
            soundEngine.playSnap();
            narration.speak('Giỏi lắm! Nét tiếp theo nha!', {
              clipId: 'letters_trace_next',
              priority: 'chatter',
            });
          }
        }
      }
      return;
    }

    this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.draggingCar = false;
    this.sandbox?.endDrag(ev.id);
  }
}
