import { GameApp, PointerEventData, fillFullBackdrop, fillFullGround } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store, WorldId } from '../state/store';
import {
  FOSSIL_STAGES,
  FossilArtId,
  FossilCardSpec,
  FossilStageConfig,
  generateFossilMemoryDeck,
  getFossilStage,
} from '../data/fossilMemoryData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  FunnyHatId,
  INK,
  drawAmberXray,
  drawCrispText,
  drawDinoEgg,
  drawDinoSkeleton,
  drawDumpTruck,
  drawElephant,
  drawFireTruck,
  drawFunnyHat,
  drawHelicopter,
  drawIceCreamTruck,
  drawLongNeckDino,
  drawMagicBroom,
  drawPterodactyl,
  drawPuppy,
  drawRocket,
  drawRoundedCard,
  drawRubberDuck,
  drawSmoothCloud,
  drawSurpriseMole,
  drawTRex,
  drawTrain,
  drawTriceratops,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';
import { drawStarPath } from '../engine/particles';

const STAGE_HATS: FunnyHatId[] = ['crown', 'party', 'cowboy', 'propeller', 'chef'];

interface FossilCardState {
  spec: FossilCardSpec;
  sand: number; // 0 = clean, 0.5 = half swept, 1 = buried
  sandLayers: number; // remaining brush layers needed (1 or 2)
  flipped: boolean;
  matched: boolean;
  surpriseUsed: boolean;
  flipAnim: number; // 0 = back, 1 = front
  wobble: number; // wrong-pair shake timer
  hop: number; // celebratory bounce timer
  sneezeTimer: number;
  hintTimer: number;
}

export class FossilMemoryGame {
  private app!: GameApp;
  private worldId: WorldId;
  private stageId = 1;
  private clearedStages = new Set<number>();
  private cards: FossilCardState[] = [];
  private openIndices: number[] = [];
  private lockFlip = false;
  private pairsFound = 0;
  private totalPairs = 0;
  private stageComplete = false;
  private comboStreak = 0;
  private xrayTimer = 0;
  private peekCooldown = 0;
  private brushing = false;
  private brushPos = { x: 640, y: 390 };
  private lastBrushMs = 0;
  private rewardHat: FunnyHatId = 'crown';
  private rewardBounce = 0;
  private timers: number[] = [];

  private readonly pitX = 152;
  private readonly pitY = 166;
  private readonly pitW = 976;
  private readonly pitH = 446;

  constructor(worldId: WorldId) {
    this.worldId = worldId;
  }

  attach(app: GameApp): void {
    this.app = app;
    if (this.cards.length === 0) {
      this.enterStage(this.stageId, false);
    }
  }

  exit(): void {
    this.clearTimers();
    this.brushing = false;
  }

  getCurrentStage(): number {
    return this.stageId;
  }

  setWorldDifficulty(level: DifficultyLevel): void {
    const mapped = level === 1 ? 1 : level === 2 ? 3 : 5;
    this.enterStage(mapped, false);
  }

  getRepeatInstruction(): string {
    const cfg = getFossilStage(this.stageId);
    return `Cấp ${cfg.id} ${cfg.title}: quét cát đào thẻ rồi chạm lật tìm ${cfg.pairCount} cặp giống nhau nha!`;
  }

  private clearTimers(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    this.lockFlip = false;
  }

