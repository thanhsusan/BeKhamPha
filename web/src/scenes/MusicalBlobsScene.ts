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
  private backdropCache = new StaticLayerCache();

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
    this.backdropCache.clear();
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
        const p = this.getBlobPos(idx);
        this.app.particles.emitNote(p.x, p.y - BLOB_SPECS[idx].radius - 10, BLOB_SPECS[idx].color, idx % 2 === 0);
      }
      if (res.woodPercussion) {
        soundEngine.playWoodClack(0.6, 1.45);
      }
    }
  }

  private getBlobPos(index: number): { x: number; y: number } {
    return {
      x: 226 + index * 138,
      y: 214 + (index % 2) * 6,
    };
  }

  onPointerDown(ev: PointerEventData): void {
    for (let i = 0; i < TIMBRES.length; i++) {
      const tx = 148 + i * 116;
      if (ev.x >= tx && ev.x <= tx + 106 && ev.y >= 68 && ev.y <= 108) {
        this.state.timbre = TIMBRES[i].id;
        soundEngine.playBlobSing(2, this.state.timbre, 0.28);
        return;
      }
    }

    for (let i = 0; i < MELODY_PRESETS.length; i++) {
      const px = 540 + i * 148;
      if (ev.x >= px && ev.x <= px + 138 && ev.y >= 68 && ev.y <= 108) {
        applyMelodyPreset(this.state, i);
        soundEngine.playBellChime(i + 1, 0.2);
        return;
      }
    }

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

    for (let i = 0; i < BLOB_SPECS.length; i++) {
      const p = this.getBlobPos(i);
      if (Math.hypot(ev.x - p.x, ev.y - p.y) <= BLOB_SPECS[i].radius + 16) {
        this.singBlob(i);
        return;
      }
    }

    const cell = this.findGridCell(ev.x, ev.y);
    if (cell) {
      const next = !this.state.grid[cell.row][cell.col];
      this.paintValue = next;
      this.lastPaintCell = `${cell.row},${cell.col}`;
      setSeqPeg(this.state, cell.row, cell.col, next);
      if (next) {
        if (cell.row < 5) this.singBlob(4 - cell.row);
        else soundEngine.playWoodClack(0.65, 1.45);
      } else {
        soundEngine.playPop(0.8);
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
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
    this.app.particles.emitNote(p.x, p.y - BLOB_SPECS[index].radius - 8, BLOB_SPECS[index].color);
  }

  private findGridCell(x: number, y: number): { row: number; col: number } | null {
    if (x < GRID_X || x >= GRID_X + CELL_W * SEQ_STEPS) return null;
    if (y < GRID_Y || y >= GRID_Y + CELL_H * SEQ_ROWS) return null;
    return {
      row: Math.floor((y - GRID_Y) / CELL_H),
      col: Math.floor((x - GRID_X) / CELL_W),
    };
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    const rowLabels = ['La', 'Sol', 'Mi', 'Rê', 'Đô', 'Gõ'];
    const stateKey = `${this.state.timbre}|${this.state.activePresetIndex}|${this.state.playing ? 1 : 0}|${this.state.bpm}`;

    this.app.drawStaticLayer(ctx, this.backdropCache, stateKey, (octx) => {
      fillLinenBackdrop(octx, b, 'morning');

      TIMBRES.forEach((t, i) => {
        const tx = 148 + i * 116;
        const active = this.state.timbre === t.id;
        drawWoodPanel(octx, tx, 68, 106, 38, 14, {
          fill: active ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
          shadowOffset: active ? 2 : 3,
          depth: active ? 2 : 4,
          borderWidth: 2.5,
        });
        drawCrispText(octx, t.label, tx + 53, 88, { size: 14, weight: 800, font: FONT_DISPLAY, color: INK });
      });

      MELODY_PRESETS.forEach((preset, i) => {
        const px = 540 + i * 148;
        const active = this.state.activePresetIndex === i;
        drawWoodPanel(octx, px, 68, 138, 38, 14, {
          fill: active ? POK_PALETTE.sage : POK_PALETTE.feltBlue,
          shadowOffset: active ? 2 : 3,
          depth: active ? 2 : 4,
          borderWidth: 2.4,
        });
        drawCrispText(octx, preset.label, px + 69, 88, {
          size: 14,
          weight: 800,
          font: FONT_DISPLAY,
          color: active ? '#FFFDF7' : INK,
        });
      });

      // Warm 2.5D wooden stage ledge under choir + note labels
      drawWoodPanel(octx, 136, 272, 1008, 36, 14, {
        fill: POK_PALETTE.woodDark,
        shadowOffset: 5,
        depth: 5,
        borderWidth: 2.8,
      });
      BLOB_SPECS.forEach((blob, i) => {
        drawCrispText(octx, blob.name, this.getBlobPos(i).x, 293, {
          size: 13,
          weight: 800,
          color: '#FFFDF7',
        });
      });

      // Sequencer wooden pegboard + felt pad + row labels + 48 empty holes
      drawWoodPanel(octx, 136, 326, 1008, 290, 22, {
        fill: POK_PALETTE.woodMid,
        shadowOffset: 6,
        depth: 6,
        borderWidth: 3.2,
        screws: true,
      });
      drawFeltPatch(octx, GRID_X - 8, GRID_Y - 6, CELL_W * SEQ_STEPS + 16, CELL_H * SEQ_ROWS + 12, 14, POK_PALETTE.paper);

      octx.fillStyle = '#D5C7B2';
      for (let r = 0; r < SEQ_ROWS; r++) {
        const cy = GRID_Y + r * CELL_H + CELL_H * 0.5;
        drawCrispText(octx, rowLabels[r], 188, cy, {
          size: 16,
          weight: 800,
          font: FONT_DISPLAY,
          color: r < 5 ? adjustHex(BLOB_SPECS[4 - r].color, 0.62) : POK_PALETTE.walnutDeep,
          outlineColor: 'rgba(255,253,247,0.75)',
          outlineWidth: 3,
        });
        for (let c = 0; c < SEQ_STEPS; c++) {
          const cx = GRID_X + c * CELL_W + CELL_W * 0.5;
          octx.beginPath();
          octx.arc(cx, cy, 7.5, 0, Math.PI * 2);
          octx.fill();
        }
      }

      // Bottom control buttons
      drawWoodPanel(octx, 240, 626, 154, 48, 16, {
        fill: this.state.playing ? POK_PALETTE.sage : POK_PALETTE.ochre,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.6,
      });
      drawCrispText(octx, this.state.playing ? 'Tạm dừng' : 'Phát nhạc', 317, 650, {
        size: 17,
        weight: 800,
        font: FONT_DISPLAY,
        color: this.state.playing ? '#FFFDF7' : INK,
      });

      drawWoodPanel(octx, 412, 626, 148, 48, 16, {
        fill: POK_PALETTE.feltCream,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.6,
      });
      drawCrispText(octx, this.state.bpm < 110 ? 'Nhịp chậm' : 'Nhịp vui', 486, 650, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      drawWoodPanel(octx, 910, 626, 162, 48, 16, {
        fill: POK_PALETTE.feltRose,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.6,
      });
      drawCrispText(octx, 'Xoá ghim', 991, 650, { size: 16, weight: 800, font: FONT_DISPLAY, color: INK });
    });

    // Clay-shaded 3D squishy Musical Blobs with little feet & expressive faces!
    BLOB_SPECS.forEach((blob, i) => {
      const p = this.getBlobPos(i);
      const jump = Math.sin(this.state.blobJump[i] * Math.PI) * 28;
      const squish = 1 + Math.sin(this.state.blobPulse[i] * Math.PI) * 0.16;
      const breathe = Math.sin(time * 2.1 + i * 0.8) * 2.2;
      const mouth = this.state.blobMouth[i];

      drawContactShadow(ctx, p.x, 274, blob.radius * (0.85 - jump * 0.008), 8, 0.22);

      ctx.save();
      ctx.translate(p.x, p.y - jump + breathe);
      ctx.scale(squish, 1 / Math.sqrt(squish));

      // Tiny wooden feet
      ctx.fillStyle = adjustHex(blob.color, 0.72);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, -blob.radius * 0.42, blob.radius * 0.74, blob.radius * 0.34, 14, 7);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, blob.radius * 0.08, blob.radius * 0.74, blob.radius * 0.34, 14, 7);
      ctx.fill();
      ctx.stroke();

      // Soft clay radial-gradient body
      const cg = ctx.createRadialGradient(
        -blob.radius * 0.32,
        -blob.radius * 0.36,
        blob.radius * 0.1,
        0,
        0,
        blob.radius * 1.18
      );
      cg.addColorStop(0, adjustHex(blob.color, 1.24));
      cg.addColorStop(0.6, blob.color);
      cg.addColorStop(1, adjustHex(blob.color, 0.74));
      ctx.fillStyle = cg;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, blob.radius, blob.radius * 1.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clay curved top highlight sheen
      ctx.fillStyle = 'rgba(255,253,247,0.34)';
      ctx.beginPath();
      ctx.ellipse(-blob.radius * 0.3, -blob.radius * 0.44, blob.radius * 0.28, blob.radius * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Pointer-tracking eyes
      const dx = this.app.pointerX - p.x;
      const dy = this.app.pointerY - p.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ex = (dx / dist) * 3.5;
      const ey = (dy / dist) * 2.5;
      for (const ox of [-11, 11]) {
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(ox, -9, 7.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ox + ex, -9 + ey, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Rosy cheeks
      ctx.fillStyle = 'rgba(255,220,210,0.45)';
      ctx.beginPath();
      ctx.ellipse(-18, 4, 6.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(18, 4, 6.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();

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
    });

    if (this.state.playing) {
      ctx.save();
      ctx.fillStyle = 'rgba(242, 193, 78, 0.28)';
      roundRectPath(ctx, GRID_X + this.state.currentStep * CELL_W + 4, GRID_Y - 2, CELL_W - 8, CELL_H * SEQ_ROWS + 4, 12);
      ctx.fill();
      ctx.restore();
    }

    // Active lit pegs only (blitted from sprite cache!)
    for (let r = 0; r < SEQ_ROWS; r++) {
      const cy = GRID_Y + r * CELL_H + CELL_H * 0.5;
      for (let c = 0; c < SEQ_STEPS; c++) {
        if (!this.state.grid[r][c]) continue;
        const cx = GRID_X + c * CELL_W + CELL_W * 0.5;
        const col = r < 5 ? BLOB_SPECS[4 - r].color : POK_PALETTE.walnut;
        drawGlossySphere(
          ctx,
          cx,
          cy,
          c === this.state.currentStep && this.state.playing ? 17 : 14.5,
          col,
          'wood'
        );
      }
    }
  }
}
