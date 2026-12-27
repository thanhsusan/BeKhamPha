import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  adjustHex,
  drawContactShadow,
  drawFeltPatch,
  drawGlossySphere,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import { StaticLayerCache } from '../graphics/spriteCache';
import {
  SHAPE_NAMES_VI,
  SHAPE_VOICE_IDS,
  SYMMETRY_COLORS,
  SYMMETRY_COLS,
  SYMMETRY_ROWS,
  SYMMETRY_SHAPES,
  SymmetryBoardState,
  SymmetryMode,
  TANGRAM_PUZZLES,
  TangramPieceState,
  TangramPuzzleState,
  TangramShapeKind,
  applySymmetryPreset,
  clearSymmetryBoard,
  createSymmetryBoardState,
  createTangramPuzzleState,
  eraseSymmetryTile,
  getShapeLocalVertices,
  getShapeRadius,
  placeSymmetryTile,
  rotateTangramPiece,
  stepSymmetryBoard,
  stepTangramPuzzle,
  trySnapTangramPiece,
} from '../toys/woodenTangramLogic';

type TangramSubMode = 'puzzle' | 'symmetry';

const BOARD_X = 448;
const BOARD_Y = 122;
const BOARD_W = 704;
const BOARD_H = 540;
const BOARD_CX = 800;
const BOARD_CY = 392;

const SYM_STEP = 48;
const SYM_ORIGIN_X = BOARD_CX - ((SYMMETRY_COLS - 1) * SYM_STEP) * 0.5;
const SYM_ORIGIN_Y = BOARD_CY - ((SYMMETRY_ROWS - 1) * SYM_STEP) * 0.5;

function tracePolygonPath(ctx: CanvasRenderingContext2D, pts: Array<{ x: number; y: number }>): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
    else ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
}

export class WoodenTangramScene implements Scene {
  id: SceneId = 'tangram';
  title = 'Tranh Ghép Hình Gỗ';

  private app!: GameApp;
  private subMode: TangramSubMode = 'puzzle';
  private puzzle: TangramPuzzleState = createTangramPuzzleState(0, BOARD_CX, BOARD_CY);
  private symmetry: SymmetryBoardState = createSymmetryBoardState();
  private dragPieceUid: number | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private paintingSymmetry = false;
  private lastSymCellKey = '';
  private backdropCache = new StaticLayerCache();
  private steamTimer = 0;
  private flameTimer = 0;

