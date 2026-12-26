import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import { POK_PALETTE, drawFeltPatch, drawWoodPanel, fillLinenBackdrop } from '../graphics/pokArt';
import {
  BLOB_SPECS,
  BlobTimbre,
  MELODY_PRESETS,
  MusicalBlobsState,
  SEQ_ROWS,
  SEQ_STEPS,
  applyMelodyPreset,
  clearSeqGrid,
  createMusicalBlobsState,
  setSeqPeg,
  stepMusicalBlobs,
  triggerBlob,
} from '../toys/musicalBlobsLogic';

const GRID_X = 240;
const GRID_Y = 344;
const CELL_W = 104;
const CELL_H = 44;

const TIMBRES: Array<{ id: BlobTimbre; label: string }> = [
  { id: 'vocal', label: 'Giọng hát' },
  { id: 'marimba', label: 'Đàn gỗ' },
  { id: 'kalimba', label: 'Kalimba' },
];

export class MusicalBlobsScene implements Scene {
  id: SceneId = 'blobs';
  title = 'Nhạc Sĩ Đốm Mềm';

  private app!: GameApp;
  private state: MusicalBlobsState = createMusicalBlobsState();
  private paintValue: boolean | null = null;
  private lastBlobHit = -1;
  private lastPaintCell = '';

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('family', 1);
    if (!app.hasSeenScene('blobs')) {
      app.markSceneSeen('blobs');
      narration.speak(
        'Nhạc sĩ đốm mềm! Chạm các bạn đốm hoặc cắm ghim gỗ tạo bản nhạc vui nha!',
        { clipId: 'pok_toy_blobs', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.paintValue = null;
    this.lastBlobHit = -1;
  }

  getRepeatInstruction(): string {
    return 'Nhạc sĩ đốm mềm! Chạm các bạn đốm hoặc cắm ghim gỗ tạo bản nhạc vui nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_blobs';
  }

  update(dt: number): void {
    const res = stepMusicalBlobs(this.state, dt);
    if (res.stepped) {
      for (const idx of res.triggeredBlobs) {
        soundEngine.playBlobSing(BLOB_SPECS[idx].noteIndex, this.state.timbre, 0.3);
      }
      if (res.woodPercussion) {
        soundEngine.playWoodClack(0.6, 1.45);
      }
    }
  }

  private getBlobPos(index: number): { x: number; y: number } {
    return {
      x: 226 + index * 138,
      y: 236 + (index % 2) * 14,
    };
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Check Timbre switcher top row
    for (let i = 0; i < TIMBRES.length; i++) {
      const tx = 148 + i * 116;
      if (ev.x >= tx && ev.x <= tx + 106 && ev.y >= 68 && ev.y <= 108) {
        this.state.timbre = TIMBRES[i].id;
        soundEngine.playBlobSing(2, this.state.timbre, 0.28);
        return;
      }
    }

    // 2. Preset melody buttons top-right
    for (let i = 0; i < MELODY_PRESETS.length; i++) {
      const px = 540 + i * 148;
      if (ev.x >= px && ev.x <= px + 138 && ev.y >= 68 && ev.y <= 108) {
        applyMelodyPreset(this.state, i);
        soundEngine.playBellChime(i + 1, 0.2);
        return;
      }
    }

    // 3. Play/Pause & Tempo & Clear buttons below grid
    if (ev.x >= 240 && ev.x <= 394 && ev.y >= 624 && ev.y <= 674) {
      this.state.playing = !this.state.playing;
      soundEngine.playToggleClick(this.state.playing);
      return;
    }
    if (ev.x >= 412 && ev.x <= 560 && ev.y >= 624 && ev.y <= 674) {
      this.state.bpm = this.state.bpm < 110 ? 128 : 88;
      soundEngine.playPop(this.state.bpm > 110 ? 1.2 : 0.9);
      return;
    }
    if (ev.x >= 910 && ev.x <= 1072 && ev.y >= 624 && ev.y <= 674) {
      clearSeqGrid(this.state);
      soundEngine.playWoodClack(0.55, 0.85);
      return;
    }

    // 4. Tap squishy singing blobs on stage
    for (let i = 0; i < BLOB_SPECS.length; i++) {
      const p = this.getBlobPos(i);
      if (Math.hypot(ev.x - p.x, ev.y - p.y) <= BLOB_SPECS[i].radius + 16) {
        this.singBlob(i);
        return;
      }
    }

    // 5. Sequencer pegboard grid
    const cell = this.findGridCell(ev.x, ev.y);
    if (cell) {
      const next = !this.state.grid[cell.row][cell.col];
      this.paintValue = next;
      this.lastPaintCell = `${cell.row},${cell.col}`;
      setSeqPeg(this.state, cell.row, cell.col, next);
      if (next) {
        if (cell.row < 5) {
          this.singBlob(4 - cell.row);
        } else {
          soundEngine.playWoodClack(0.65, 1.45);
        }
      } else {
        soundEngine.playPop(0.8);
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    // Glissando across blobs
    let hitBlob = -1;
    for (let i = 0; i < BLOB_SPECS.length; i++) {
      const p = this.getBlobPos(i);
      if (Math.hypot(ev.x - p.x, ev.y - p.y) <= BLOB_SPECS[i].radius + 10) {
        hitBlob = i;
        break;
      }
    }
    if (hitBlob !== -1 && hitBlob !== this.lastBlobHit) {
      this.lastBlobHit = hitBlob;
      this.singBlob(hitBlob);
    } else if (hitBlob === -1) {
      this.lastBlobHit = -1;
    }

    // Drag-paint pegs on grid
    if (this.paintValue !== null) {
      const cell = this.findGridCell(ev.x, ev.y);
      if (cell) {
        const key = `${cell.row},${cell.col}`;
        if (key !== this.lastPaintCell) {
          this.lastPaintCell = key;
          setSeqPeg(this.state, cell.row, cell.col, this.paintValue);
          if (this.paintValue) {
            if (cell.row < 5) soundEngine.playBlobSing(4 - cell.row, this.state.timbre, 0.22);
            else soundEngine.playWoodClack(0.55, 1.4);
          }
        }
      }
    }
  }

  onPointerUp(): void {
    this.paintValue = null;
    this.lastBlobHit = -1;
    this.lastPaintCell = '';
  }

  private singBlob(index: number): void {
    triggerBlob(this.state, index);
    soundEngine.playBlobSing(BLOB_SPECS[index].noteIndex, this.state.timbre, 0.34);
    const p = this.getBlobPos(index);
    this.app.particles.emitRipple(p.x, p.y, BLOB_SPECS[index].color);
  }

  private findGridCell(x: number, y: number): { row: number; col: number } | null {
    if (x < GRID_X || x >= GRID_X + CELL_W * SEQ_STEPS) return null;
    if (y < GRID_Y || y >= GRID_Y + CELL_H * SEQ_ROWS) return null;
    const col = Math.floor((x - GRID_X) / CELL_W);
    const row = Math.floor((y - GRID_Y) / CELL_H);
    return { row, col };
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    fillLinenBackdrop(ctx, b, 'morning');

    // Top Timbre Switchers
    TIMBRES.forEach((t, i) => {
      const tx = 148 + i * 116;
      const active = this.state.timbre === t.id;
      drawWoodPanel(ctx, tx, 68, 106, 38, 14, {
        fill: active ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
        shadowOffset: active ? 2 : 3,
        borderWidth: 2.5,
      });
      drawCrispText(ctx, t.label, tx + 53, 88, { size: 14, weight: 800, font: FONT_DISPLAY, color: INK });
    });

    // Preset Melody pills
    MELODY_PRESETS.forEach((preset, i) => {
      const px = 540 + i * 148;
      drawWoodPanel(ctx, px, 68, 138, 38, 14, {
        fill: POK_PALETTE.feltBlue,
        shadowOffset: 3,
        borderWidth: 2.4,
      });
      drawCrispText(ctx, preset.label, px + 69, 88, { size: 14, weight: 800, font: FONT_DISPLAY, color: INK });
    });

    // Wooden Stage ledge under blobs
    drawWoodPanel(ctx, 136, 266, 1008, 34, 14, { fill: POK_PALETTE.woodDark, shadowOffset: 4, borderWidth: 2.8 });

    // Singing squishy Blobs looking at pointer!
    BLOB_SPECS.forEach((blob, i) => {
      const p = this.getBlobPos(i);
      const jump = Math.sin(this.state.blobJump[i] * Math.PI) * 26;
      const squish = 1 + Math.sin(this.state.blobPulse[i] * Math.PI) * 0.16;
      const breathe = Math.sin(time * 2.1 + i * 0.8) * 2.5;
      const mouth = this.state.blobMouth[i];

      ctx.save();
      ctx.translate(p.x, p.y - jump + breathe);
      ctx.scale(squish, 1 / Math.sqrt(squish));

      ctx.fillStyle = blob.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, blob.radius, blob.radius * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes tracking touch pointer
      const dx = this.app.pointerX - p.x;
      const dy = this.app.pointerY - p.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ex = (dx / dist) * 3.5;
      const ey = (dy / dist) * 2.5;

      for (const ox of [-12, 12]) {
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(ox, -10, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ox + ex, -10 + ey, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      if (mouth > 0.12) {
        ctx.fillStyle = '#6E3335';
        ctx.beginPath();
        ctx.ellipse(0, 10, 9 + mouth * 6, 5 + mouth * 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 8, 8, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }

      ctx.restore();
      drawCrispText(ctx, blob.name, p.x, 283, { size: 13, weight: 800, color: '#FFFDF7' });
    });

    // Sequencer wooden pegboard
    drawWoodPanel(ctx, 136, 326, 1008, 290, 22, {
      fill: POK_PALETTE.woodMid,
      shadowOffset: 6,
      borderWidth: 3.2,
      screws: true,
    });
    drawFeltPatch(ctx, GRID_X - 8, GRID_Y - 6, CELL_W * SEQ_STEPS + 16, CELL_H * SEQ_ROWS + 12, 14, POK_PALETTE.paper);

    // Highlight active playhead column
    if (this.state.playing) {
      ctx.save();
      ctx.fillStyle = 'rgba(242, 193, 78, 0.28)';
      roundRectPath(ctx, GRID_X + this.state.currentStep * CELL_W + 4, GRID_Y - 2, CELL_W - 8, CELL_H * SEQ_ROWS + 4, 12);
      ctx.fill();
      ctx.restore();
    }

    // Row labels on left
    const rowLabels = ['La', 'Sol', 'Mi', 'Rê', 'Đô', 'Gõ'];
    for (let r = 0; r < SEQ_ROWS; r++) {
      const cy = GRID_Y + r * CELL_H + CELL_H * 0.5;
      drawCrispText(ctx, rowLabels[r], 188, cy, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: r < 5 ? BLOB_SPECS[4 - r].color : POK_PALETTE.walnutDeep,
      });
      for (let c = 0; c < SEQ_STEPS; c++) {
        const cx = GRID_X + c * CELL_W + CELL_W * 0.5;
        const on = this.state.grid[r][c];
        ctx.save();
        if (on) {
          const col = r < 5 ? BLOB_SPECS[4 - r].color : POK_PALETTE.walnut;
          ctx.fillStyle = col;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(cx, cy, c === this.state.currentStep && this.state.playing ? 18 : 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#D8CCB8';
          ctx.beginPath();
          ctx.arc(cx, cy, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Bottom Play/Pause, Tempo, Clear controls
    drawWoodPanel(ctx, 240, 626, 154, 48, 16, {
      fill: this.state.playing ? POK_PALETTE.sage : POK_PALETTE.ochre,
      shadowOffset: 3,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, this.state.playing ? 'Tạm dừng' : 'Phát nhạc', 317, 650, {
      size: 17,
      weight: 800,
      font: FONT_DISPLAY,
      color: this.state.playing ? '#FFFDF7' : INK,
    });

    drawWoodPanel(ctx, 412, 626, 148, 48, 16, {
      fill: POK_PALETTE.feltCream,
      shadowOffset: 3,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, this.state.bpm < 110 ? 'Nhịp chậm' : 'Nhịp vui', 486, 650, {
      size: 16,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    drawWoodPanel(ctx, 910, 626, 162, 48, 16, {
      fill: POK_PALETTE.feltRose,
      shadowOffset: 3,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, 'Xoá ghim', 991, 650, { size: 16, weight: 800, font: FONT_DISPLAY, color: INK });
  }
}
