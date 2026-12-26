import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawBrassScrew,
  drawContactShadow,
  drawFeltPatch,
  drawGlossySphere,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import { StaticLayerCache } from '../graphics/spriteCache';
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
  private selectedPaletteType: MarbleModuleType | null = null;
  private draggingModule: {
    type: MarbleModuleType;
    fromSlot?: { col: number; row: number };
    x: number;
    y: number;
    startX: number;
    startY: number;
  } | null = null;
  private dropCooldown = 0;
  private backdropCache = new StaticLayerCache();

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('logic', 1);
    this.sim.clearBalls();
    this.sim.spawnBall(getPegCenter(0, 0).x, 'glass');
    this.sim.spawnBall(getPegCenter(3, 0).x, 'rubber');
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
    this.backdropCache.clear();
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
      this.app.particles.emitChimeRing(bell.x, bell.y, POK_PALETTE.ochre);
      this.app.particles.emitNote(bell.x, bell.y - 24, POK_PALETTE.ochreDark, bell.noteIndex % 2 === 0);
    }
    for (const g of events.gears) {
      soundEngine.playWoodRoll(1.8);
      this.app.particles.emitChimeRing(g.x, g.y, POK_PALETTE.sage);
    }
    for (const b of events.bounces) {
      soundEngine.playBoing();
      this.app.particles.emitChimeRing(b.x, b.y, POK_PALETTE.terracotta);
    }
    for (const s of events.seesaws) {
      soundEngine.playWoodClack(0.55, 1.35);
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Top preset tabs
    for (let i = 0; i < MARBLE_PRESETS.length; i++) {
      const px = 216 + i * 176;
      if (ev.x >= px && ev.x <= px + 166 && ev.y >= 68 && ev.y <= 108) {
        this.activePreset = MARBLE_PRESETS[i].id;
        this.sim.loadPreset(this.activePreset);
        soundEngine.playWoodClack(0.7, 1.2);
        return;
      }
    }

    // 2. Drop 3 burst button (placed cleanly to the right of the back button, above the elevator)
    if (ev.x >= 98 && ev.x <= 216 && ev.y >= 16 && ev.y <= 58) {
      this.spawnBurst();
      return;
    }

    // 3. Ball material selector on right tray bottom
    for (let i = 0; i < BALL_MATERIALS.length; i++) {
      const mx = 1018 + i * 82;
      if (Math.hypot(ev.x - mx, ev.y - 518) <= 34) {
        this.activeMaterial = BALL_MATERIALS[i].id;
        this.selectedPaletteType = null;
        soundEngine.playPop(1.1);
        this.sim.spawnBall(getPegCenter(Math.floor(Math.random() * 5), 0).x, this.activeMaterial);
        return;
      }
    }

    // 4. Right tray modules -> tap to select OR drag onto pegboard
    for (let i = 0; i < PALETTE_MODULES.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const tx = 980 + col * 124;
      const ty = 178 + row * 92;
      if (ev.x >= tx && ev.x <= tx + 114 && ev.y >= ty && ev.y <= ty + 80) {
        const type = PALETTE_MODULES[i].type;
        this.selectedPaletteType = this.selectedPaletteType === type ? null : type;
        this.draggingModule = {
          type,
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
    if (ev.x >= 980 && ev.x <= 1220 && ev.y >= 578 && ev.y <= 628) {
      this.sim.clearBalls();
      soundEngine.playPop(0.8);
      return;
    }

    // 6. Top 5 brass drop funnels (drop exactly into column)
    for (let c = 0; c < MARBLE_COLS; c++) {
      const fx = getPegCenter(c, 0).x;
      if (Math.hypot(ev.x - fx, ev.y - 122) <= 36) {
        this.sim.spawnBall(fx, this.activeMaterial);
        soundEngine.playWoodRoll(1.3);
        return;
      }
    }

    // 7. Peg slot interaction: edit existing OR mount selected palette module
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
      if (this.selectedPaletteType) {
        this.sim.setModule(slot.col, slot.row, this.selectedPaletteType, 0.7);
        soundEngine.playSnap();
        const pos = getPegCenter(slot.col, slot.row);
        this.app.particles.emitChimeRing(pos.x, pos.y, POK_PALETTE.ochre);
        return;
      }
    }

    // 8. Tap empty upper area drops marble at that X
    if (ev.x >= BOARD_X && ev.x <= BOARD_X + BOARD_W && ev.y >= BOARD_Y && ev.y <= 240) {
      this.sim.spawnBall(ev.x, this.activeMaterial);
      soundEngine.playPop(1.12);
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
      this.sim.rotateModuleAt(drag.fromSlot.col, drag.fromSlot.row);
      soundEngine.playSnap();
      return;
    }

    if (!drag.fromSlot && movedDist < 16) {
      // Keep module selected for tap-to-place UX!
      return;
    }

    const targetSlot = this.findNearestPeg(ev.x, ev.y, 64);
    if (targetSlot) {
      if (drag.fromSlot && (drag.fromSlot.col !== targetSlot.col || drag.fromSlot.row !== targetSlot.row)) {
        this.sim.setModule(drag.fromSlot.col, drag.fromSlot.row, null);
      }
      this.sim.setModule(targetSlot.col, targetSlot.row, drag.type, 0.65);
      soundEngine.playSnap();
      const pos = getPegCenter(targetSlot.col, targetSlot.row);
      this.app.particles.emitChimeRing(pos.x, pos.y, POK_PALETTE.ochre);
    } else if (drag.fromSlot) {
      this.sim.setModule(drag.fromSlot.col, drag.fromSlot.row, null);
      soundEngine.playPop(0.82);
    }
  }

  private spawnBurst(): void {
    if (this.dropCooldown > 0) return;
    this.dropCooldown = 0.25;
    for (const c of [0, 2, 4]) {
      this.sim.spawnBall(getPegCenter(c, 0).x, this.activeMaterial);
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
    const stateKey = `${this.activePreset}|${this.activeMaterial}|${this.selectedPaletteType ?? 'none'}`;
    this.app.drawStaticLayer(ctx, this.backdropCache, stateKey, (octx) => {
      fillLinenBackdrop(octx, b, 'morning');

      // Preset wood pills at top
      MARBLE_PRESETS.forEach((p, idx) => {
        const px = 216 + idx * 176;
        const active = p.id === this.activePreset;
        drawWoodPanel(octx, px, 68, 166, 38, 14, {
          fill: active ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
          shadowOffset: active ? 2 : 3,
          depth: active ? 2 : 4,
          borderWidth: 2.4,
        });
        drawCrispText(octx, p.label, px + 83, 88, {
          size: 15,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      });

      // Drop-burst button (clear of top-left back button, subtitle pill, and elevator pulley)
      drawWoodPanel(octx, 100, 18, 114, 38, 14, {
        fill: POK_PALETTE.terracotta,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.6,
      });
      drawCrispText(octx, 'Thả 3 bi', 157, 37, {
        size: 15,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
      });

      // Main wooden pegboard cabinet with 2.5D thickness
      drawContactShadow(octx, BOARD_X + BOARD_W * 0.5, BOARD_Y + BOARD_H + 58, BOARD_W * 0.52, 18, 0.2);
      drawWoodPanel(octx, BOARD_X - 24, BOARD_Y - 12, BOARD_W + 48, BOARD_H + 62, 22, {
        fill: POK_PALETTE.woodLight,
        shadowOffset: 7,
        depth: 6,
        borderWidth: 3.4,
        screws: true,
      });

      // Recessed warm backboard panel
      drawFeltPatch(octx, BOARD_X - 4, BOARD_Y + 6, BOARD_W + 8, BOARD_H + 22, 16, '#F2E8D8', 'rgba(118,78,44,0.14)');

      // Curved wooden top return chute from elevator peak into pegboard
      octx.save();
      octx.strokeStyle = POK_PALETTE.ink;
      octx.lineWidth = 24;
      octx.lineCap = 'round';
      octx.beginPath();
      octx.moveTo(ELEVATOR_X, ELEVATOR_TOP_Y + 6);
      octx.quadraticCurveTo(ELEVATOR_X + 52, ELEVATOR_TOP_Y - 4, BOARD_X + 44, BOARD_Y + 10);
      octx.stroke();
      octx.strokeStyle = POK_PALETTE.woodMid;
      octx.lineWidth = 18;
      octx.stroke();
      octx.restore();

      // Static walnut elevator column housing
      drawWoodPanel(octx, ELEVATOR_X - 24, ELEVATOR_TOP_Y - 12, 48, ELEVATOR_BOTTOM_Y - ELEVATOR_TOP_Y + 34, 16, {
        fill: POK_PALETTE.walnut,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.8,
        verticalGrain: true,
      });

      // 5 brass marble drop funnels along top rail
      for (let c = 0; c < MARBLE_COLS; c++) {
        const fx = getPegCenter(c, 0).x;
        octx.save();
        octx.fillStyle = POK_PALETTE.brass;
        octx.strokeStyle = INK;
        octx.lineWidth = 2.2;
        octx.beginPath();
        octx.moveTo(fx - 20, BOARD_Y - 14);
        octx.lineTo(fx + 20, BOARD_Y - 14);
        octx.lineTo(fx + 10, BOARD_Y + 4);
        octx.lineTo(fx - 10, BOARD_Y + 4);
        octx.closePath();
        octx.fill();
        octx.stroke();
        octx.restore();
      }

      // Bottom angled wooden collector ramp
      octx.save();
      octx.translate(552, COLLECTOR_FLOOR_Y + 2);
      octx.rotate(-0.068);
      drawWoodPanel(octx, -398, -12, 796, 24, 10, {
        fill: POK_PALETTE.walnut,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.6,
      });
      octx.restore();

      // Peg holes (soft highlight halo when a palette module is selected for tap-to-place)
      for (let r = 0; r < MARBLE_ROWS; r++) {
        for (let c = 0; c < MARBLE_COLS; c++) {
          const p = getPegCenter(c, r);
          const occupied = Boolean(this.sim.getModule(c, r));
          octx.save();
          if (!occupied && this.selectedPaletteType) {
            octx.strokeStyle = 'rgba(220,117,88,0.55)';
            octx.lineWidth = 2.6;
            octx.setLineDash([4, 4]);
            octx.beginPath();
            octx.arc(p.x, p.y, 24, 0, Math.PI * 2);
            octx.stroke();
            octx.setLineDash([]);
          }
          octx.fillStyle = '#A98D6C';
          octx.strokeStyle = 'rgba(60,49,43,0.45)';
          octx.lineWidth = 2;
          octx.beginPath();
          octx.arc(p.x, p.y, 10, 0, Math.PI * 2);
          octx.fill();
          octx.stroke();
          octx.restore();
        }
      }

      // Right wooden module tray
      drawWoodPanel(octx, 968, 122, 268, 520, 22, {
        fill: POK_PALETTE.woodMid,
        shadowOffset: 6,
        depth: 6,
        borderWidth: 3.2,
      });
      drawCrispText(octx, 'Chạm / kéo gắn chốt', 1102, 152, {
        size: 15,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      for (let i = 0; i < PALETTE_MODULES.length; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const tx = 980 + col * 124;
        const ty = 178 + row * 92;
        const selected = this.selectedPaletteType === PALETTE_MODULES[i].type;
        drawFeltPatch(
          octx,
          tx,
          ty,
          114,
          80,
          14,
          selected ? POK_PALETTE.feltYellow : POK_PALETTE.paper,
          selected ? POK_PALETTE.terracotta : 'rgba(118,78,44,0.2)'
        );
        this.drawModule(
          octx,
          PALETTE_MODULES[i].type,
          tx + 57,
          ty + 32,
          PALETTE_MODULES[i].type === 'ramp_right' ? 0.25 : PALETTE_MODULES[i].type === 'ramp_left' ? -0.25 : 0,
          0,
          0.56
        );
        drawCrispText(octx, PALETTE_MODULES[i].label, tx + 57, ty + 66, {
          size: 12,
          weight: 800,
          color: INK,
        });
      }

      // Ball material picker
      drawCrispText(octx, 'Chọn & thả bi', 1102, 474, {
        size: 15,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
      BALL_MATERIALS.forEach((m, i) => {
        const mx = 1018 + i * 82;
        const active = m.id === this.activeMaterial;
        octx.save();
        if (active) {
          octx.fillStyle = 'rgba(242,193,78,0.48)';
          octx.beginPath();
          octx.arc(mx, 518, 28, 0, Math.PI * 2);
          octx.fill();
        }
        octx.restore();
        drawGlossySphere(octx, mx, 518, 19, m.color, m.id);
        drawCrispText(octx, m.label, mx, 554, { size: 11, weight: 800, color: INK });
      });

      // Clear marbles button
      drawWoodPanel(octx, 980, 580, 240, 46, 14, {
        fill: POK_PALETTE.feltRose,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.4,
      });
      drawCrispText(octx, 'Cất bi vào rổ', 1100, 603, {
        size: 15,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Live animated elevator slats + wheel
    this.drawElevator(ctx);

    // Mounted physical modules
    for (const mod of this.sim.modules.values()) {
      const p = getPegCenter(mod.col, mod.row);
      this.drawModule(ctx, mod.type, p.x, p.y, mod.angle, mod.flash);
    }

    // Glossy 3D marbles (blitted from sprite cache)
    for (const ball of this.sim.balls) {
      drawGlossySphere(
        ctx,
        ball.body.position.x,
        ball.body.position.y,
        ball.radius,
        ball.color,
        ball.material
      );
    }

    if (this.draggingModule) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      this.drawModule(ctx, this.draggingModule.type, this.draggingModule.x, this.draggingModule.y, 0, 0.4, 0.95);
      ctx.restore();
    }
  }

  private drawElevator(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < 4; i++) {
      const p = ((this.sim.wheelAngle * 0.16 + i / 4) % 1 + 1) % 1;
      const sy = ELEVATOR_BOTTOM_Y + (ELEVATOR_TOP_Y - ELEVATOR_BOTTOM_Y) * p;
      drawWoodPanel(ctx, ELEVATOR_X - 21, sy - 6, 42, 12, 5, {
        fill: POK_PALETTE.ochre,
        shadowOffset: 0,
        depth: 2,
        borderWidth: 2,
      });
    }

    ctx.save();
    ctx.translate(ELEVATOR_X, ELEVATOR_TOP_Y - 4);
    ctx.rotate(this.sim.wheelAngle);
    drawGlossySphere(ctx, 0, 0, 17, POK_PALETTE.brass, 'wood');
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
      ctx.fillStyle = `rgba(242, 193, 78, ${flash * 0.34})`;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    if (type === 'ramp_right' || type === 'ramp_left' || type === 'seesaw') {
      ctx.rotate(angle);
      const fill = type === 'seesaw' ? POK_PALETTE.slateBlue : POK_PALETTE.woodDark;
      drawWoodPanel(ctx, -60, -9, 120, 18, 7, { fill, shadowOffset: 2, depth: 3, borderWidth: 2.6 });
      drawBrassScrew(ctx, 0, 0, 6);
    } else if (type === 'bell') {
      const sc = 1 + flash * 0.14;
      ctx.scale(sc, sc);
      drawGlossySphere(ctx, 0, 0, 26, POK_PALETTE.ochre, 'glass');
      ctx.strokeStyle = POK_PALETTE.brassDark;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
      drawBrassScrew(ctx, 0, 0, 5.5);
    } else if (type === 'gear') {
      ctx.rotate(angle);
      // Matches the real 3-blade compound Matter.js collider (76x12 rotated by 0/60/120 deg)!
      ctx.fillStyle = POK_PALETTE.sage;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((Math.PI * i) / 3);
        roundRectPath(ctx, -38, -6, 76, 12, 4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      drawGlossySphere(ctx, 0, 0, 15, POK_PALETTE.sageDark, 'wood');
      drawBrassScrew(ctx, 0, 0, 5);
    } else if (type === 'bouncer') {
      const sc = 1 + flash * 0.2;
      ctx.scale(sc, sc);
      drawGlossySphere(ctx, 0, 0, 25, POK_PALETTE.terracotta, 'rubber');
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
