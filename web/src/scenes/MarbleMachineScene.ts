import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawBrassScrew,
  drawFeltPatch,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import {
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  COLLECTOR_FLOOR_Y,
  ELEVATOR_BOTTOM_Y,
  ELEVATOR_TOP_Y,
  ELEVATOR_X,
  MARBLE_COLS,
  MARBLE_PRESETS,
  MARBLE_ROWS,
  MarbleMachineSimulation,
  MarbleMaterial,
  MarbleModuleType,
  MarblePreset,
  getPegCenter,
} from '../toys/marbleMachineLogic';

const PALETTE_MODULES: Array<{ type: MarbleModuleType; label: string; color: string }> = [
  { type: 'ramp_right', label: 'Máng →', color: POK_PALETTE.woodDark },
  { type: 'ramp_left', label: '← Máng', color: POK_PALETTE.woodDark },
  { type: 'gear', label: 'Bánh răng', color: POK_PALETTE.sage },
  { type: 'bell', label: 'Chuông', color: POK_PALETTE.ochre },
  { type: 'seesaw', label: 'Bập bênh', color: POK_PALETTE.slateBlue },
  { type: 'bouncer', label: 'Đệm nảy', color: POK_PALETTE.terracotta },
];

const BALL_MATERIALS: Array<{ id: MarbleMaterial; label: string; color: string }> = [
  { id: 'glass', label: 'Thủy tinh', color: POK_PALETTE.terracotta },
  { id: 'steel', label: 'Thép', color: '#7D8A96' },
  { id: 'rubber', label: 'Cao su', color: POK_PALETTE.sage },
];

export class MarbleMachineScene implements Scene {
  id: SceneId = 'marble';
  title = 'Máy Bi Gỗ Kỳ Diệu';