  setInitialSubMode(sub: string): void {
    if (sub === 'symmetry' || sub === 'puzzle') {
      this.subMode = sub;
    }
  }

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('math', 1);
    if (!app.hasSeenScene('tangram')) {
      app.markSceneSeen('tangram');
      narration.speak(
        'Tranh ghép hình gỗ! Con kéo các khối gỗ vào khung hình, hoặc sang bảng hoa đối xứng sáng tạo nha!',
        { clipId: 'pok_toy_tangram', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.dragPieceUid = null;
    this.paintingSymmetry = false;
    this.backdropCache.clear();
  }

  getRepeatInstruction(): string {
    return this.subMode === 'symmetry'
      ? 'Hoa gỗ đối xứng! Con chọn hình và màu rồi chạm vẽ hoa văn tuyệt đẹp nha!'
      : 'Tranh ghép hình gỗ! Con kéo các khối gỗ vào khung hình, hoặc sang bảng hoa đối xứng sáng tạo nha!';
  }

  getRepeatClipId(): string {
    return this.subMode === 'symmetry' ? 'pok_symmetry_intro' : 'pok_toy_tangram';
  }

  update(dt: number): void {
    if (this.subMode === 'puzzle') {
      stepTangramPuzzle(this.puzzle, dt);
      if (this.puzzle.completed) {
        if (this.puzzle.blueprint.id === 'house') {
          this.steamTimer += dt;
          if (this.steamTimer >= 0.48) {
            this.steamTimer = 0;
            this.app.particles.emitSteam(BOARD_CX - 76, BOARD_CY - 122, 1);
          }
        } else if (this.puzzle.blueprint.id === 'rocket') {
          this.flameTimer += dt;
          if (this.flameTimer >= 0.08) {
            this.flameTimer = 0;
            const hover = Math.sin(this.puzzle.completedTime * 3.2) * 10;
            this.app.particles.emitFlame(BOARD_CX, BOARD_CY + 178 + hover);
          }
        }
      }
    } else {
      stepSymmetryBoard(this.symmetry, dt);
    }
  }

  private switchSubMode(next: TangramSubMode): void {
    if (this.subMode === next) return;
    this.subMode = next;
    this.dragPieceUid = null;
    this.paintingSymmetry = false;
    soundEngine.playToggleClick(next === 'symmetry');
    if (next === 'symmetry') {
      narration.speak('Hoa gỗ đối xứng! Con chọn hình và màu rồi chạm vẽ hoa văn tuyệt đẹp nha!', {
        clipId: 'pok_symmetry_intro',
        priority: 'essential',
      });
    }
  }

  private loadPuzzle(index: number): void {
    this.dragPieceUid = null;
    this.puzzle = createTangramPuzzleState(index, BOARD_CX, BOARD_CY);
    this.puzzle.colorHint = true;
    soundEngine.playBellChime(index % 7, 0.2);
  }

  onPointerDown(ev: PointerEventData): void {
    // Top sub-mode switcher tabs (y = 58..98, centered cleanly below subtitle pill)
    if (ev.x >= 412 && ev.x <= 632 && ev.y >= 58 && ev.y <= 98) {
      this.switchSubMode('puzzle');
      return;
    }
    if (ev.x >= 648 && ev.x <= 868 && ev.y >= 58 && ev.y <= 98) {
      this.switchSubMode('symmetry');
      return;
    }

    if (this.subMode === 'puzzle') {
      this.onPuzzleDown(ev);
    } else {
      this.onSymmetryDown(ev);
    }
  }

  private onPuzzleDown(ev: PointerEventData): void {
    // Top-right Hint toggle next to tabs (x = 890..1082, y = 58..98)
    if (ev.x >= 890 && ev.x <= 1082 && ev.y >= 58 && ev.y <= 98) {
      this.puzzle.colorHint = !this.puzzle.colorHint;
      soundEngine.playToggleClick(this.puzzle.colorHint);
      return;
    }

    // Left tray bottom puzzle selector prev / next (y = 606..654)
    if (ev.x >= 132 && ev.x <= 200 && ev.y >= 606 && ev.y <= 654) {
      this.loadPuzzle(this.puzzle.puzzleIndex - 1);
      return;
    }
    if (ev.x >= 340 && ev.x <= 408 && ev.y >= 606 && ev.y <= 654) {
      this.loadPuzzle(this.puzzle.puzzleIndex + 1);
      return;
    }

    // When completed: tap "Tranh tiếp theo ▶" button or tap the living wooden toy!
    if (this.puzzle.completed) {
      if (ev.x >= 910 && ev.x <= 1126 && ev.y >= 596 && ev.y <= 644) {
        this.loadPuzzle(this.puzzle.puzzleIndex + 1);
        return;
      }
      if (ev.x >= BOARD_X && ev.x <= BOARD_X + BOARD_W && ev.y >= BOARD_Y && ev.y <= BOARD_Y + BOARD_H) {
        this.triggerLivingToyReaction(ev.x, ev.y);
        return;
      }
    }

    // Pick up unplaced wooden piece (iterate reverse for top Z-order)
    for (let i = this.puzzle.pieces.length - 1; i >= 0; i--) {
      const p = this.puzzle.pieces[i];
      if (p.placedSlotIndex !== null) continue;
      const r = getShapeRadius(p.shape, p.trayScale) + 12;
      if (Math.hypot(ev.x - p.x, ev.y - p.y) <= r) {
        this.dragPieceUid = p.uid;
        this.dragOffsetX = ev.x - p.x;
        this.dragOffsetY = ev.y - p.y;
        this.dragStartX = ev.x;
        this.dragStartY = ev.y;
        this.dragMoved = false;
        soundEngine.playWoodClack(0.55, 1.25);
        narration.speak(SHAPE_NAMES_VI[p.shape], {
          clipId: SHAPE_VOICE_IDS[p.shape],
          priority: 'essential',
        });
        return;
      }
    }
  }

  private triggerLivingToyReaction(x: number, y: number): void {
    this.puzzle.joyBounce = 1;
    switch (this.puzzle.blueprint.id) {
      case 'fish':
        soundEngine.playBubble();
        this.app.particles.emitFoam(x, y, 6);
        break;
      case 'boat':
        soundEngine.playSplash();
        this.app.particles.emitWater(x, y, -40, -120);
        this.app.particles.emitWater(x, y, 40, -110);
        break;
      case 'rocket':
        soundEngine.playRocketLaunch();
        this.app.particles.burstStars(BOARD_CX, BOARD_CY, 12);
        break;
      case 'house':
        soundEngine.playBellChime(4, 0.24);
        this.app.particles.burstHearts(BOARD_CX - 30, BOARD_CY - 20, 6);
        break;
      case 'butterfly':
        soundEngine.playMarimba(4, 0.26);
        this.app.particles.burstStars(BOARD_CX, BOARD_CY - 20, 10);
        break;
      case 'dino':
        soundEngine.playDinoRoar();
        this.app.particles.emitNote(BOARD_CX + 70, BOARD_CY - 120, POK_PALETTE.sageDark, true);
        break;
      case 'cat':
        soundEngine.playGiggle();
        this.app.particles.burstHearts(BOARD_CX, BOARD_CY - 50, 6);
        break;
      case 'duck':
        soundEngine.playSqueakDuck();
        this.app.particles.emitRipple(BOARD_CX + 10, BOARD_CY + 102, 'rgba(103,152,193,0.6)');
        break;
    }
  }

  private onSymmetryDown(ev: PointerEventData): void {
    // 3 Symmetry mode pills in top-right area (x = 886..1130 -> compact inside y=58..98)
    const symModes: SymmetryMode[] = ['free', 'mirror2', 'mandala4'];
    for (let i = 0; i < symModes.length; i++) {
      const mx = 886 + i * 82;
      if (ev.x >= mx && ev.x <= mx + 76 && ev.y >= 58 && ev.y <= 98) {
        this.symmetry.mode = symModes[i];
        soundEngine.playToggleClick(true);
        return;
      }
    }

    // Left tray: 6 Shape buttons (2 cols × 3 rows at x = 136 / 282, y = 166 + r*68)
    for (let i = 0; i < SYMMETRY_SHAPES.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const sx = 136 + col * 140;
      const sy = 166 + row * 68;
      if (ev.x >= sx && ev.x <= sx + 126 && ev.y >= sy && ev.y <= sy + 56) {
        this.symmetry.selectedShape = SYMMETRY_SHAPES[i];
        this.symmetry.eraserActive = false;
        soundEngine.playWoodClack(0.55, 1.3);
        narration.speak(SHAPE_NAMES_VI[SYMMETRY_SHAPES[i]], {
          clipId: SHAPE_VOICE_IDS[SYMMETRY_SHAPES[i]],
          priority: 'essential',
        });
        return;
      }
    }

    // Left tray: 6 Color spheres (2 rows × 3 cols at x = 168 + col*98, y = 416 + row*60)
    for (let i = 0; i < SYMMETRY_COLORS.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = 168 + col * 98;
      const cy = 416 + row * 58;
      if (Math.hypot(ev.x - cx, ev.y - cy) <= 28) {
        this.symmetry.selectedColor = SYMMETRY_COLORS[i];
        this.symmetry.eraserActive = false;
        soundEngine.playPop(1.0 + i * 0.08);
        return;
      }
    }

    // Left tray: Tool buttons (y = 536 & y = 594)
    if (ev.x >= 136 && ev.x <= 262 && ev.y >= 534 && ev.y <= 578) {
      this.symmetry.eraserActive = !this.symmetry.eraserActive;
      soundEngine.playToggleClick(this.symmetry.eraserActive);
      return;
    }
    if (ev.x >= 274 && ev.x <= 400 && ev.y >= 534 && ev.y <= 578) {
      this.symmetry.spinning = !this.symmetry.spinning;
      soundEngine.playToggleClick(this.symmetry.spinning);
      return;
    }
    if (ev.x >= 136 && ev.x <= 262 && ev.y >= 594 && ev.y <= 640) {
      applySymmetryPreset(this.symmetry, this.symmetry.activePresetIndex + 1);
      soundEngine.playBellChime(5, 0.22);
      this.app.particles.burstStars(BOARD_CX, BOARD_CY, 10);
      return;
    }
    if (ev.x >= 274 && ev.x <= 400 && ev.y >= 594 && ev.y <= 640) {
      clearSymmetryBoard(this.symmetry);
      soundEngine.playWoodClack(0.55, 0.85);
      return;
    }

    // Pegboard painting
    const cell = this.findSymmetryCell(ev.x, ev.y);
    if (cell) {
      this.paintingSymmetry = true;
      this.lastSymCellKey = `${cell.col},${cell.row}`;
      this.applySymmetryStroke(cell.col, cell.row);
    }
  }

  private applySymmetryStroke(col: number, row: number): void {
    const px = SYM_ORIGIN_X + col * SYM_STEP;
    const py = SYM_ORIGIN_Y + row * SYM_STEP;
    if (this.symmetry.eraserActive) {
      if (eraseSymmetryTile(this.symmetry, col, row) > 0) {
        soundEngine.playPop(0.75);
      }
    } else if (placeSymmetryTile(this.symmetry, col, row) > 0) {
      soundEngine.playMarimba((col + row) % 7, 0.18);
      this.app.particles.emitChimeRing(px, py, this.symmetry.selectedColor);
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.subMode === 'puzzle' && this.dragPieceUid !== null) {
      const piece = this.puzzle.pieces.find((p) => p.uid === this.dragPieceUid);
      if (!piece) return;
      if (Math.hypot(ev.x - this.dragStartX, ev.y - this.dragStartY) > 8) {
        this.dragMoved = true;
      }
      piece.x = ev.x - this.dragOffsetX;
      piece.y = ev.y - this.dragOffsetY;
      return;
    }

    if (this.subMode === 'symmetry' && this.paintingSymmetry) {
      const cell = this.findSymmetryCell(ev.x, ev.y);
      if (cell) {
        const key = `${cell.col},${cell.row}`;
        if (key !== this.lastSymCellKey) {
          this.lastSymCellKey = key;
          this.applySymmetryStroke(cell.col, cell.row);
        }
      }
    }
  }

  onPointerUp(): void {
    if (this.subMode === 'puzzle' && this.dragPieceUid !== null) {
      const uid = this.dragPieceUid;
      this.dragPieceUid = null;
      const piece = this.puzzle.pieces.find((p) => p.uid === uid);
      if (!piece) return;

      if (!this.dragMoved) {
        // Gentle tap rotates unplaced piece 45 degrees for Montessori spatial play
        rotateTangramPiece(this.puzzle, uid, Math.PI / 4);
        soundEngine.playDialDetent(1);
        return;
      }

      const res = trySnapTangramPiece(this.puzzle, uid, piece.x, piece.y);
      if (res.snapped) {
        soundEngine.playSnap();
        this.app.particles.emitChimeRing(piece.x, piece.y, piece.color);
        this.app.particles.burstStars(piece.x, piece.y, 6);
        if (res.completedNow) {
          store.recordDiscovery('math', 1);
          soundEngine.playSuccessFanfare();
          this.app.particles.burstConfetti(BOARD_CX, BOARD_CY, 26);
          narration.speak(`Hoan hô! Con ghép xong ${this.puzzle.blueprint.label} rồi nè!`, {
            clipId: this.puzzle.blueprint.voiceId,
            priority: 'essential',
          });
        }
      } else {
        soundEngine.playWoodClack(0.45, 0.9);
      }
    }
    this.paintingSymmetry = false;
    this.lastSymCellKey = '';
  }

  private findSymmetryCell(x: number, y: number): { col: number; row: number } | null {
    const col = Math.round((x - SYM_ORIGIN_X) / SYM_STEP);
    const row = Math.round((y - SYM_ORIGIN_Y) / SYM_STEP);
    if (col < 0 || col >= SYMMETRY_COLS || row < 0 || row >= SYMMETRY_ROWS) return null;
    if (Math.hypot(x - (SYM_ORIGIN_X + col * SYM_STEP), y - (SYM_ORIGIN_Y + row * SYM_STEP)) > SYM_STEP * 0.62) {
      return null;
    }
    return { col, row };
  }

  private drawWoodTile(
    ctx: CanvasRenderingContext2D,
    shape: TangramShapeKind,
    cx: number,
    cy: number,
    scale: number,
    rot: number,
    color: string,
    shadow = true
  ): void {
    const pts = getShapeLocalVertices(shape, scale);
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);

    // Contact shadow + slight 2.5D thickness lip
    if (shadow) {
      ctx.save();
      ctx.translate(2, 6);
      tracePolygonPath(ctx, pts);
      ctx.fillStyle = 'rgba(54, 38, 26, 0.22)';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(0, 4);
      tracePolygonPath(ctx, pts);
      ctx.fillStyle = adjustHex(color, 0.72);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Main gouache wood stain gradient face
    const r = getShapeRadius(shape, scale);
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, adjustHex(color, 1.14));
    g.addColorStop(0.55, color);
    g.addColorStop(1, adjustHex(color, 0.86));
    tracePolygonPath(ctx, pts);
    ctx.fillStyle = g;
    ctx.fill();

    // Subtle wooden grain lines
    ctx.strokeStyle = 'rgba(72, 46, 22, 0.12)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.22);
    ctx.lineTo(r * 0.45, -r * 0.16);
    ctx.moveTo(-r * 0.35, r * 0.2);
    ctx.lineTo(r * 0.35, r * 0.25);
    ctx.stroke();

    // Crisp dark ink chamfer border
    tracePolygonPath(ctx, pts);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle upper specular highlight dot
    ctx.fillStyle = 'rgba(255, 253, 247, 0.3)';
    ctx.beginPath();
    ctx.arc(-r * 0.2, -r * 0.24, Math.max(3, r * 0.12), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawInlaySlot(
    ctx: CanvasRenderingContext2D,
    shape: TangramShapeKind,
    cx: number,
    cy: number,
    scale: number,
    rot: number,
    color: string,
    hint: boolean
  ): void {
    const pts = getShapeLocalVertices(shape, scale);
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);

    tracePolygonPath(ctx, pts);
    ctx.fillStyle = hint ? `${color}44` : '#C9A477';
    ctx.fill();

    ctx.strokeStyle = 'rgba(84, 54, 28, 0.48)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawLivingOverlay(ctx: CanvasRenderingContext2D, time: number): void {
    const id = this.puzzle.blueprint.id;
    const blink = Math.sin(time * 1.4) > 0.94;
    ctx.save();
    ctx.translate(BOARD_CX, BOARD_CY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';

    const drawEye = (ex: number, ey: number, r = 5.5) => {
      if (blink) {
        ctx.beginPath();
        ctx.arc(ex, ey + 2, r, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(ex, ey, r + 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex, ey, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    switch (id) {
      case 'fish': {
        const bob = Math.sin(time * 3.0) * 6;
        drawEye(-44, -8 + bob, 5);
        ctx.beginPath();
        ctx.arc(-52, 8 + bob, 7, 0.2 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        // Animated bubbles rising
        ctx.strokeStyle = '#6798C1';
        ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          const by = -20 - ((time * 32 + k * 28) % 88);
          ctx.beginPath();
          ctx.arc(-86 + Math.sin(time * 2 + k) * 6, by, 5 + k * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
      case 'boat': {
        // Animated gouache water wave beneath boat
        ctx.strokeStyle = POK_PALETTE.slateBlue;
        ctx.lineWidth = 8;
        ctx.beginPath();
        for (let wx = -210; wx <= 210; wx += 18) {
          const wy = 148 + Math.sin(time * 3 + wx * 0.05) * 6;
          if (wx === -210) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
        break;
      }
      case 'rocket': {
        const hover = Math.sin(time * 3.2) * 10;
        drawGlossySphere(ctx, 0, -24 + hover, 22, POK_PALETTE.feltBlue, 'glass');
        break;
      }
      case 'house': {
        // Warm glowing window & little arched door
        drawWoodPanel(ctx, -64, 34, 32, 32, 6, { fill: '#FFE27A', shadowOffset: 0, depth: 0 });
        drawWoodPanel(ctx, -18, 44, 34, 48, 10, { fill: POK_PALETTE.walnutDeep, shadowOffset: 0, depth: 0 });
        drawGlossySphere(ctx, 8, 68, 4.5, POK_PALETTE.brass, 'wood');
        break;
      }
      case 'butterfly': {
        // Curled antennae + happy eyes
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-8, -56);
        ctx.quadraticCurveTo(-24, -92, -38, -86);
        ctx.moveTo(8, -56);
        ctx.quadraticCurveTo(24, -92, 38, -86);
        ctx.stroke();
        drawEye(-10, -24, 4.5);
        drawEye(10, -24, 4.5);
        ctx.beginPath();
        ctx.arc(0, -10, 7, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        break;
      }
      case 'dino': {
        drawEye(96, -106, 5);
        ctx.beginPath();
        ctx.arc(108, -94, 7, 0.2 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        break;
      }
      case 'cat': {
        drawEye(-16, -42, 5);
        drawEye(16, -42, 5);
        ctx.fillStyle = POK_PALETTE.rose;
        ctx.beginPath();
        ctx.arc(0, -28, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-26, -30);
        ctx.lineTo(-48, -34);
        ctx.moveTo(-26, -24);
        ctx.lineTo(-46, -20);
        ctx.moveTo(26, -30);
        ctx.lineTo(48, -34);
        ctx.moveTo(26, -24);
        ctx.lineTo(46, -20);
        ctx.stroke();
        break;
      }
      case 'duck': {
        drawEye(-66, -78, 5);
        ctx.strokeStyle = POK_PALETTE.slateBlue;
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let wx = -150; wx <= 150; wx += 18) {
          const wy = 122 + Math.sin(time * 2.8 + wx * 0.06) * 5;
          if (wx === -150) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    const stateKey =
      this.subMode === 'puzzle'
        ? `puzzle|${this.puzzle.puzzleIndex}|${this.puzzle.colorHint ? 1 : 0}`
        : `symmetry|${this.symmetry.mode}|${this.symmetry.selectedShape}|${this.symmetry.selectedColor}|${this.symmetry.eraserActive ? 1 : 0}|${this.symmetry.spinning ? 1 : 0}`;

    this.app.drawStaticLayer(ctx, this.backdropCache, stateKey, (octx) => {
      fillLinenBackdrop(octx, b, 'morning');

      // Sub-mode tabs (y = 58..98)
      drawWoodPanel(octx, 412, 58, 220, 40, 14, {
        fill: this.subMode === 'puzzle' ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
        shadowOffset: this.subMode === 'puzzle' ? 1 : 3,
        depth: this.subMode === 'puzzle' ? 2 : 3,
        borderWidth: 2.4,
      });
      drawCrispText(octx, 'Ghép Tranh Gỗ', 522, 79, {
        size: 15,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      drawWoodPanel(octx, 648, 58, 220, 40, 14, {
        fill: this.subMode === 'symmetry' ? POK_PALETTE.sage : POK_PALETTE.feltCream,
        shadowOffset: this.subMode === 'symmetry' ? 1 : 3,
        depth: this.subMode === 'symmetry' ? 2 : 3,
        borderWidth: 2.4,
      });
      drawCrispText(octx, 'Hoa Gỗ Đối Xứng', 758, 79, {
        size: 15,
        weight: 800,
        font: FONT_DISPLAY,
        color: this.subMode === 'symmetry' ? '#FFFDF7' : INK,
      });

      // Left wooden tray shell
      drawWoodPanel(octx, 116, 122, 308, 540, 22, {
        fill: POK_PALETTE.woodMid,
        shadowOffset: 5,
        depth: 6,
        borderWidth: 3,
        screws: true,
      });

      // Right maple inlay board shell
      drawWoodPanel(octx, BOARD_X, BOARD_Y, BOARD_W, BOARD_H, 24, {
        fill: POK_PALETTE.woodLight,
        shadowOffset: 6,
        depth: 6,
        borderWidth: 3.2,
        screws: true,
      });
      drawFeltPatch(octx, BOARD_X + 18, BOARD_Y + 18, BOARD_W - 36, BOARD_H - 36, 16, '#E8CCA0');

      if (this.subMode === 'puzzle') {
        // Hint toggle button (x = 890..1082, y = 58..98)
        drawWoodPanel(octx, 890, 58, 192, 40, 14, {
          fill: this.puzzle.colorHint ? POK_PALETTE.feltBlue : POK_PALETTE.feltCream,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.2,
        });
        drawCrispText(
          octx,
          this.puzzle.colorHint ? 'Gợi ý màu: BẬT' : 'Gợi ý màu: TẮT',
          986,
          79,
          { size: 13.5, weight: 800, font: FONT_DISPLAY, color: INK }
        );

        drawCrispText(octx, 'Khay Khối Gỗ', 270, 148, {
          size: 17,
          weight: 800,
          font: FONT_DISPLAY,
          color: POK_PALETTE.walnutDeep,
        });
        drawFeltPatch(octx, 134, 168, 272, 422, 14, POK_PALETTE.paper);

        // Prev / Next puzzle controls inside bottom of left tray
        drawWoodPanel(octx, 132, 606, 68, 44, 12, {
          fill: POK_PALETTE.feltCream,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.2,
        });
        drawCrispText(octx, '◀', 166, 629, { size: 18, weight: 800, color: INK });

        drawCrispText(octx, `${this.puzzle.puzzleIndex + 1}/${TANGRAM_PUZZLES.length}`, 270, 629, {
          size: 16,
          weight: 800,
          font: FONT_DISPLAY,
          color: POK_PALETTE.walnutDeep,
        });

        drawWoodPanel(octx, 340, 606, 68, 44, 12, {
          fill: POK_PALETTE.feltCream,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.2,
        });
        drawCrispText(octx, '▶', 374, 629, { size: 18, weight: 800, color: INK });

        // Title plaque at top of board
        drawCrispText(octx, this.puzzle.blueprint.label, BOARD_CX, 162, {
          size: 24,
          weight: 800,
          font: FONT_DISPLAY,
          color: POK_PALETTE.walnutDeep,
          outlineColor: 'rgba(255,253,247,0.85)',
          outlineWidth: 4,
        });
        drawCrispText(octx, 'Kéo gỗ vào khung • Chạm nhẹ để xoay', BOARD_CX, 626, {
          size: 13.5,
          weight: 800,
          font: FONT_DISPLAY,
          color: POK_PALETTE.inkSoft,
        });

        // Recessed maple inlay cutouts
        for (const s of this.puzzle.slots) {
          this.drawInlaySlot(octx, s.shape, s.x, s.y, s.scale, s.rot, s.color, this.puzzle.colorHint);
        }
      } else {
        // Symmetry mode pills (x = 886..1130, y = 58..98)
        const labels: Array<{ id: SymmetryMode; label: string }> = [
          { id: 'free', label: 'Tự do' },
          { id: 'mirror2', label: 'Gương 2' },
          { id: 'mandala4', label: 'Hoa 4' },
        ];
        labels.forEach((m, i) => {
          const mx = 886 + i * 82;
          const active = this.symmetry.mode === m.id;
          drawWoodPanel(octx, mx, 58, 76, 40, 12, {
            fill: active ? POK_PALETTE.terracotta : POK_PALETTE.feltCream,
            shadowOffset: active ? 1 : 2,
            depth: active ? 2 : 3,
            borderWidth: 2.1,
          });
          drawCrispText(octx, m.label, mx + 38, 79, {
            size: 12.5,
            weight: 800,
            font: FONT_DISPLAY,
            color: active ? '#FFFDF7' : INK,
          });
        });

        drawCrispText(octx, 'Chọn Hình & Màu', 270, 146, {
          size: 16.5,
          weight: 800,
          font: FONT_DISPLAY,
          color: POK_PALETTE.walnutDeep,
        });

        // 6 shape buttons
        SYMMETRY_SHAPES.forEach((sh, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const sx = 136 + col * 140;
          const sy = 166 + row * 68;
          const active = this.symmetry.selectedShape === sh && !this.symmetry.eraserActive;
          drawWoodPanel(octx, sx, sy, 126, 56, 13, {
            fill: active ? POK_PALETTE.feltYellow : POK_PALETTE.paper,
            shadowOffset: active ? 1 : 3,
            depth: active ? 2 : 3,
            borderWidth: active ? 3 : 2.1,
          });
          this.drawWoodTile(octx, sh, sx + 63, sy + 28, 0.42, 0, this.symmetry.selectedColor, false);
        });

        // 6 color sphere sockets
        drawFeltPatch(octx, 132, 380, 276, 138, 14, POK_PALETTE.paper);
        SYMMETRY_COLORS.forEach((col, i) => {
          const c = i % 3;
          const r = Math.floor(i / 3);
          const cx = 168 + c * 98;
          const cy = 416 + r * 58;
          const active = this.symmetry.selectedColor === col && !this.symmetry.eraserActive;
          if (active) {
            octx.fillStyle = POK_PALETTE.ochre;
            octx.beginPath();
            octx.arc(cx, cy, 24, 0, Math.PI * 2);
            octx.fill();
          }
          drawGlossySphere(octx, cx, cy, 18.5, col, 'wood');
        });

        // 4 left tool buttons
        drawWoodPanel(octx, 136, 534, 126, 44, 12, {
          fill: this.symmetry.eraserActive ? POK_PALETTE.rose : POK_PALETTE.feltCream,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.2,
        });
        drawCrispText(octx, 'Tẩy ô', 199, 557, {
          size: 14.5,
          weight: 800,
          font: FONT_DISPLAY,
          color: this.symmetry.eraserActive ? '#FFFDF7' : INK,
        });

        drawWoodPanel(octx, 274, 534, 126, 44, 12, {
          fill: this.symmetry.spinning ? POK_PALETTE.sage : POK_PALETTE.feltBlue,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.2,
        });
        drawCrispText(octx, this.symmetry.spinning ? 'Dừng xoay' : 'Xoay hoa', 337, 557, {
          size: 14,
          weight: 800,
          font: FONT_DISPLAY,
          color: this.symmetry.spinning ? '#FFFDF7' : INK,
        });

        drawWoodPanel(octx, 136, 594, 126, 46, 12, {
          fill: POK_PALETTE.ochre,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.2,
        });
        drawCrispText(octx, 'Mẫu hoa mới', 199, 618, {
          size: 13.5,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });

        drawWoodPanel(octx, 274, 594, 126, 46, 12, {
          fill: POK_PALETTE.feltRose,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.2,
        });
        drawCrispText(octx, 'Dọn bảng', 337, 618, {
          size: 14,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });

        // 11×9 pegboard dimples
        octx.fillStyle = 'rgba(130, 92, 54, 0.25)';
        for (let r = 0; r < SYMMETRY_ROWS; r++) {
          for (let c = 0; c < SYMMETRY_COLS; c++) {
            const px = SYM_ORIGIN_X + c * SYM_STEP;
            const py = SYM_ORIGIN_Y + r * SYM_STEP;
            octx.beginPath();
            octx.arc(px, py, 4.2, 0, Math.PI * 2);
            octx.fill();
          }
        }

        // Brass mirror symmetry guidelines
        if (this.symmetry.mode === 'mirror2' || this.symmetry.mode === 'mandala4') {
          octx.strokeStyle = 'rgba(168, 124, 38, 0.65)';
          octx.lineWidth = 2.6;
          octx.setLineDash([8, 6]);
          octx.beginPath();
          octx.moveTo(BOARD_CX, SYM_ORIGIN_Y - 22);
          octx.lineTo(BOARD_CX, SYM_ORIGIN_Y + (SYMMETRY_ROWS - 1) * SYM_STEP + 22);
          octx.stroke();
        }
        if (this.symmetry.mode === 'mandala4') {
          octx.beginPath();
          octx.moveTo(SYM_ORIGIN_X - 24, BOARD_CY);
          octx.lineTo(SYM_ORIGIN_X + (SYMMETRY_COLS - 1) * SYM_STEP + 24, BOARD_CY);
          octx.stroke();
        }
        octx.setLineDash([]);
      }
    });

    if (this.subMode === 'puzzle') {
      this.renderPuzzleDynamic(ctx, time);
    } else {
      this.renderSymmetryDynamic(ctx);
    }
  }

  private renderPuzzleDynamic(ctx: CanvasRenderingContext2D, time: number): void {
    const completed = this.puzzle.completed;
    const bounceOffset = completed ? Math.sin(this.puzzle.joyBounce * Math.PI) * 14 : 0;

    // 1. Render placed wooden pieces (living motion when completed!)
    ctx.save();
    if (completed) {
      const id = this.puzzle.blueprint.id;
      const t = this.puzzle.completedTime;
      ctx.translate(BOARD_CX, BOARD_CY - bounceOffset);
      if (id === 'boat') {
        ctx.rotate(Math.sin(t * 2.2) * 0.055);
      } else if (id === 'fish' || id === 'duck') {
        ctx.translate(0, Math.sin(t * 3.0) * 6);
      } else if (id === 'rocket') {
        ctx.translate(0, Math.sin(t * 3.2) * 10);
      } else if (id === 'butterfly') {
        const wingScale = 0.92 + Math.sin(t * 5.2) * 0.08;
        ctx.scale(wingScale, 1);
      }
      ctx.translate(-BOARD_CX, -BOARD_CY);
    }

    for (const p of this.puzzle.pieces) {
      if (p.placedSlotIndex === null) continue;
      this.drawWoodTile(ctx, p.shape, p.x, p.y, p.scale, p.rot, p.color, true);
    }
    ctx.restore();

    if (completed) {
      this.drawLivingOverlay(ctx, time);

      // Next puzzle CTA button on bottom-right of board
      drawWoodPanel(ctx, 910, 596, 216, 48, 15, {
        fill: POK_PALETTE.sage,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.6,
      });
      drawCrispText(ctx, 'Tranh tiếp theo ▶', 1018, 621, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
      });
    }

    // 2. Render unplaced tray pieces (except actively dragged one)
    let dragged: TangramPieceState | null = null;
    for (const p of this.puzzle.pieces) {
      if (p.placedSlotIndex !== null) continue;
      if (p.uid === this.dragPieceUid) {
        dragged = p;
        continue;
      }
      drawContactShadow(ctx, p.x, p.y + 18, 32, 6, 0.14);
      this.drawWoodTile(ctx, p.shape, p.x, p.y, p.trayScale, p.rot, p.color, true);
    }

    // 3. Actively dragged piece drawn on top at full inlay scale!
    if (dragged) {
      this.drawWoodTile(ctx, dragged.shape, dragged.x, dragged.y, dragged.scale, dragged.rot, dragged.color, true);
    }
  }

  private renderSymmetryDynamic(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    if (this.symmetry.spinning) {
      ctx.translate(BOARD_CX, BOARD_CY);
      ctx.rotate(this.symmetry.spinAngle);
      ctx.translate(-BOARD_CX, -BOARD_CY);
    }

    for (let r = 0; r < SYMMETRY_ROWS; r++) {
      for (let c = 0; c < SYMMETRY_COLS; c++) {
        const tile = this.symmetry.cells[r][c];
        if (!tile) continue;
        const px = SYM_ORIGIN_X + c * SYM_STEP;
        const py = SYM_ORIGIN_Y + r * SYM_STEP;
        this.drawWoodTile(ctx, tile.shape, px, py, 0.43, tile.rot, tile.color, false);
      }
    }
    ctx.restore();
  }
}
