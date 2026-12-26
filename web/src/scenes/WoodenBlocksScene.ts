import Matter from 'matter-js';
import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { PhysicsSandbox, getBodyMeta } from '../engine/physics';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { VIETNAMESE_LETTERS, WORD_PUZZLES } from '../data/vietnameseLetters';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawContactShadow,
  drawFeltPatch,
  drawGlossySphere,
  drawVocabIllustration,
  drawWoodBlockShape,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import { StaticLayerCache } from '../graphics/spriteCache';
import {
  BalanceScaleState,
  WordBoardState,
  addScaleBlock,
  clearScale,
  computeProjectedStrokeProgress,
  createBalanceScaleState,
  createWordBoardState,
  getScaleSums,
  removeScaleBlock,
  stepBalanceScale,
  tryPlaceWordTile,
} from '../toys/woodenBlocksLogic';

export type BlocksMode = 'tower' | 'letters' | 'balance';
export type LetterSubMode = 'trace' | 'word';

export class WoodenBlocksScene implements Scene {
  id: SceneId = 'blocks';
  title = 'Khối Gỗ Chữ & Số';

  private app!: GameApp;
  private mode: BlocksMode = 'tower';
  private letterSub: LetterSubMode = 'trace';

  // Mode 1: Physics wooden blocks tower
  private sandbox: PhysicsSandbox | null = null;
  private blockCount = 0;

  // Mode 2: Vietnamese letters tracing + magnetic word board
  private letterIdx = 0;
  private traceProgress: number[] = [];
  private isTracing = false;
  private wordState: WordBoardState = createWordBoardState(0);
  private draggingTileUid: number | null = null;
  private dragTilePos = { x: 0, y: 0 };

  // Mode 3: Montessori wooden balance scale (1..10)
  private scaleState: BalanceScaleState = createBalanceScaleState();
  private draggingWeight: number | null = null;
  private dragWeightPos = { x: 0, y: 0 };
  private backdropCache = new StaticLayerCache();