  private app!: GameApp;
  private sim = new MarbleMachineSimulation('chime_cascade');
  private activePreset: MarblePreset['id'] = 'chime_cascade';
  private activeMaterial: MarbleMaterial = 'glass';
  private draggingModule: {
    type: MarbleModuleType;
    fromSlot?: { col: number; row: number };
    x: number;
    y: number;
    startX: number;
    startY: number;
  } | null = null;
  private dropCooldown = 0;

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('logic', 1);
    this.sim.clearBalls();
    this.sim.spawnBall(BOARD_X + 100, 'glass');
    this.sim.spawnBall(BOARD_X + 380, 'rubber');
    if (!app.hasSeenScene('marble')) {
      app.markSceneSeen('marble');
      narration.speak(
        'Máy bi gỗ kỳ diệu! Con xoay máng gỗ rồi thả bi nghe chuông ngân nha!',
        { clipId: 'pok_toy_marble', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.draggingModule = null;
    this.sim.clearBalls();
  }

  getRepeatInstruction(): string {
    return 'Máy bi gỗ kỳ diệu! Con xoay máng gỗ rồi thả bi nghe chuông ngân nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_marble';
  }

  update(dt: number): void {
    if (this.dropCooldown > 0) this.dropCooldown -= dt;
    const events = this.sim.step(dt);
    for (const bell of events.bells) {
      soundEngine.playBellChime(bell.noteIndex, 0.22);
      this.app.particles.emitRipple(bell.x, bell.y, '#F2C14E');
    }
    for (const g of events.gears) {
      soundEngine.playWoodRoll(1.8);
      this.app.particles.emitRipple(g.x, g.y, '#81B29A');
    }
    for (const b of events.bounces) {
      soundEngine.playBoing();
      this.app.particles.emitRipple(b.x, b.y, '#E07A5F');
    }
    for (const s of events.seesaws) {
      soundEngine.playWoodClack(0.55, 1.35);
      this.app.particles.emitRipple(s.x, s.y, '#6D9DC5');
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Top preset tabs (x=212..740, y=68..108)
    for (let i = 0; i < MARBLE_PRESETS.length; i++) {
      const px = 212 + i * 176;
      if (ev.x >= px && ev.x <= px + 166 && ev.y >= 68 && ev.y <= 108) {
        this.activePreset = MARBLE_PRESETS[i].id;
        this.sim.loadPreset(this.activePreset);
        soundEngine.playWoodClack(0.7, 1.2);
        return;
      }
    }

    // 2. Drop lever on left-top (x=110..192, y=68..112)
    if (ev.x >= 96 && ev.x <= 198 && ev.y >= 68 && ev.y <= 122) {
      this.spawnBurst();
      return;
    }

    // 3. Ball material selector on right tray bottom
    for (let i = 0; i < BALL_MATERIALS.length; i++) {
      const mx = 1004 + i * 80;
      if (Math.hypot(ev.x - mx, ev.y - 522) <= 34) {
        this.activeMaterial = BALL_MATERIALS[i].id;
        soundEngine.playPop(1.1);
        this.sim.spawnBall(BOARD_X + 120 + Math.random() * 480, this.activeMaterial);
        return;
      }
    }

    // 4. Right tray modules -> drag onto peg board
    for (let i = 0; i < PALETTE_MODULES.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const tx = 984 + col * 124;
      const ty = 178 + row * 94;
      if (ev.x >= tx && ev.x <= tx + 114 && ev.y >= ty && ev.y <= ty + 82) {
        this.draggingModule = {
          type: PALETTE_MODULES[i].type,
          x: ev.x,
          y: ev.y,
          startX: ev.x,
          startY: ev.y,
        };
        soundEngine.playWoodClack(0.5, 1.3);
        return;
      }
    }

    // 5. Clear balls button
    if (ev.x >= 984 && ev.x <= 1222 && ev.y >= 578 && ev.y <= 628) {
      this.sim.clearBalls();
      soundEngine.playPop(0.8);
      return;
    }

    // 6. Drop a marble anywhere along top rail of pegboard
    if (ev.x >= BOARD_X && ev.x <= BOARD_X + BOARD_W && ev.y >= 112 && ev.y <= 156) {
      this.sim.spawnBall(ev.x, this.activeMaterial);
      soundEngine.playWoodRoll(1.4);
      return;
    }

    // 7. Existing module on pegboard -> tap to flip/cycle, or drag to move/remove
    const slot = this.findNearestPeg(ev.x, ev.y, 48);
    if (slot) {
      const existing = this.sim.getModule(slot.col, slot.row);
      if (existing) {
        this.draggingModule = {
          type: existing.type,
          fromSlot: slot,
          x: ev.x,
          y: ev.y,
          startX: ev.x,
          startY: ev.y,
        };
        soundEngine.playPop(1.0);
        return;
      }
    }

    // 8. Tap anywhere else inside board drops a marble gently
    if (ev.x >= BOARD_X && ev.x <= BOARD_X + BOARD_W && ev.y >= BOARD_Y && ev.y <= BOARD_Y + BOARD_H) {
      this.sim.spawnBall(ev.x, this.activeMaterial);
      soundEngine.playPop(1.15);
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.draggingModule) {
      this.draggingModule.x = ev.x;
      this.draggingModule.y = ev.y;
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (!this.draggingModule) return;
    const drag = this.draggingModule;
    this.draggingModule = null;

    const movedDist = Math.hypot(ev.x - drag.startX, ev.y - drag.startY);
    if (drag.fromSlot && movedDist < 16) {
      // Quick tap flips ramp or cycles module type
      this.sim.rotateModuleAt(drag.fromSlot.col, drag.fromSlot.row);
      soundEngine.playSnap();
      return;
    }

    const targetSlot = this.findNearestPeg(ev.x, ev.y, 64);
    if (targetSlot) {
      if (drag.fromSlot && (drag.fromSlot.col !== targetSlot.col || drag.fromSlot.row !== targetSlot.row)) {
        this.sim.setModule(drag.fromSlot.col, drag.fromSlot.row, null);
      }
      this.sim.setModule(targetSlot.col, targetSlot.row, drag.type);
      soundEngine.playSnap();
      const pos = getPegCenter(targetSlot.col, targetSlot.row);
      this.app.particles.emitRipple(pos.x, pos.y, '#F2C14E');
    } else if (drag.fromSlot) {
      // Dragged off the pegboard removes module cleanly
      this.sim.setModule(drag.fromSlot.col, drag.fromSlot.row, null);
      soundEngine.playPop(0.82);
    }
  }

  private spawnBurst(): void {
    if (this.dropCooldown > 0) return;
    this.dropCooldown = 0.25;
    for (let i = 0; i < 3; i++) {
      this.sim.spawnBall(BOARD_X + 100 + i * 240 + (Math.random() - 0.5) * 40, this.activeMaterial);
    }
    soundEngine.playBellChime(3, 0.18);
  }

  private findNearestPeg(x: number, y: number, maxDist: number): { col: number; row: number } | null {
    let best: { col: number; row: number } | null = null;
    let bestD = maxDist;
    for (let r = 0; r < MARBLE_ROWS; r++) {
      for (let c = 0; c < MARBLE_COLS; c++) {
        const p = getPegCenter(c, r);
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < bestD) {
          bestD = d;
          best = { col: c, row: r };
        }
      }
    }
    return best;
  }

  render(ctx: CanvasRenderingContext2D, _time: number): void {
    const b = getVisibleWorldBounds();
    fillLinenBackdrop(ctx, b, 'morning');

    // Preset wood pills at top
    MARBLE_PRESETS.forEach((p, idx) => {
      const px = 212 + idx * 176;
      const active = p.id === this.activePreset;
      drawWoodPanel(ctx, px, 68, 166, 38, 14, {
        fill: active ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
        shadowOffset: active ? 2 : 3,
        borderWidth: 2.5,
      });
      drawCrispText(ctx, p.label, px + 83, 88, {
        size: 15,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Drop-burst button
    drawWoodPanel(ctx, 100, 68, 96, 40, 14, {
      fill: POK_PALETTE.terracotta,
      shadowOffset: 3,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, 'Thả 3 bi', 148, 88, {
      size: 15,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    // Main wooden pegboard frame
    drawWoodPanel(ctx, BOARD_X - 24, BOARD_Y - 12, BOARD_W + 48, BOARD_H + 62, 22, {
      fill: POK_PALETTE.woodLight,
      shadowOffset: 7,
      borderWidth: 3.4,
      screws: true,
    });

    // Recessed warm paper back inside board
    drawFeltPatch(ctx, BOARD_X - 4, BOARD_Y + 4, BOARD_W + 8, BOARD_H + 26, 16, '#F4EADF', 'rgba(118,78,44,0.16)');

    // Left wooden marble elevator wheel
    this.drawElevator(ctx);

    // Bottom angled wooden collector ramp
    ctx.save();
    ctx.translate(552, COLLECTOR_FLOOR_Y + 6);
    ctx.rotate(-0.055);
    drawWoodPanel(ctx, -400, -12, 800, 24, 10, { fill: POK_PALETTE.walnut, shadowOffset: 3, borderWidth: 2.6 });
    ctx.restore();

    // Peg holes
    for (let r = 0; r < MARBLE_ROWS; r++) {
      for (let c = 0; c < MARBLE_COLS; c++) {
        const p = getPegCenter(c, r);
        ctx.save();
        ctx.fillStyle = '#B79C7C';
        ctx.strokeStyle = 'rgba(60,49,43,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Mounted modules
    for (const mod of this.sim.modules.values()) {
      const p = getPegCenter(mod.col, mod.row);
      this.drawModule(ctx, mod.type, p.x, p.y, mod.angle, mod.flash);
    }

    // Marbles
    for (const ball of this.sim.balls) {
      const { x, y } = ball.body.position;
      ctx.save();
      ctx.fillStyle = 'rgba(60,49,43,0.18)';
      ctx.beginPath();
      ctx.arc(x + 2, y + 4, ball.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = ball.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,253,247,0.62)';
      ctx.beginPath();
      ctx.arc(x - ball.radius * 0.32, y - ball.radius * 0.32, ball.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Right wooden module tray
    drawWoodPanel(ctx, 970, 122, 268, 520, 22, {
      fill: POK_PALETTE.woodMid,
      shadowOffset: 6,
      borderWidth: 3.2,
    });
    drawCrispText(ctx, 'Kéo gắn vào chốt', 1104, 154, {
      size: 16,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    for (let i = 0; i < PALETTE_MODULES.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const tx = 984 + col * 124;
      const ty = 178 + row * 94;
      drawFeltPatch(ctx, tx, ty, 114, 82, 14, POK_PALETTE.paper, 'rgba(118,78,44,0.2)');
      this.drawModule(
        ctx,
        PALETTE_MODULES[i].type,
        tx + 57,
        ty + 34,
        PALETTE_MODULES[i].type === 'ramp_right' ? 0.25 : PALETTE_MODULES[i].type === 'ramp_left' ? -0.25 : 0,
        0,
        0.58
      );
      drawCrispText(ctx, PALETTE_MODULES[i].label, tx + 57, ty + 68, {
        size: 12,
        weight: 800,
        color: POK_PALETTE.inkSoft,
      });
    }

    // Ball material picker
    drawCrispText(ctx, 'Chọn bi thả', 1104, 476, {
      size: 15,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    BALL_MATERIALS.forEach((m, i) => {
      const mx = 1004 + i * 80;
      const active = m.id === this.activeMaterial;
      ctx.save();
      if (active) {
        ctx.fillStyle = 'rgba(242,193,78,0.45)';
        ctx.beginPath();
        ctx.arc(mx, 522, 29, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = m.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = active ? 3.2 : 2.4;
      ctx.beginPath();
      ctx.arc(mx, 522, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawCrispText(ctx, m.label, mx, 558, { size: 11, weight: 800, color: INK });
    });

    // Clear marbles button
    drawWoodPanel(ctx, 984, 582, 238, 44, 14, {
      fill: POK_PALETTE.feltRose,
      shadowOffset: 3,
      borderWidth: 2.4,
    });
    drawCrispText(ctx, 'Cất bi vào rổ', 1103, 604, {
      size: 15,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Currently dragged module ghost
    if (this.draggingModule) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      this.drawModule(ctx, this.draggingModule.type, this.draggingModule.x, this.draggingModule.y, 0, 0.4, 0.95);
      ctx.restore();
    }
  }

  private drawElevator(ctx: CanvasRenderingContext2D): void {
    // Vertical wooden lift track
    drawWoodPanel(ctx, ELEVATOR_X - 24, ELEVATOR_TOP_Y - 12, 48, ELEVATOR_BOTTOM_Y - ELEVATOR_TOP_Y + 34, 16, {
      fill: POK_PALETTE.walnut,
      shadowOffset: 3,
      borderWidth: 2.8,
      verticalGrain: true,
    });

    // Moving wooden scoops rising smoothly
    for (let i = 0; i < 4; i++) {
      const p = ((this.sim.wheelAngle * 0.16 + i / 4) % 1 + 1) % 1;
      const sy = ELEVATOR_BOTTOM_Y + (ELEVATOR_TOP_Y - ELEVATOR_BOTTOM_Y) * p;
      drawWoodPanel(ctx, ELEVATOR_X - 20, sy - 6, 40, 12, 5, {
        fill: POK_PALETTE.ochre,
        shadowOffset: 0,
        borderWidth: 2,
      });
    }

    // Little decorative pulley wheel at top
    ctx.save();
    ctx.translate(ELEVATOR_X, ELEVATOR_TOP_Y - 4);
    ctx.rotate(this.sim.wheelAngle);
    ctx.fillStyle = POK_PALETTE.brass;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawModule(
    ctx: CanvasRenderingContext2D,
    type: MarbleModuleType,
    cx: number,
    cy: number,
    angle: number,
    flash: number,
    scale = 1
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    if (flash > 0.05) {
      ctx.fillStyle = `rgba(242, 193, 78, ${flash * 0.35})`;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    if (type === 'ramp_right' || type === 'ramp_left' || type === 'seesaw') {
      ctx.rotate(angle);
      const fill = type === 'seesaw' ? POK_PALETTE.slateBlue : POK_PALETTE.woodDark;
      drawWoodPanel(ctx, -60, -9, 120, 18, 7, { fill, shadowOffset: 2, borderWidth: 2.6 });
      drawBrassScrew(ctx, 0, 0, 6);
    } else if (type === 'bell') {
      const sc = 1 + flash * 0.14;
      ctx.scale(sc, sc);
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,253,247,0.5)';
      ctx.beginPath();
      ctx.arc(-8, -8, 9, 0, Math.PI * 2);
      ctx.fill();
      drawBrassScrew(ctx, 0, 0, 5.5);
    } else if (type === 'gear') {
      ctx.rotate(angle);
      ctx.fillStyle = POK_PALETTE.sage;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((Math.PI * 2 * i) / 6);
        roundRectPath(ctx, -7, -34, 14, 20, 4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawBrassScrew(ctx, 0, 0, 5.5);
    } else if (type === 'bouncer') {
      const sc = 1 + flash * 0.2;
      ctx.scale(sc, sc);
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