  private schedule(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  enterStage(stageId: number, speakIntro = false): void {
    this.clearTimers();
    const cfg = getFossilStage(stageId);
    this.stageId = cfg.id;
    const deck = generateFossilMemoryDeck(cfg.id);
    this.cards = deck.map((spec) => ({
      spec,
      sand: 1,
      sandLayers: cfg.sandThickness,
      flipped: false,
      matched: false,
      surpriseUsed: false,
      flipAnim: 0,
      wobble: 0,
      hop: 0,
      sneezeTimer: 0,
      hintTimer: 0,
    }));
    this.openIndices = [];
    this.lockFlip = false;
    this.pairsFound = 0;
    this.totalPairs = cfg.pairCount;
    this.stageComplete = false;
    this.comboStreak = 0;
    this.xrayTimer = 0;
    this.peekCooldown = 0;
    this.brushing = false;
    this.rewardHat = STAGE_HATS[(cfg.id - 1) % STAGE_HATS.length];
    this.rewardBounce = 0;

    if (speakIntro && this.app) {
      soundEngine.playBrushSand();
      narration.speak(`Cấp ${cfg.id}: ${cfg.title}! Chà cát rồi lật thẻ nha!`, {
        priority: 'intro',
      });
    }
  }

  private getGridLayout(cfg: FossilStageConfig): {
    cols: number;
    rows: number;
    cw: number;
    ch: number;
    gapX: number;
    gapY: number;
    startX: number;
    startY: number;
  } {
    const padX = 24;
    const padY = 18;
    const gapX = cfg.cols >= 5 ? 14 : 18;
    const gapY = cfg.rows >= 4 ? 12 : 16;
    const cw = Math.floor((this.pitW - padX * 2 - gapX * (cfg.cols - 1)) / cfg.cols);
    const ch = Math.floor((this.pitH - padY * 2 - gapY * (cfg.rows - 1)) / cfg.rows);
    const totalW = cw * cfg.cols + gapX * (cfg.cols - 1);
    const totalH = ch * cfg.rows + gapY * (cfg.rows - 1);
    return {
      cols: cfg.cols,
      rows: cfg.rows,
      cw,
      ch,
      gapX,
      gapY,
      startX: this.pitX + (this.pitW - totalW) * 0.5,
      startY: this.pitY + (this.pitH - totalH) * 0.5,
    };
  }

  private getCardRect(idx: number, cfg: FossilStageConfig): { x: number; y: number; w: number; h: number } {
    const layout = this.getGridLayout(cfg);
    const col = idx % layout.cols;
    const row = Math.floor(idx / layout.cols);
    return {
      x: layout.startX + col * (layout.cw + layout.gapX),
      y: layout.startY + row * (layout.ch + layout.gapY),
      w: layout.cw,
      h: layout.ch,
    };
  }

  update(dt: number): void {
    if (this.xrayTimer > 0) this.xrayTimer = Math.max(0, this.xrayTimer - dt);
    if (this.peekCooldown > 0) this.peekCooldown = Math.max(0, this.peekCooldown - dt);
    if (this.rewardBounce > 0) this.rewardBounce = Math.max(0, this.rewardBounce - dt * 2.5);

    for (const c of this.cards) {
      const targetFlip = c.flipped || c.matched || (this.xrayTimer > 0 && c.spec.kind === 'pair') ? 1 : 0;
      if (Math.abs(c.flipAnim - targetFlip) < 0.02) c.flipAnim = targetFlip;
      else c.flipAnim += (targetFlip - c.flipAnim) * Math.min(1, dt * 11);

      if (c.wobble > 0) c.wobble = Math.max(0, c.wobble - dt * 1.9);
      if (c.hop > 0) c.hop = Math.max(0, c.hop - dt * 2.8);
      if (c.sneezeTimer > 0) c.sneezeTimer = Math.max(0, c.sneezeTimer - dt * 1.6);
      if (c.hintTimer > 0) c.hintTimer = Math.max(0, c.hintTimer - dt);
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const cfg = getFossilStage(this.stageId);
    fillFullBackdrop(ctx, cfg.skyTop, cfg.skyBot);
    this.renderBiomeBackdrop(ctx, cfg, time);
    fillFullGround(ctx, 616, '#E2BF8A', INK);

    // 6-Stage Selector Badges (x = 104..504, safe left of global Level pill at x = 1054!)
    FOSSIL_STAGES.forEach((st, idx) => {
      const bx = 104 + idx * 68;
      const active = st.id === this.stageId;
      const cleared = this.clearedStages.has(st.id);
      drawRoundedCard(
        ctx,
        bx,
        102,
        60,
        48,
        15,
        active ? '#FFD166' : cleared ? '#D8F3DC' : 'rgba(255,253,247,0.92)',
        active ? INK : cleared ? '#2A9D8F' : INK,
        active ? 5 : 2.5
      );
      drawCrispText(ctx, cleared && !active ? `${st.id}★` : String(st.id), bx + 30, 127, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: cleared && !active ? '#1B4332' : INK,
      });
    });

    // Stage Title & Progress Pill (x = 516..1038 — zero overlap with global Level pill!)
    drawRoundedCard(ctx, 516, 102, 522, 48, 18, 'rgba(255,253,247,0.95)', INK, 3);
    const headerMsg = this.stageComplete
      ? `★ Tuyệt vời! Hóa thạch Cấp ${cfg.id} đã tỉnh dậy!`
      : `Cấp ${cfg.id}: ${cfg.title} • ${this.pairsFound}/${this.totalPairs} đôi`;
    drawCrispText(ctx, headerMsg, 777, 127, {
      size: 17.5,
      weight: 800,
      font: FONT_DISPLAY,
      color: this.stageComplete ? '#2A9D8F' : INK,
    });

    // Excavation Pit Outer Frame with corner rivets
    drawRoundedCard(ctx, this.pitX - 14, this.pitY - 14, this.pitW + 28, this.pitH + 28, 28, cfg.frameColor, INK, 7);
    drawRoundedCard(ctx, this.pitX, this.pitY, this.pitW, this.pitH, 20, cfg.pitBg, INK, 0);
    for (const [rx, ry] of [
      [this.pitX - 2, this.pitY - 2],
      [this.pitX + this.pitW + 2, this.pitY - 2],
      [this.pitX - 2, this.pitY + this.pitH + 2],
      [this.pitX + this.pitW + 2, this.pitY + this.pitH + 2],
    ]) {
      ctx.fillStyle = '#FFE599';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (this.stageComplete) {
      this.renderRewardCelebration(ctx, cfg, time);
    } else {
      this.renderGrid(ctx, cfg, time);
    }

    // Animated archaeologist brush following pointer while sweeping sand
    if (!this.stageComplete && this.brushing) {
      ctx.save();
      ctx.translate(this.brushPos.x, this.brushPos.y);
      ctx.rotate(-0.45 + Math.sin(time * 24) * 0.14);
      ctx.fillStyle = '#D9A76A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, -8, -44, 16, 40, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      roundRectPath(ctx, -14, -8, 28, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE599';
      roundRectPath(ctx, -18, 4, 36, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Bottom Action Buttons (x = 270..950, cleanly clear of Bibo on far left!)
    if (this.stageComplete) {
      drawRoundedCard(ctx, 410, 630, 200, 54, 18, '#FFE599', INK, 4);
      drawCrispText(ctx, 'Chơi lại', 510, 658, { size: 19, font: FONT_DISPLAY, color: INK });

      const nextId = cfg.id < FOSSIL_STAGES.length ? cfg.id + 1 : 1;
      drawRoundedCard(ctx, 640, 630, 240, 54, 18, '#6BCB77', INK, 5);
      drawCrispText(ctx, cfg.id < FOSSIL_STAGES.length ? `Cấp tiếp (${nextId}) >` : 'Chơi lại Cấp 1 >', 760, 658, {
        size: 19,
        font: FONT_DISPLAY,
        color: '#16301B',
      });
    } else {
      const peekReady = this.peekCooldown <= 0;
      drawRoundedCard(ctx, 270, 630, 204, 54, 18, peekReady ? '#FFD166' : '#E5DEC9', INK, peekReady ? 4 : 2);
      drawCrispText(
        ctx,
        peekReady ? 'Soi nhanh' : `Chờ ${Math.ceil(this.peekCooldown)}s`,
        372,
        658,
        { size: 18, font: FONT_DISPLAY, color: peekReady ? INK : '#7F7568' }
      );

      drawRoundedCard(ctx, 502, 630, 216, 54, 18, '#7BDFF2', INK, 4);
      drawCrispText(ctx, 'Quét cát!', 610, 658, { size: 18.5, font: FONT_DISPLAY, color: INK });

      drawRoundedCard(ctx, 746, 630, 204, 54, 18, '#FFCCE1', INK, 4);
      drawCrispText(ctx, 'Ván mới', 848, 658, { size: 18.5, font: FONT_DISPLAY, color: INK });
    }
  }

  private renderBiomeBackdrop(ctx: CanvasRenderingContext2D, cfg: FossilStageConfig, time: number): void {
    if (cfg.biome === 'beach') {
      drawSmoothCloud(ctx, 260 + Math.sin(time * 0.4) * 16, 130, 0.8);
      drawSmoothCloud(ctx, 1180 + Math.cos(time * 0.35) * 14, 150, 0.72);
      // Little palm silhouettes flanking pit
      for (const [px, dir] of [[70, 1], [1210, -1]] as const) {
        ctx.save();
        ctx.translate(px, 616);
        ctx.scale(dir, 1);
        ctx.strokeStyle = '#8D5B32';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(22, -160, 8, -280);
        ctx.stroke();
        ctx.fillStyle = '#52B788';
        for (const a of [-2.4, -1.8, -0.7, -0.1, 0.5]) {
          ctx.save();
          ctx.translate(8, -280);
          ctx.rotate(a + Math.sin(time * 1.8) * 0.05);
          ctx.beginPath();
          ctx.ellipse(34, 0, 38, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    } else if (cfg.biome === 'canyon') {
      ctx.fillStyle = 'rgba(196, 120, 72, 0.45)';
      ctx.beginPath();
      ctx.moveTo(-80, 620);
      ctx.lineTo(140, 340);
      ctx.lineTo(290, 620);
      ctx.moveTo(980, 620);
      ctx.lineTo(1140, 320);
      ctx.lineTo(1360, 620);
      ctx.fill();
    } else if (cfg.biome === 'amber_cave') {
      // Glowing amethyst/amber cave crystals on sides
      for (const [cx, cy, col] of [
        [62, 460, '#FFD166'],
        [98, 520, '#F4A261'],
        [1218, 440, '#FFD166'],
        [1182, 515, '#E9C46A'],
      ] as const) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.lineTo(18, 0);
        ctx.lineTo(0, 48);
        ctx.lineTo(-18, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (cfg.biome === 'fern_jungle') {
      ctx.fillStyle = 'rgba(64, 145, 108, 0.48)';
      for (const [fx, dir] of [[42, 1], [1238, -1]] as const) {
        ctx.save();
        ctx.translate(fx, 616);
        ctx.scale(dir, 1);
        for (const fy of [-60, -170, -280]) {
          ctx.beginPath();
          ctx.ellipse(42, fy, 56, 18, -0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (cfg.biome === 'volcano') {
      // Distant warm volcano glows on edges
      ctx.fillStyle = 'rgba(156, 82, 54, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-40, 620);
      ctx.lineTo(80, 290);
      ctx.lineTo(160, 290);
      ctx.lineTo(260, 620);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.ellipse(120, 290, 40, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Gentle rising ember dots
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(82 + ((i * 29) % 75), 270 - ((time * 42 + i * 28) % 120), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Rainbow Treasure Arch!
      const colors = ['#FFADAD', '#FFD166', '#9BF6FF', '#CAFFBF', '#BDB2FF'];
      ctx.save();
      ctx.globalAlpha = 0.55;
      colors.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(640, 580, 620 - i * 16, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      });
      ctx.restore();
    }
  }

  private renderGrid(ctx: CanvasRenderingContext2D, cfg: FossilStageConfig, time: number): void {
    const isTiny = cfg.rows >= 4;
    const isCompact = cfg.rows >= 3;

    this.cards.forEach((card, idx) => {
      const r = this.getCardRect(idx, cfg);
      const cx = r.x + r.w * 0.5;
      const cy = r.y + r.h * 0.5;
      const hopY = -Math.sin(card.hop * Math.PI) * 16;
      const wobbleRot = card.wobble > 0 ? Math.sin(card.wobble * 28) * 0.12 : 0;

      ctx.save();
      ctx.translate(cx, cy + hopY);
      if (wobbleRot !== 0) ctx.rotate(wobbleRot);

      // Soft highlight ring when Peek/Chili hint is active!
      if (card.hintTimer > 0 && !card.matched) {
        ctx.strokeStyle = '#FFD166';
        ctx.lineWidth = 7;
        roundRectPath(ctx, -r.w * 0.5 - 3, -r.h * 0.5 - 3, r.w + 6, r.h + 6, 20);
        ctx.stroke();
      }

      if (card.sand > 0) {
        // Under-sand faint ghost silhouette during Amber X-Ray!
        if (this.xrayTimer > 0) {
          drawRoundedCard(ctx, -r.w * 0.5, -r.h * 0.5, r.w, r.h, 18, card.spec.bg, '#FFB703', 3);
          this.drawCardArtwork(ctx, card, r.w, r.h, time, isTiny, isCompact);
        }

        const sandAlpha = this.xrayTimer > 0 ? 0.32 : 1;
        const sandScale = 0.8 + card.sand * 0.2;
        ctx.save();
        ctx.globalAlpha = sandAlpha;
        ctx.scale(sandScale, sandScale);
        const col = (Math.floor(idx / cfg.cols) + (idx % cfg.cols)) % 2 === 0 ? cfg.sandA : cfg.sandB;
        drawRoundedCard(ctx, -r.w * 0.5, -r.h * 0.5, r.w, r.h, 18, col, 'rgba(92, 65, 38, 0.55)', 5);
        // Sculpted top highlight dune ridge
        ctx.fillStyle = 'rgba(255, 250, 232, 0.38)';
        roundRectPath(ctx, -r.w * 0.44, -r.h * 0.42, r.w * 0.88, Math.max(10, r.h * 0.18), 8);
        ctx.fill();
        // Pebbles / jungle leaves / volcanic cracks based on biome
        if (cfg.biome === 'fern_jungle') {
          ctx.fillStyle = '#40916C';
          ctx.beginPath();
          ctx.ellipse(-r.w * 0.14, 0, r.w * 0.18, r.h * 0.11, -0.4, 0, Math.PI * 2);
          ctx.ellipse(r.w * 0.16, r.h * 0.08, r.w * 0.14, r.h * 0.09, 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(110, 78, 46, 0.26)';
          ctx.beginPath();
          ctx.arc(-r.w * 0.2, -r.h * 0.05, 4, 0, Math.PI * 2);
          ctx.arc(r.w * 0.18, r.h * 0.15, 3.2, 0, Math.PI * 2);
          ctx.arc(r.w * 0.06, -r.h * 0.18, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        // Double-layer badge if sandLayers >= 2
        if (card.sandLayers >= 2) {
          ctx.fillStyle = 'rgba(59, 49, 43, 0.24)';
          roundRectPath(ctx, -r.w * 0.32, r.h * 0.14, r.w * 0.64, 10, 5);
          ctx.fill();
        } else {
          drawCrispText(ctx, 'Chà!', 0, 2, {
            size: isTiny ? 13 : 15.5,
            font: FONT_DISPLAY,
            color: 'rgba(92, 65, 38, 0.58)',
          });
        }
        ctx.restore();
        ctx.restore();
        return;
      }

      // Uncovered Tile: smooth 3D card flip!
      const scaleX = Math.max(0.06, Math.abs(Math.cos(card.flipAnim * Math.PI)));
      const showFront = card.flipAnim >= 0.5;
      ctx.scale(scaleX, 1);

      if (showFront) {
        const border = card.matched
          ? '#2A9D8F'
          : card.spec.kind !== 'pair'
            ? card.spec.accent
            : INK;
        drawRoundedCard(ctx, -r.w * 0.5, -r.h * 0.5, r.w, r.h, 18, card.spec.bg, border, card.matched ? 3 : 5);
        this.drawCardArtwork(ctx, card, r.w, r.h, time, isTiny, isCompact);
        // Show silly surprised O_O eyes while wrong-pair wobbling!
        if (card.wobble > 0.15) {
          ctx.fillStyle = '#FFFDF7';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(-10, -r.h * 0.28, 5.5, 0, Math.PI * 2);
          ctx.arc(10, -r.h * 0.28, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (card.matched) {
          ctx.save();
          ctx.translate(r.w * 0.34, -r.h * 0.34);
          ctx.fillStyle = '#FFD166';
          drawStarPath(ctx, isTiny ? 9 : 12);
          ctx.fill();
          ctx.restore();
        }
      } else {
        // Ancient Stone Fossil Card Back with carved 3-toe dinosaur print!
        drawRoundedCard(ctx, -r.w * 0.5, -r.h * 0.5, r.w, r.h, 18, '#E0C79C', INK, 5);
        ctx.strokeStyle = 'rgba(105, 76, 46, 0.35)';
        ctx.lineWidth = 2;
        roundRectPath(ctx, -r.w * 0.42, -r.h * 0.4, r.w * 0.84, r.h * 0.8, 12);
        ctx.stroke();
        const ps = Math.min(r.w, r.h) * 0.26;
        ctx.fillStyle = '#8A6744';
        ctx.beginPath();
        ctx.ellipse(0, ps * 0.35, ps * 0.52, ps * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-ps * 0.56, -ps * 0.32, ps * 0.22, ps * 0.34, -0.35, 0, Math.PI * 2);
        ctx.ellipse(0, -ps * 0.52, ps * 0.22, ps * 0.38, 0, 0, Math.PI * 2);
        ctx.ellipse(ps * 0.56, -ps * 0.3, ps * 0.22, ps * 0.34, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  private drawCardArtwork(
    ctx: CanvasRenderingContext2D,
    card: FossilCardState,
    cw: number,
    ch: number,
    time: number,
    isTiny: boolean,
    isCompact: boolean
  ): void {
    const baseScale = Math.min(cw / 145, ch / 122);
    const artY = isTiny ? -ch * 0.1 : -ch * 0.12;
    const spec = card.spec;

    if (spec.kind === 'surprise_duck') {
      drawRubberDuck(ctx, 0, artY, 1.05 * baseScale, card.hop * 0.5);
      drawFunnyHat(ctx, 'crown', 2 * baseScale, artY - 26 * baseScale, 0.65 * baseScale, time);
    } else if (spec.kind === 'surprise_mole') {
      drawSurpriseMole(ctx, 0, artY + 6 * baseScale, 0.95 * baseScale, time, card.sneezeTimer > 0);
    } else if (spec.kind === 'surprise_xray') {
      drawAmberXray(ctx, 0, artY, 0.98 * baseScale, time);
    } else if (spec.kind === 'surprise_wind') {
      drawMagicBroom(ctx, 0, artY, 0.98 * baseScale, time);
    } else if (spec.kind === 'surprise_chili') {
      ctx.save();
      ctx.translate(0, artY + 4);
      ctx.scale(1.15 * baseScale, 1.15 * baseScale);
      ctx.fillStyle = '#E63946';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.quadraticCurveTo(6, -18, 20, -2);
      ctx.quadraticCurveTo(8, 20, -18, 14);
      ctx.quadraticCurveTo(-2, 4, -14, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.ellipse(12, -11, 8, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (spec.artId) {
      this.drawArtId(ctx, spec.artId, 0, artY, baseScale, time);
    }

    drawCrispText(ctx, spec.label, 0, ch * 0.34, {
      size: isTiny ? 12.5 : isCompact ? 14 : 16,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    void FONT_BODY;
  }

  private drawArtId(
    ctx: CanvasRenderingContext2D,
    artId: FossilArtId,
    x: number,
    y: number,
    s: number,
    time: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    switch (artId) {
      case 'trex':
        drawTRex(ctx, 0, 2, 0.88 * s, '#6BCB77', true, time);
        break;
      case 'longneck':
        drawLongNeckDino(ctx, 0, 4, 0.86 * s, '#5AA9E6', true, time);
        break;
      case 'triceratops':
        drawTriceratops(ctx, 0, 4, 0.86 * s, '#FFB703', true, time);
        break;
      case 'pterodactyl':
        drawPterodactyl(ctx, 0, 2, 0.88 * s, time, null);
        break;
      case 'skeleton_trex':
        drawDinoSkeleton(ctx, 'trex', -4 * s, 8 * s, 0.72 * s);
        break;
      case 'skeleton_longneck':
        drawDinoSkeleton(ctx, 'longneck', -4 * s, 12 * s, 0.64 * s);
        break;
      case 'skeleton_tri':
        drawDinoSkeleton(ctx, 'triceratops', -6 * s, 10 * s, 0.68 * s);
        break;
      case 'dino_egg':
        drawDinoEgg(ctx, 0, 0, 0.92 * s, 2);
        break;
      case 'dump_truck':
        drawDumpTruck(ctx, -2 * s, 4 * s, 0.76 * s, false, time, 0.15);
        break;
      case 'fire_truck':
        drawFireTruck(ctx, 0, 4 * s, 0.76 * s, true, time);
        break;
      case 'ice_cream_truck':
        drawIceCreamTruck(ctx, 0, 6 * s, 0.74 * s, time, true);
        break;
      case 'train':
        drawTrain(ctx, 0, 4 * s, 0.76 * s, time);
        break;
      case 'rocket':
        drawRocket(ctx, 0, 4 * s, 0.74 * s, false, time);
        break;
      case 'helicopter':
        drawHelicopter(ctx, 0, 2 * s, 0.78 * s, time, false);
        break;
      case 'puppy':
        drawPuppy(ctx, 0, 4 * s, 0.96 * s, true, time);
        break;
      case 'elephant':
        drawElephant(ctx, 0, 2 * s, 0.92 * s, true, time);
        break;
    }
    ctx.restore();
  }

  private renderRewardCelebration(ctx: CanvasRenderingContext2D, cfg: FossilStageConfig, time: number): void {
    // Festive golden glow circle
    ctx.save();
    ctx.fillStyle = 'rgba(255, 224, 102, 0.25)';
    ctx.beginPath();
    ctx.arc(640, 392, 162 + Math.sin(time * 4) * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const hop = -Math.abs(Math.sin(time * 5.2)) * 24 - Math.sin(this.rewardBounce * Math.PI) * 26;
    ctx.save();
    ctx.translate(640, 404 + hop);
    if (cfg.rewardDino === 'trex') {
      drawTRex(ctx, 0, 0, 2.25, '#6BCB77', true, time);
      drawFunnyHat(ctx, this.rewardHat, 14, -102, 1.45, time);
    } else if (cfg.rewardDino === 'longneck') {
      drawLongNeckDino(ctx, 0, 8, 2.15, '#5AA9E6', true, time);
      drawFunnyHat(ctx, this.rewardHat, 36, -124, 1.38, time);
    } else {
      drawTriceratops(ctx, 0, 8, 2.15, '#FFB703', true, time);
      drawFunnyHat(ctx, this.rewardHat, 6, -86, 1.45, time);
    }
    ctx.restore();

    drawCrispText(ctx, 'Chạm khủng long để đổi mũ vui nhộn nha!', 640, 566, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFF9EE',
      outlineColor: INK,
      outlineWidth: 3.5,
    });
  }

  private brushSandAt(x: number, y: number): boolean {
    if (this.stageComplete) return false;
    if (x < this.pitX || x > this.pitX + this.pitW || y < this.pitY || y > this.pitY + this.pitH) {
      return false;
    }
    this.brushPos = { x, y };
    const cfg = getFossilStage(this.stageId);
    let sweptAny = false;

    for (let i = 0; i < this.cards.length; i++) {
      const card = this.cards[i];
      if (card.sand <= 0) continue;
      const r = this.getCardRect(i, cfg);
      if (x >= r.x - 10 && x <= r.x + r.w + 10 && y >= r.y - 10 && y <= r.y + r.h + 10) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (card.sandLayers >= 2 && card.sand === 1) {
          card.sandLayers = 1;
          card.sand = 0.55;
        } else {
          card.sandLayers = 0;
          card.sand = 0;
        }
        sweptAny = true;
        this.app.particles.puffDust(r.x + r.w * 0.5, r.y + r.h * 0.5, 4);
        if (now - this.lastBrushMs > 105) {
          soundEngine.playBrushSand();
          this.lastBrushMs = now;
        }
      }
    }
    return sweptAny;
  }

  private sweepRandomBuried(maxCount: number): number {
    const buried = this.cards
      .map((c, idx) => ({ c, idx }))
      .filter((it) => it.c.sand > 0);
    for (let i = buried.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [buried[i], buried[j]] = [buried[j], buried[i]];
    }
    const cfg = getFossilStage(this.stageId);
    const chosen = buried.slice(0, maxCount);
    for (const { c, idx } of chosen) {
      c.sand = 0;
      c.sandLayers = 0;
      c.hop = 0.7;
      const r = this.getCardRect(idx, cfg);
      this.app.particles.puffDust(r.x + r.w * 0.5, r.y + r.h * 0.5, 5);
    }
    return chosen.length;
  }

  private highlightUnmatchedPair(durationSec: number): boolean {
    const byPair = new Map<string, number[]>();
    this.cards.forEach((c, idx) => {
      if (c.spec.kind !== 'pair' || c.matched) return;
      const list = byPair.get(c.spec.pairId) ?? [];
      list.push(idx);
      byPair.set(c.spec.pairId, list);
    });
    const candidates = Array.from(byPair.values()).filter((l) => l.length === 2);
    if (candidates.length === 0) return false;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const cfg = getFossilStage(this.stageId);
    for (const idx of pick) {
      const c = this.cards[idx];
      c.sand = 0;
      c.sandLayers = 0;
      c.hintTimer = durationSec;
      const r = this.getCardRect(idx, cfg);
      this.app.particles.burstStars(r.x + r.w * 0.5, r.y + r.h * 0.5, 6);
    }
    return true;
  }

  private triggerSurpriseCard(card: FossilCardState, cx: number, cy: number): void {
    const firstTime = !card.surpriseUsed;
    card.surpriseUsed = true;
    card.hop = 1;

    switch (card.spec.kind) {
      case 'surprise_duck':
        soundEngine.playSqueakDuck();
        if (firstTime) {
          soundEngine.playPartyHorn();
          store.addStars(this.worldId, 1);
          this.app.particles.burstConfetti(cx, cy - 12, 16);
          this.app.particles.emitFloatingText(cx, cy - 30, 'CHÍT! VỊT CỔ ĐẠI!', '#FFD166');
        } else {
          this.app.particles.emitFloatingText(cx, cy - 26, 'CHÍT CHÍT!', '#FFD166');
        }
        break;
      case 'surprise_mole':
        if (firstTime) {
          soundEngine.playGiggle();
          const swept = this.sweepRandomBuried(2);
          this.app.particles.burstStars(cx, cy - 12, 10);
          this.app.particles.emitFloatingText(
            cx,
            cy - 30,
            swept > 0 ? 'Ú ÒA! ĐÀO PHỤ NÈ!' : 'Ú ÒA! HIHI!',
            '#FFB703'
          );
        } else {
          card.sneezeTimer = 1;
          soundEngine.playSneeze();
          this.app.particles.emitFloatingText(cx, cy - 28, 'ÁT-XÌ!', '#FF758F');
        }
        break;
      case 'surprise_xray':
        this.xrayTimer = 2.4;
        soundEngine.playSuccessFanfare();
        this.app.particles.burstStars(cx, cy, 14);
        this.app.particles.emitFloatingText(640, 220, 'KÍNH X-QUANG!', '#FFB703');
        break;
      case 'surprise_wind': {
        soundEngine.playBoing();
        soundEngine.playBrushSand();
        const swept = this.sweepRandomBuried(4);
        this.app.particles.burstConfetti(cx, cy, 14);
        this.app.particles.emitFloatingText(
          640,
          220,
          swept > 0 ? `LỐC XOÁY QUÉT ${swept} Ô!` : 'GIÓ MÁT QUÁ!',
          '#4ECDC4'
        );
        break;
      }
      case 'surprise_chili':
        soundEngine.playSneeze();
        this.highlightUnmatchedPair(2.8);
        this.app.particles.burstStars(cx, cy, 12);
        this.app.particles.emitFloatingText(cx, cy - 30, 'CAY QUÁ HỘ HỘ!', '#FF595E');
        break;
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. 6-Stage selector buttons (y = 100..152, x = 104..508)
    if (ev.y >= 100 && ev.y <= 152) {
      for (let i = 0; i < FOSSIL_STAGES.length; i++) {
        const bx = 104 + i * 68;
        if (ev.x >= bx && ev.x <= bx + 60) {
          soundEngine.playPop(1.0 + i * 0.06);
          this.enterStage(FOSSIL_STAGES[i].id, true);
          return;
        }
      }
    }

    // 2. Bottom buttons
    if (ev.y >= 626 && ev.y <= 688) {
      if (this.stageComplete) {
        if (ev.x >= 410 && ev.x <= 610) {
          soundEngine.playCardFlip();
          this.enterStage(this.stageId, false);
          return;
        }
        if (ev.x >= 640 && ev.x <= 880) {
          soundEngine.playPop(1.2);
          const nextId = this.stageId < FOSSIL_STAGES.length ? this.stageId + 1 : 1;
          this.enterStage(nextId, true);
          return;
        }
      } else {
        if (ev.x >= 270 && ev.x <= 474 && this.peekCooldown <= 0) {
          if (this.highlightUnmatchedPair(2.2)) {
            this.peekCooldown = 5.0;
            soundEngine.playPop(1.3);
            this.app.particles.emitFloatingText(640, 212, 'GỢI Ý NÈ!', '#FFB703');
          }
          return;
        }
        if (ev.x >= 502 && ev.x <= 718) {
          const swept = this.sweepRandomBuried(3);
          soundEngine.playBoing();
          soundEngine.playBrushSand();
          if (swept > 0) {
            this.app.particles.emitFloatingText(640, 212, `QUÉT ${swept} Ô!`, '#4ECDC4');
          }
          return;
        }
        if (ev.x >= 746 && ev.x <= 950) {
          soundEngine.playCardFlip();
          this.enterStage(this.stageId, false);
          return;
        }
      }
    }

    // 3. Celebratory awakened dino tap -> swap funny hat & roar/giggle!
    if (this.stageComplete) {
      if (Math.hypot(ev.x - 640, ev.y - 392) <= 150) {
        this.rewardBounce = 1;
        this.rewardHat = STAGE_HATS[(STAGE_HATS.indexOf(this.rewardHat) + 1) % STAGE_HATS.length];
        if (Math.random() < 0.5) soundEngine.playGiggle();
        else soundEngine.playDinoRoar();
        this.app.particles.burstConfetti(640, 320, 18);
        this.app.particles.emitFloatingText(640, 260, 'HOAN HÔ!', '#FFD166');
      }
      return;
    }

    // 4. Inside Excavation Pit: brush sand OR flip uncovered fossil card!
    if (
      ev.x >= this.pitX &&
      ev.x <= this.pitX + this.pitW &&
      ev.y >= this.pitY &&
      ev.y <= this.pitY + this.pitH
    ) {
      this.brushing = true;
      this.brushPos = { x: ev.x, y: ev.y };

      const cfg = getFossilStage(this.stageId);
      for (let i = 0; i < this.cards.length; i++) {
        const r = this.getCardRect(i, cfg);
        if (ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h) {
          const card = this.cards[i];
          const cx = r.x + r.w * 0.5;
          const cy = r.y + r.h * 0.5;

          if (card.sand > 0) {
            this.brushSandAt(ev.x, ev.y);
            return;
          }

          if (card.spec.kind !== 'pair') {
            if (!card.flipped) {
              card.flipped = true;
              soundEngine.playCardFlip();
            }
            this.triggerSurpriseCard(card, cx, cy);
            return;
          }

          if (this.lockFlip || card.matched || card.flipped) return;
          card.flipped = true;
          soundEngine.playCardFlip();
          this.openIndices.push(i);

          if (this.openIndices.length === 2) {
            const [i1, i2] = this.openIndices;
            const c1 = this.cards[i1];
            const c2 = this.cards[i2];
            if (c1.spec.pairId === c2.spec.pairId) {
              c1.matched = true;
              c2.matched = true;
              c1.hop = 1;
              c2.hop = 1;
              this.openIndices = [];
              this.pairsFound += 1;
              this.comboStreak += 1;

              soundEngine.playSnap();
              this.app.particles.burstStars(cx, cy, 12);
              if (this.comboStreak >= 2 && this.pairsFound < this.totalPairs) {
                soundEngine.playGiggle();
                this.app.particles.burstConfetti(cx, cy - 16, 12);
                this.app.particles.emitFloatingText(cx, cy - 36, `COMBO ×${this.comboStreak}!`, '#FF758F');
              }

              if (this.pairsFound >= this.totalPairs) {
                this.clearedStages.add(this.stageId);
                this.stageComplete = true;
                soundEngine.playDinoRoar();
                soundEngine.playPartyHorn();
                store.addStars(this.worldId, 2);
                this.app.particles.burstConfetti(640, 290, 32);
                void narration.celebrate(`Xuất sắc! Con vượt qua Cấp ${cfg.id} rồi!`);
              } else {
                narration.speak(c1.spec.label, { priority: 'chatter' });
              }
            } else {
              this.comboStreak = 0;
              this.lockFlip = true;
              c1.wobble = 1;
              c2.wobble = 1;
              soundEngine.playBoing();
              this.schedule(() => {
                c1.flipped = false;
                c2.flipped = false;
                this.openIndices = [];
                this.lockFlip = false;
              }, 780);
            }
          }
          return;
        }
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (!this.brushing || this.stageComplete) return;
    this.brushSandAt(ev.x, ev.y);
  }

  onPointerUp(_ev: PointerEventData): void {
    this.brushing = false;
  }
}