  setInitialSubMode(sub: string): void {
    if (sub === 'trace') {
      this.mode = 'letters';
      this.letterSub = 'trace';
    } else if (sub === 'word') {
      this.mode = 'letters';
      this.letterSub = 'word';
    } else if (sub === 'balance') {
      this.mode = 'balance';
    } else {
      this.mode = 'tower';
    }
  }

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('letters', 1);
    this.initTowerSandbox();
    this.resetLetterTrace();
    if (!app.hasSeenScene('blocks')) {
      app.markSceneSeen('blocks');
      narration.speak(
        'Khối gỗ chữ và số! Con xếp tháp, tô chữ cái hoặc đặt số lên cân gỗ nha!',
        { clipId: 'pok_toy_blocks', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.sandbox?.dispose();
    this.sandbox = null;
    this.draggingTileUid = null;
    this.draggingWeight = null;
    this.isTracing = false;
    this.backdropCache.clear();
  }

  getRepeatInstruction(): string {
    return 'Khối gỗ chữ và số! Con xếp tháp, tô chữ cái hoặc đặt số lên cân gỗ nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_blocks';
  }

  private initTowerSandbox(): void {
    this.sandbox?.dispose();
    this.sandbox = new PhysicsSandbox({
      gravityY: 1.55,
      particles: this.app?.particles,
      bounds: { left: 96, top: 82, right: 1184, bottom: 578 },
      enableFoley: true,
    });
    this.blockCount = 0;
    // Starter castle seated EXACTLY flush on floor y=578 (zero drop collapse!)
    this.spawnWoodBlock('rect', 566, 544, POK_PALETTE.terracotta);
    this.spawnWoodBlock('rect', 674, 544, POK_PALETTE.slateBlue);
    this.spawnWoodBlock('pillar', 620, 492, POK_PALETTE.woodDark);
    this.spawnWoodBlock('triangle', 620, 450, POK_PALETTE.ochre);
    // Decorative hollow wooden arch beside castle
    this.spawnWoodBlock('arch', 418, 546, POK_PALETTE.sage);
    this.spawnWoodBlock('circle', 816, 550, POK_PALETTE.rose);
  }

  private spawnWoodBlock(
    shape: 'rect' | 'pillar' | 'triangle' | 'circle' | 'arch',
    x: number,
    y: number,
    color: string
  ): void {
    if (!this.sandbox || this.blockCount >= 22) return;
    let body: Matter.Body;
    const opts: Matter.IBodyDefinition = {
      restitution: shape === 'circle' ? 0.56 : 0.04,
      friction: 0.78,
      frictionStatic: 0.95,
      density: shape === 'circle' ? 0.004 : 0.0028,
    };
    if (shape === 'circle') {
      body = Matter.Bodies.circle(x, y, 28, opts);
    } else if (shape === 'triangle') {
      // Exact upward-pointing isosceles triangle matching rendered shape pixel-for-pixel!
      body = Matter.Bodies.fromVertices(
        x,
        y,
        [[{ x: 0, y: -48 }, { x: 42, y: 24 }, { x: -42, y: 24 }]],
        opts
      );
    } else if (shape === 'pillar') {
      body = Matter.Bodies.rectangle(x, y, 180, 36, opts);
    } else if (shape === 'arch') {
      // Real hollow compound arch body (96x64 outer bbox) so balls roll right underneath!
      const topBar = Matter.Bodies.rectangle(x, y - 21, 96, 22, opts);
      const legL = Matter.Bodies.rectangle(x - 34, y + 11, 28, 42, opts);
      const legR = Matter.Bodies.rectangle(x + 34, y + 11, 28, 42, opts);
      body = Matter.Body.create({
        parts: [topBar, legL, legR],
        ...opts,
      });
    } else {
      body = Matter.Bodies.rectangle(x, y, 68, 68, { ...opts, chamfer: { radius: 8 } });
    }
    this.sandbox.addBody(body, {
      kind: shape,
      material: shape === 'circle' ? 'ball' : 'wood',
      draggable: true,
      color,
    });
    this.blockCount += 1;
  }

  private resetLetterTrace(): void {
    const entry = VIETNAMESE_LETTERS[this.letterIdx];
    this.traceProgress = entry.strokes.map(() => 0);
  }

  update(dt: number): void {
    if (this.mode === 'tower' && this.sandbox) {
      this.sandbox.step(dt);
    } else if (this.mode === 'balance') {
      const res = stepBalanceScale(this.scaleState, dt);
      if (res.justBalanced) {
        soundEngine.playBellChime(4, 0.24);
        this.app.particles.burstStars(640, 260, 10);
        narration.speak('Oa, hai bên cân bằng nhau rồi nè!', {
          clipId: 'pok_balance_equal',
          interrupt: true,
          priority: 'essential',
        });
      }
    }
  }

  onPointerDown(ev: PointerEventData): void {
    const modes: BlocksMode[] = ['tower', 'letters', 'balance'];
    for (let i = 0; i < 3; i++) {
      const mx = 360 + i * 190;
      if (ev.x >= mx && ev.x <= mx + 176 && ev.y >= 64 && ev.y <= 106) {
        this.mode = modes[i];
        soundEngine.playWoodClack(0.65, 1.15);
        return;
      }
    }

    if (this.mode === 'tower') {
      this.onTowerDown(ev);
    } else if (this.mode === 'letters') {
      this.onLettersDown(ev);
    } else {
      this.onBalanceDown(ev);
    }
  }

  private onTowerDown(ev: PointerEventData): void {
    const tray: Array<{ shape: 'rect' | 'pillar' | 'triangle' | 'circle' | 'arch'; color: string }> = [
      { shape: 'rect', color: POK_PALETTE.terracotta },
      { shape: 'rect', color: POK_PALETTE.slateBlue },
      { shape: 'pillar', color: POK_PALETTE.woodDark },
      { shape: 'triangle', color: POK_PALETTE.ochre },
      { shape: 'arch', color: POK_PALETTE.sage },
      { shape: 'circle', color: POK_PALETTE.rose },
    ];
    for (let i = 0; i < tray.length; i++) {
      const bx = 250 + i * 124;
      if (Math.hypot(ev.x - bx, ev.y - 636) <= 44) {
        this.spawnWoodBlock(tray[i].shape, 520 + (Math.random() - 0.5) * 260, 190, tray[i].color);
        soundEngine.playWoodClack(0.7, 1.2);
        return;
      }
    }
    if (ev.x >= 1006 && ev.x <= 1134 && ev.y >= 608 && ev.y <= 662) {
      this.initTowerSandbox();
      soundEngine.playPop(0.9);
      return;
    }
    this.sandbox?.startDrag(ev.id, ev.x, ev.y);
  }

  private onLettersDown(ev: PointerEventData): void {
    if (ev.x >= 146 && ev.x <= 274 && ev.y >= 136 && ev.y <= 178) {
      this.letterSub = 'trace';
      soundEngine.playWoodClack(0.5, 1.2);
      return;
    }
    if (ev.x >= 286 && ev.x <= 414 && ev.y >= 136 && ev.y <= 178) {
      this.letterSub = 'word';
      soundEngine.playWoodClack(0.5, 1.2);
      return;
    }

    if (this.letterSub === 'trace') {
      if (Math.hypot(ev.x - 196, ev.y - 386) <= 38) {
        this.letterIdx = (this.letterIdx - 1 + VIETNAMESE_LETTERS.length) % VIETNAMESE_LETTERS.length;
        this.resetLetterTrace();
        this.speakCurrentLetter();
        return;
      }
      if (Math.hypot(ev.x - 1084, ev.y - 386) <= 38) {
        this.letterIdx = (this.letterIdx + 1) % VIETNAMESE_LETTERS.length;
        this.resetLetterTrace();
        this.speakCurrentLetter();
        return;
      }
      if (Math.hypot(ev.x - 892, ev.y - 360) <= 104) {
        this.speakCurrentLetter();
        return;
      }
      this.isTracing = true;
      this.advanceTrace(ev.x, ev.y);
    } else {
      if (Math.hypot(ev.x - 196, ev.y - 336) <= 38) {
        this.wordState = createWordBoardState(this.wordState.puzzleIndex - 1);
        soundEngine.playCardFlip();
        return;
      }
      if (Math.hypot(ev.x - 1084, ev.y - 336) <= 38) {
        this.wordState = createWordBoardState(this.wordState.puzzleIndex + 1);
        soundEngine.playCardFlip();
        return;
      }
      for (const tile of this.wordState.tiles) {
        if (tile.placedSlotIndex !== null) continue;
        if (Math.hypot(ev.x - tile.trayX, ev.y - tile.trayY) <= 50) {
          this.draggingTileUid = tile.uid;
          this.dragTilePos = { x: ev.x, y: ev.y };
          soundEngine.playPop(1.1);
          return;
        }
      }
      if (Math.hypot(ev.x - 640, ev.y - 238) <= 84) {
        narration.speak(this.wordState.puzzle.spokenWord, {
          clipId: `word_${this.wordState.puzzleIndex}`,
          interrupt: true,
          priority: 'essential',
        });
      }
    }
  }

  private speakCurrentLetter(): void {
    const entry = VIETNAMESE_LETTERS[this.letterIdx];
    soundEngine.playMarimba(this.letterIdx % 7, 0.16);
    narration.speak(`${entry.spokenName}. ${entry.word}.`, {
      clipId: `letter_${this.letterIdx}`,
      interrupt: true,
      priority: 'essential',
    });
  }

  private advanceTrace(x: number, y: number): void {
    const entry = VIETNAMESE_LETTERS[this.letterIdx];
    const boxX = 360;
    const boxY = 200;
    const boxS = 320;
    const normX = (x - boxX) / boxS;
    const normY = (y - boxY) / boxS;

    // Continuous segment projection tracing on current active stroke
    for (let s = 0; s < entry.strokes.length; s++) {
      if (this.traceProgress[s] >= 1) continue;
      const res = computeProjectedStrokeProgress(entry.strokes[s], normX, normY, this.traceProgress[s], 0.18);
      if (res.advanced) {
        this.traceProgress[s] = res.nextProgress;
        soundEngine.playBrushSand();
        if (this.traceProgress.every((p) => p >= 1)) {
          store.markLetterTraced(entry.letter);
          this.app.particles.burstStars(boxX + boxS * 0.5, boxY + boxS * 0.5, 10);
          this.speakCurrentLetter();
        }
      }
      break;
    }
  }

  private onBalanceDown(ev: PointerEventData): void {
    if (ev.x >= 1030 && ev.x <= 1164 && ev.y >= 134 && ev.y <= 178) {
      clearScale(this.scaleState);
      soundEngine.playPop(0.8);
      return;
    }

    for (const side of ['left', 'right'] as const) {
      const pan = this.scaleState[side];
      const panPos = this.getPanCenter(side);
      for (let i = 0; i < pan.length; i++) {
        const row = Math.floor(i / 3);
        const col = i % 3;
        const countInRow = Math.min(3, pan.length - row * 3);
        const bx = panPos.x + (col - (countInRow - 1) * 0.5) * 44;
        const by = panPos.y - 26 - row * 42;
        if (Math.hypot(ev.x - bx, ev.y - by) <= 24) {
          removeScaleBlock(this.scaleState, pan[i].uid);
          soundEngine.playPop(0.85);
          return;
        }
      }
    }

    for (let v = 1; v <= 10; v++) {
      const wx = 196 + (v - 1) * 98;
      if (Math.hypot(ev.x - wx, ev.y - 618) <= 40) {
        this.draggingWeight = v;
        this.dragWeightPos = { x: ev.x, y: ev.y };
        soundEngine.playWoodClack(0.5, 0.9 + v * 0.05);
        narration.speak(String(v), {
          clipId: `num_${v}`,
          interrupt: true,
          priority: 'essential',
        });
        return;
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.mode === 'tower') {
      this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
    } else if (this.mode === 'letters') {
      if (this.isTracing) this.advanceTrace(ev.x, ev.y);
      if (this.draggingTileUid !== null) {
        this.dragTilePos = { x: ev.x, y: ev.y };
      }
    } else if (this.draggingWeight !== null) {
      this.dragWeightPos = { x: ev.x, y: ev.y };
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.mode === 'tower') {
      this.sandbox?.endDrag(ev.id);
    } else if (this.mode === 'letters') {
      this.isTracing = false;
      if (this.draggingTileUid !== null) {
        const uid = this.draggingTileUid;
        this.draggingTileUid = null;
        const count = this.wordState.puzzle.letters.length;
        const startX = 640 - ((count - 1) * 124) * 0.5;
        for (let i = 0; i < count; i++) {
          const sx = startX + i * 124;
          if (Math.hypot(ev.x - sx, ev.y - 404) <= 66) {
            const res = tryPlaceWordTile(this.wordState, uid, i);
            if (res.accepted) {
              soundEngine.playSnap();
              this.app.particles.emitChimeRing(sx, 404, POK_PALETTE.sage);
              if (res.completedNow) {
                soundEngine.playBellChime(5, 0.24);
                narration.speak(this.wordState.puzzle.spokenWord, {
                  clipId: `word_${this.wordState.puzzleIndex}`,
                  interrupt: true,
                  priority: 'essential',
                });
              }
            } else {
              soundEngine.playGentleTryAgain();
            }
            break;
          }
        }
      }
    } else if (this.draggingWeight !== null) {
      const val = this.draggingWeight;
      this.draggingWeight = null;
      const leftPan = this.getPanCenter('left');
      const rightPan = this.getPanCenter('right');
      const dLeft = Math.hypot(ev.x - leftPan.x, ev.y - leftPan.y);
      const dRight = Math.hypot(ev.x - rightPan.x, ev.y - rightPan.y);
      if (dLeft <= 125 && dLeft <= dRight) {
        if (addScaleBlock(this.scaleState, 'left', val)) {
          soundEngine.playWoodClack(0.75, 0.9 + val * 0.04);
        }
      } else if (dRight <= 125) {
        if (addScaleBlock(this.scaleState, 'right', val)) {
          soundEngine.playWoodClack(0.75, 0.9 + val * 0.04);
        }
      }
    }
  }

  private getPanCenter(side: 'left' | 'right'): { x: number; y: number } {
    const dir = side === 'left' ? -1 : 1;
    const arm = 250;
    return {
      x: 640 + Math.cos(this.scaleState.angle) * arm * dir,
      y: 356 + Math.sin(this.scaleState.angle) * arm * dir + 56,
    };
  }

  private drawModeTabs(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{ id: BlocksMode; label: string }> = [
      { id: 'tower', label: 'Xây Tháp Gỗ' },
      { id: 'letters', label: 'Chữ Cái & Từ' },
      { id: 'balance', label: 'Cân Số 1–10' },
    ];
    tabs.forEach((tab, i) => {
      const mx = 360 + i * 190;
      const active = this.mode === tab.id;
      drawWoodPanel(ctx, mx, 64, 176, 40, 14, {
        fill: active ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
        shadowOffset: active ? 2 : 3,
        depth: active ? 2 : 4,
        borderWidth: 2.5,
      });
      drawCrispText(ctx, tab.label, mx + 88, 84, { size: 15, weight: 800, font: FONT_DISPLAY, color: INK });
    });
  }

  private drawLetterSubTabs(ctx: CanvasRenderingContext2D): void {
    drawWoodPanel(ctx, 146, 136, 128, 40, 14, {
      fill: this.letterSub === 'trace' ? POK_PALETTE.sage : POK_PALETTE.feltCream,
      shadowOffset: 2,
      depth: 3,
      borderWidth: 2.4,
    });
    drawCrispText(ctx, 'Tô chữ gỗ', 210, 156, {
      size: 14,
      weight: 800,
      font: FONT_DISPLAY,
      color: this.letterSub === 'trace' ? '#FFFDF7' : INK,
    });

    drawWoodPanel(ctx, 286, 136, 128, 40, 14, {
      fill: this.letterSub === 'word' ? POK_PALETTE.sage : POK_PALETTE.feltCream,
      shadowOffset: 2,
      depth: 3,
      borderWidth: 2.4,
    });
    drawCrispText(ctx, 'Ghép từ', 350, 156, {
      size: 14,
      weight: 800,
      font: FONT_DISPLAY,
      color: this.letterSub === 'word' ? '#FFFDF7' : INK,
    });
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.mode === 'tower') {
      this.renderTower(ctx);
    } else if (this.mode === 'letters') {
      this.renderLetters(ctx, time);
    } else {
      this.renderBalance(ctx);
    }
  }

  private renderTower(ctx: CanvasRenderingContext2D): void {
    const b = getVisibleWorldBounds();
    this.app.drawStaticLayer(ctx, this.backdropCache, 'tower', (octx) => {
      fillLinenBackdrop(octx, b, 'morning');
      this.drawModeTabs(octx);
      drawWoodPanel(octx, 92, 578, 1096, 20, 8, { fill: POK_PALETTE.walnut, shadowOffset: 3, depth: 3, borderWidth: 2.6 });

      drawWoodPanel(octx, 168, 598, 984, 78, 18, { fill: POK_PALETTE.woodLight, shadowOffset: 4, depth: 5, borderWidth: 2.8 });
      const tray: Array<{ shape: 'rect' | 'pillar' | 'triangle' | 'circle' | 'arch'; color: string }> = [
        { shape: 'rect', color: POK_PALETTE.terracotta },
        { shape: 'rect', color: POK_PALETTE.slateBlue },
        { shape: 'pillar', color: POK_PALETTE.woodDark },
        { shape: 'triangle', color: POK_PALETTE.ochre },
        { shape: 'arch', color: POK_PALETTE.sage },
        { shape: 'circle', color: POK_PALETTE.rose },
      ];
      tray.forEach((item, i) => {
        const bx = 250 + i * 124;
        drawWoodBlockShape(
          octx,
          item.shape,
          bx,
          item.shape === 'triangle' ? 644 : 636,
          item.shape === 'pillar' ? 76 : 48,
          item.shape === 'pillar' ? 24 : 42,
          item.color
        );
      });
      drawWoodPanel(octx, 1006, 610, 128, 52, 14, { fill: POK_PALETTE.feltRose, shadowOffset: 2, depth: 3, borderWidth: 2.4 });
      drawCrispText(octx, 'Xếp lại', 1070, 636, { size: 16, weight: 800, font: FONT_DISPLAY, color: INK });
    });

    if (this.sandbox) {
      const bodies = this.sandbox.world.bodies;
      for (let idx = 0; idx < bodies.length; idx++) {
        const body = bodies[idx];
        if (body.isStatic) continue;
        const meta = getBodyMeta(body);
        const col = meta?.color ?? POK_PALETTE.woodMid;
        const kind = meta?.kind ?? 'rect';
        if (kind === 'triangle') {
          ctx.save();
          ctx.fillStyle = col;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.6;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          body.vertices.forEach((v, vIdx) => {
            if (vIdx === 0) ctx.moveTo(v.x, v.y);
            else ctx.lineTo(v.x, v.y);
          });
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          continue;
        }
        const dims =
          kind === 'pillar'
            ? [180, 36]
            : kind === 'arch'
              ? [96, 64]
              : kind === 'circle'
                ? [56, 56]
                : [68, 68];
        drawWoodBlockShape(
          ctx,
          kind === 'pillar' ? 'pillar' : kind === 'arch' ? 'arch' : kind === 'circle' ? 'circle' : 'rect',
          body.position.x,
          body.position.y,
          dims[0],
          dims[1],
          col,
          body.angle
        );
      }
    }
  }

  private renderLetters(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    if (this.letterSub === 'trace') {
      const entry = VIETNAMESE_LETTERS[this.letterIdx];
      const boxX = 360;
      const boxY = 200;
      const boxS = 320;

      this.app.drawStaticLayer(ctx, this.backdropCache, `trace_${this.letterIdx}`, (octx) => {
        fillLinenBackdrop(octx, b, 'morning');
        this.drawModeTabs(octx);
        this.drawLetterSubTabs(octx);

        drawWoodPanel(octx, 280, 192, 460, 386, 26, { fill: POK_PALETTE.woodLight, shadowOffset: 6, depth: 6, borderWidth: 3.2, screws: true });
        drawFeltPatch(octx, 326, 208, 368, 352, 20, POK_PALETTE.paper);

        // Recessed wooden grooves
        entry.strokes.forEach((stroke) => {
          octx.save();
          octx.lineCap = 'round';
          octx.lineJoin = 'round';
          octx.strokeStyle = '#D9CEBF';
          octx.lineWidth = 34;
          octx.beginPath();
          stroke.forEach(([nx, ny], i) => {
            if (i === 0) octx.moveTo(boxX + nx * boxS, boxY + ny * boxS);
            else octx.lineTo(boxX + nx * boxS, boxY + ny * boxS);
          });
          octx.stroke();
          octx.restore();
        });

        drawWoodPanel(octx, 770, 224, 244, 304, 24, { fill: POK_PALETTE.paper, shadowOffset: 5, depth: 5, borderWidth: 3 });
        drawCrispText(octx, `${entry.letter} — ${entry.word}`, 892, 468, {
          size: 22,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });

        drawWoodPanel(octx, 162, 352, 68, 68, 34, { fill: POK_PALETTE.feltYellow, shadowOffset: 3, depth: 4, borderWidth: 2.8 });
        drawCrispText(octx, '←', 196, 386, { size: 28, weight: 800, color: INK });
        drawWoodPanel(octx, 1050, 352, 68, 68, 34, { fill: POK_PALETTE.feltYellow, shadowOffset: 3, depth: 4, borderWidth: 2.8 });
        drawCrispText(octx, '→', 1084, 386, { size: 28, weight: 800, color: INK });
      });

      // 2. Smooth partial stroke fills
      entry.strokes.forEach((stroke, sIdx) => {
        const prog = this.traceProgress[sIdx] ?? 0;
        if (prog <= 0) return;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const pts = this.slicePolyline(stroke, prog);
        ctx.strokeStyle = entry.color;
        ctx.lineWidth = 26;
        ctx.beginPath();
        pts.forEach(([nx, ny], i) => {
          if (i === 0) ctx.moveTo(boxX + nx * boxS, boxY + ny * boxS);
          else ctx.lineTo(boxX + nx * boxS, boxY + ny * boxS);
        });
        ctx.stroke();
        ctx.restore();
      });

      // 3. Friendly pulsing guide bead on top of the first incomplete stroke
      const guideIdx = entry.strokes.findIndex((_, sIdx) => (this.traceProgress[sIdx] ?? 0) < 1);
      if (guideIdx >= 0) {
        const gStroke = entry.strokes[guideIdx];
        const gProg = Math.max(0.001, this.traceProgress[guideIdx] ?? 0);
        const pts = this.slicePolyline(gStroke, gProg);
        const [gx, gy] = pts[pts.length - 1];
        const bx = boxX + gx * boxS;
        const by = boxY + gy * boxS;
        const pulse = 1 + Math.sin(time * 5) * 0.14;
        ctx.save();
        ctx.strokeStyle = 'rgba(242, 193, 78, 0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bx, by, 21 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawGlossySphere(ctx, bx, by, 14 * pulse, POK_PALETTE.ochre, 'wood');
      }

      drawVocabIllustration(ctx, entry.artKey, 892, 344, 134, time);
    } else {
      const placedKey = this.wordState.placed.map((x) => x ?? '_').join('');
      const stateKey = `word_${this.wordState.puzzleIndex}_${placedKey}`;
      this.app.drawStaticLayer(ctx, this.backdropCache, stateKey, (octx) => {
        fillLinenBackdrop(octx, b, 'morning');
        this.drawModeTabs(octx);
        this.drawLetterSubTabs(octx);

        drawWoodPanel(octx, 320, 148, 640, 340, 26, { fill: POK_PALETTE.woodLight, shadowOffset: 6, depth: 6, borderWidth: 3.2, screws: true });
        const count = this.wordState.puzzle.letters.length;
        const startX = 640 - ((count - 1) * 124) * 0.5;
        for (let i = 0; i < count; i++) {
          const sx = startX + i * 124;
          const filled = this.wordState.placed[i];
          drawWoodPanel(octx, sx - 48, 356, 96, 96, 18, {
            fill: filled ? POK_PALETTE.sage : '#E8DEC8',
            shadowOffset: 2,
            depth: filled ? 4 : 1,
            borderWidth: 2.8,
          });
          drawCrispText(octx, filled ?? this.wordState.puzzle.letters[i], sx, 405, {
            size: 44,
            weight: 800,
            font: FONT_DISPLAY,
            color: filled ? '#FFFDF7' : 'rgba(60,49,43,0.24)',
          });
        }

        drawWoodPanel(octx, 162, 302, 68, 68, 34, { fill: POK_PALETTE.feltYellow, shadowOffset: 3, depth: 4, borderWidth: 2.8 });
        drawCrispText(octx, '←', 196, 336, { size: 28, weight: 800, color: INK });
        drawWoodPanel(octx, 1050, 302, 68, 68, 34, { fill: POK_PALETTE.feltYellow, shadowOffset: 3, depth: 4, borderWidth: 2.8 });
        drawCrispText(octx, '→', 1084, 336, { size: 28, weight: 800, color: INK });
        drawCrispText(octx, `${this.wordState.puzzleIndex + 1}/${WORD_PUZZLES.length}`, 640, 646, {
          size: 16,
          weight: 800,
          color: POK_PALETTE.inkSoft,
        });
      });

      drawVocabIllustration(ctx, this.wordState.puzzle.artKey, 640, 238, 124, time);

      for (const tile of this.wordState.tiles) {
        if (tile.placedSlotIndex !== null || tile.uid === this.draggingTileUid) continue;
        drawWoodPanel(ctx, tile.trayX - 44, tile.trayY - 44, 88, 88, 16, {
          fill: POK_PALETTE.ochre,
          shadowOffset: 4,
          depth: 5,
          borderWidth: 2.8,
        });
        drawCrispText(ctx, tile.letter, tile.trayX, tile.trayY + 2, {
          size: 40,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      }
      if (this.draggingTileUid !== null) {
        const t = this.wordState.tiles.find((item) => item.uid === this.draggingTileUid);
        if (t) {
          drawWoodPanel(ctx, this.dragTilePos.x - 46, this.dragTilePos.y - 46, 92, 92, 16, {
            fill: POK_PALETTE.terracotta,
            shadowOffset: 6,
            depth: 5,
            borderWidth: 3,
          });
          drawCrispText(ctx, t.letter, this.dragTilePos.x, this.dragTilePos.y + 2, {
            size: 42,
            weight: 800,
            font: FONT_DISPLAY,
            color: '#FFFDF7',
          });
        }
      }
    }
  }

  private slicePolyline(stroke: Array<[number, number]>, progress01: number): Array<[number, number]> {
    if (stroke.length < 2) return stroke;
    const lens: number[] = [];
    let total = 0;
    for (let i = 0; i < stroke.length - 1; i++) {
      const l = Math.hypot(stroke[i + 1][0] - stroke[i][0], stroke[i + 1][1] - stroke[i][1]);
      lens.push(l);
      total += l;
    }
    const target = Math.max(0, Math.min(1, progress01)) * total;
    const out: Array<[number, number]> = [stroke[0]];
    let acc = 0;
    for (let i = 0; i < stroke.length - 1; i++) {
      if (acc + lens[i] >= target) {
        const t = lens[i] > 1e-6 ? (target - acc) / lens[i] : 0;
        out.push([
          stroke[i][0] + (stroke[i + 1][0] - stroke[i][0]) * t,
          stroke[i][1] + (stroke[i + 1][1] - stroke[i][1]) * t,
        ]);
        break;
      }
      out.push(stroke[i + 1]);
      acc += lens[i];
    }
    return out;
  }

  private renderBalance(ctx: CanvasRenderingContext2D): void {
    const b = getVisibleWorldBounds();
    this.app.drawStaticLayer(ctx, this.backdropCache, 'balance', (octx) => {
      fillLinenBackdrop(octx, b, 'morning');
      this.drawModeTabs(octx);

      drawWoodPanel(octx, 1030, 134, 134, 44, 14, { fill: POK_PALETTE.feltRose, shadowOffset: 3, depth: 4, borderWidth: 2.4 });
      drawCrispText(octx, 'Cân trống', 1097, 156, { size: 15, weight: 800, font: FONT_DISPLAY, color: INK });

      drawContactShadow(octx, 640, 520, 96, 12, 0.22);

      drawWoodPanel(octx, 134, 566, 1012, 104, 22, { fill: POK_PALETTE.woodLight, shadowOffset: 4, depth: 5, borderWidth: 3 });
      for (let v = 1; v <= 10; v++) {
        const wx = 196 + (v - 1) * 98;
        this.drawWeightTile(octx, v, wx, 618, 66);
      }
    });

    const sums = getScaleSums(this.scaleState);
    drawCrispText(
      ctx,
      sums.balanced ? `Bằng nhau: ${sums.leftSum} = ${sums.rightSum}!` : `${sums.leftSum}   vs   ${sums.rightSum}`,
      640,
      152,
      {
        size: 28,
        weight: 800,
        font: FONT_DISPLAY,
        color: sums.balanced ? POK_PALETTE.sageDark : INK,
      }
    );

    ctx.save();
    ctx.fillStyle = POK_PALETTE.walnut;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(640, 356);
    ctx.lineTo(592, 514);
    ctx.lineTo(688, 514);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.translate(640, 356);
    ctx.rotate(this.scaleState.angle);
    drawWoodPanel(ctx, -264, -12, 528, 24, 10, {
      fill: sums.balanced ? POK_PALETTE.sage : POK_PALETTE.woodDark,
      shadowOffset: 3,
      depth: 4,
      borderWidth: 2.8,
    });
    ctx.restore();
    drawGlossySphere(ctx, 640, 356, 13, POK_PALETTE.brass, 'wood');

    for (const side of ['left', 'right'] as const) {
      const panPos = this.getPanCenter(side);
      const anchorX = 640 + Math.cos(this.scaleState.angle) * 250 * (side === 'left' ? -1 : 1);
      const anchorY = 356 + Math.sin(this.scaleState.angle) * 250 * (side === 'left' ? -1 : 1);

      // Gentle drop target ring while dragging a weight tile
      if (this.draggingWeight !== null) {
        const hover = Math.hypot(this.dragWeightPos.x - panPos.x, this.dragWeightPos.y - panPos.y) <= 125;
        ctx.save();
        ctx.strokeStyle = hover ? POK_PALETTE.sage : 'rgba(130,98,66,0.35)';
        ctx.lineWidth = hover ? 4 : 2.2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(panPos.x, panPos.y - 24, 88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = POK_PALETTE.walnutDeep;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      ctx.lineTo(panPos.x - 56, panPos.y);
      ctx.moveTo(anchorX, anchorY);
      ctx.lineTo(panPos.x + 56, panPos.y);
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.brass;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      roundRectPath(ctx, panPos.x - 78, panPos.y - 6, 156, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const pan = this.scaleState[side];
      for (let i = 0; i < pan.length; i++) {
        const row = Math.floor(i / 3);
        const col = i % 3;
        const countInRow = Math.min(3, pan.length - row * 3);
        const bx = panPos.x + (col - (countInRow - 1) * 0.5) * 44;
        const by = panPos.y - 26 - row * 42;
        this.drawWeightTile(ctx, pan[i].value, bx, by, 38);
      }
    }

    if (this.draggingWeight !== null) {
      this.drawWeightTile(ctx, this.draggingWeight, this.dragWeightPos.x, this.dragWeightPos.y, 70);
    }
  }

  private drawWeightTile(ctx: CanvasRenderingContext2D, value: number, cx: number, cy: number, size: number): void {
    const colors = [
      POK_PALETTE.terracotta,
      POK_PALETTE.ochre,
      POK_PALETTE.sage,
      POK_PALETTE.slateBlue,
      POK_PALETTE.lavender,
    ];
    const col = colors[(value - 1) % colors.length];
    drawWoodPanel(ctx, cx - size * 0.5, cy - size * 0.5, size, size, Math.round(size * 0.22), {
      fill: col,
      shadowOffset: 3,
      depth: size >= 60 ? 4 : 2,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, String(value), cx, cy - size * 0.08, {
      size: Math.round(size * 0.48),
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });
    if (size >= 60) {
      const rows = value > 5 ? 2 : 1;
      for (let i = 0; i < value; i++) {
        const r = rows === 2 && i >= 5 ? 1 : 0;
        const c = r === 1 ? i - 5 : i;
        const cntInRow = rows === 2 ? (r === 1 ? value - 5 : 5) : value;
        const dx = (c - (cntInRow - 1) * 0.5) * 9;
        const dy = size * 0.26 + r * 8 - (rows === 2 ? 4 : 0);
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
