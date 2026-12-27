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
  SEQ_MELODY_ROWS,
  SEQ_ROW_DRUM,
  SEQ_ROW_LABELS,
  SEQ_ROW_SHAKER,
  SEQ_ROWS,
  SEQ_STEPS,
  applyMelodyPreset,
  clearSeqGrid,
  createMusicalBlobsState,
  cycleTempo,
  randomizeMusicalGrid,
  releaseBlobStretch,
  rowToBlobIndex,
  setBlobStretch,
  setSeqPeg,
  stepMusicalBlobs,
  triggerBlob,
} from '../toys/musicalBlobsLogic';

const GRID_X = 232;
const GRID_Y = 322;
const CELL_W = 112;
const CELL_H = 35;

const TIMBRES: Array<{ id: BlobTimbre; label: string }> = [
  { id: 'vocal', label: 'Đồng ca' },
  { id: 'marimba', label: 'Đàn gỗ' },
  { id: 'kalimba', label: 'Kalimba' },
  { id: 'bell', label: 'Chuông' },
];

export class MusicalBlobsScene implements Scene {
  id: SceneId = 'blobs';
  title = 'Nhạc Sĩ Đốm Mềm';

  private app!: GameApp;
  private state: MusicalBlobsState = createMusicalBlobsState();
  private paintValue: boolean | null = null;
  private lastBlobHit = -1;
  private lastPaintCell = '';
  private draggingBlob = -1;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastStretchTier = 0;
  private backdropCache = new StaticLayerCache();

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('family', 1);
    if (!app.hasSeenScene('blobs')) {
      app.markSceneSeen('blobs');
      narration.speak(
        'Dàn nhạc đốm mềm! Con kéo giãn các bạn đốm hoặc cắm ghim gỗ sáng tác nhạc vui nha!',
        { clipId: 'pok_toy_blobs', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.paintValue = null;
    this.lastBlobHit = -1;
    this.draggingBlob = -1;
    this.backdropCache.clear();
  }

  getRepeatInstruction(): string {
    return 'Dàn nhạc đốm mềm! Con kéo giãn các bạn đốm hoặc cắm ghim gỗ sáng tác nhạc vui nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_blobs';
  }

  update(dt: number): void {
    const res = stepMusicalBlobs(this.state, dt);
    if (res.stepped) {
      for (const idx of res.triggeredBlobs) {
        soundEngine.playBlobSing(BLOB_SPECS[idx].noteIndex, this.state.timbre, 0.3, 1);
        const p = this.getBlobPos(idx);
        this.app.particles.emitNote(
          p.x,
          p.y - BLOB_SPECS[idx].radius - 18,
          BLOB_SPECS[idx].color,
          idx % 2 === 0
        );
      }
      for (const hIdx of res.harmonyBlobs) {
        soundEngine.playBlobSing(BLOB_SPECS[hIdx].noteIndex, 'bell', 0.24, 1);
        const p = this.getBlobPos(hIdx);
        this.app.particles.emitNote(p.x, p.y - BLOB_SPECS[hIdx].radius - 18, BLOB_SPECS[hIdx].color, true);
      }
      if (res.drumHit) {
        soundEngine.playHandDrum(res.drumAccent);
      }
      if (res.shakerHit) {
        soundEngine.playShaker(res.shakerAccent);
      }
    }
  }

  private getBlobPos(index: number): { x: number; y: number } {
    return {
      x: 194 + index * 127,
      y: 212 + (index % 2) * 5,
    };
  }

  private tempoLabel(): string {
    if (this.state.bpm < 100) return 'Nhịp chậm';
    if (this.state.bpm > 122) return 'Nhịp nhanh';
    return 'Nhịp vừa';
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. 4 Timbre buttons (x = 116..514, y = 58..94)
    for (let i = 0; i < TIMBRES.length; i++) {
      const tx = 116 + i * 102;
      if (ev.x >= tx && ev.x <= tx + 94 && ev.y >= 58 && ev.y <= 94) {
        this.state.timbre = TIMBRES[i].id;
        soundEngine.playBlobSing(2, this.state.timbre, 0.3, 1);
        return;
      }
    }

    // 2. 5 Preset buttons (x = 538..1120, y = 58..94)
    for (let i = 0; i < MELODY_PRESETS.length; i++) {
      const px = 538 + i * 118;
      if (ev.x >= px && ev.x <= px + 110 && ev.y >= 58 && ev.y <= 94) {
        applyMelodyPreset(this.state, i);
        soundEngine.playBellChime(i + 1, 0.2);
        return;
      }
    }

    // 3. Bottom controls (y = 626..672)
    if (ev.x >= 140 && ev.x <= 298 && ev.y >= 626 && ev.y <= 672) {
      this.state.playing = !this.state.playing;
      soundEngine.playToggleClick(this.state.playing);
      return;
    }
    if (ev.x >= 314 && ev.x <= 476 && ev.y >= 626 && ev.y <= 672) {
      const bpm = cycleTempo(this.state);
      soundEngine.playPop(bpm > 122 ? 1.28 : bpm < 100 ? 0.86 : 1.05);
      return;
    }
    if (ev.x >= 492 && ev.x <= 674 && ev.y >= 626 && ev.y <= 672) {
      this.state.harmonyEnabled = !this.state.harmonyEnabled;
      soundEngine.playToggleClick(this.state.harmonyEnabled);
      if (this.state.harmonyEnabled) {
        triggerBlob(this.state, 6, false);
        triggerBlob(this.state, 7, false);
        soundEngine.playBellChime(6, 0.18);
      }
      return;
    }
    if (ev.x >= 690 && ev.x <= 894 && ev.y >= 626 && ev.y <= 672) {
      randomizeMusicalGrid(this.state);
      soundEngine.playBellChime(4, 0.22);
      this.app.particles.burstStars(792, 626, 10);
      return;
    }
    if (ev.x >= 910 && ev.x <= 1068 && ev.y >= 626 && ev.y <= 672) {
      clearSeqGrid(this.state);
      soundEngine.playWoodClack(0.55, 0.85);
      return;
    }

    // 4. Direct choir blob interaction (supports vertical stretch pitch bend!)
    for (let i = 0; i < BLOB_SPECS.length; i++) {
      const p = this.getBlobPos(i);
      if (Math.hypot(ev.x - p.x, ev.y - p.y) <= BLOB_SPECS[i].radius + 16) {
        this.draggingBlob = i;
        this.dragStartX = ev.x;
        this.dragStartY = ev.y;
        this.lastStretchTier = 0;
        this.lastBlobHit = i;
        this.singBlob(i, 1);
        return;
      }
    }

    // 5. Left row label tap-to-audition pills
    if (ev.x >= 134 && ev.x <= 222 && ev.y >= GRID_Y && ev.y < GRID_Y + CELL_H * SEQ_ROWS) {
      const row = Math.floor((ev.y - GRID_Y) / CELL_H);
      this.auditionRow(row);
      return;
    }

    // 6. Sequencer pegboard cells
    const cell = this.findGridCell(ev.x, ev.y);
    if (cell) {
      const next = !this.state.grid[cell.row][cell.col];
      this.paintValue = next;
      this.lastPaintCell = `${cell.row},${cell.col}`;
      setSeqPeg(this.state, cell.row, cell.col, next);
      if (next) {
        this.auditionRow(cell.row);
      } else {
        soundEngine.playPop(0.8);
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    // Active blob drag: vertical pitch-bending stretch OR horizontal glissando sweep
    if (this.draggingBlob >= 0) {
      const dy = this.dragStartY - ev.y;
      const dx = ev.x - this.dragStartX;

      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        // Horizontal sweep glissando to neighbor blob
        let hitBlob = -1;
        for (let i = 0; i < BLOB_SPECS.length; i++) {
          const p = this.getBlobPos(i);
          if (Math.hypot(ev.x - p.x, ev.y - p.y) <= BLOB_SPECS[i].radius + 22) {
            hitBlob = i;
            break;
          }
        }
        if (hitBlob !== -1 && hitBlob !== this.draggingBlob) {
          releaseBlobStretch(this.state, this.draggingBlob);
          this.draggingBlob = hitBlob;
          this.dragStartX = ev.x;
          this.dragStartY = ev.y;
          this.lastStretchTier = 0;
          this.lastBlobHit = hitBlob;
          this.singBlob(hitBlob, 1);
          return;
        }
      }

      if (Math.abs(dy) > 12) {
        const stretch = Math.max(-0.85, Math.min(1.0, dy / 68));
        setBlobStretch(this.state, this.draggingBlob, stretch);
        const tier = Math.round(stretch * 4);
        if (tier !== this.lastStretchTier) {
          this.lastStretchTier = tier;
          const pitchScale = 1 + stretch * 0.28;
          this.singBlob(this.draggingBlob, pitchScale, false);
        }
      }
      return;
    }

    // Hover/drag glissando when not dragging a peg
    if (this.paintValue === null) {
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
        this.singBlob(hitBlob, 1);
      } else if (hitBlob === -1) {
        this.lastBlobHit = -1;
      }
    }

    // Drag-paint sequencer pegs
    if (this.paintValue !== null) {
      const cell = this.findGridCell(ev.x, ev.y);
      if (cell) {
        const key = `${cell.row},${cell.col}`;
        if (key !== this.lastPaintCell) {
          this.lastPaintCell = key;
          setSeqPeg(this.state, cell.row, cell.col, this.paintValue);
          if (this.paintValue) {
            this.auditionRow(cell.row);
          }
        }
      }
    }
  }

  onPointerUp(): void {
    if (this.draggingBlob >= 0) {
      const prevMag = releaseBlobStretch(this.state, this.draggingBlob);
      if (prevMag > 0.45) {
        soundEngine.playBellChime(BLOB_SPECS[this.draggingBlob].noteIndex, 0.16);
      }
      this.draggingBlob = -1;
    }
    this.paintValue = null;
    this.lastBlobHit = -1;
    this.lastPaintCell = '';
  }

  private auditionRow(row: number): void {
    if (row < SEQ_MELODY_ROWS) {
      this.singBlob(rowToBlobIndex(row), 1);
    } else if (row === SEQ_ROW_DRUM) {
      soundEngine.playHandDrum(true);
      this.app.particles.emitChimeRing(178, GRID_Y + row * CELL_H + CELL_H * 0.5, POK_PALETTE.terracotta);
    } else {
      soundEngine.playShaker(true);
      this.app.particles.emitChimeRing(178, GRID_Y + row * CELL_H + CELL_H * 0.5, POK_PALETTE.ochreDark);
    }
  }

  private singBlob(index: number, pitchScale = 1, sympathetic = true): void {
    triggerBlob(this.state, index, sympathetic);
    soundEngine.playBlobSing(BLOB_SPECS[index].noteIndex, this.state.timbre, 0.34, pitchScale);
    const p = this.getBlobPos(index);
    this.app.particles.emitNote(
      p.x,
      p.y - BLOB_SPECS[index].radius - 16,
      BLOB_SPECS[index].color,
      Math.abs(pitchScale - 1) > 0.1
    );
  }

  private findGridCell(x: number, y: number): { row: number; col: number } | null {
    if (x < GRID_X || x >= GRID_X + CELL_W * SEQ_STEPS) return null;
    if (y < GRID_Y || y >= GRID_Y + CELL_H * SEQ_ROWS) return null;
    return {
      row: Math.floor((y - GRID_Y) / CELL_H),
      col: Math.floor((x - GRID_X) / CELL_W),
    };
  }

  private drawTimbreHat(ctx: CanvasRenderingContext2D, r: number, color: string, blobIdx: number): void {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (this.state.timbre) {
      case 'vocal': {
        // Tilted cozy felt beret
        ctx.translate(-3, -r * 0.94);
        ctx.rotate(-0.18);
        ctx.fillStyle = adjustHex(color, 0.8);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.62, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = POK_PALETTE.cream;
        ctx.beginPath();
        ctx.arc(-2, -9, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'marimba': {
        // Playful wooden mallet cap / crown
        ctx.translate(0, -r * 0.94);
        ctx.fillStyle = POK_PALETTE.woodLight;
        roundRectPath(ctx, -r * 0.48, -10, r * 0.96, 13, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = POK_PALETTE.terracotta;
        ctx.beginPath();
        ctx.arc(0, -13, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'kalimba': {
        // Brass leaf halo antenna
        ctx.translate(0, -r * 0.94);
        ctx.strokeStyle = POK_PALETTE.brassDark;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.quadraticCurveTo(blobIdx % 2 === 0 ? -5 : 5, -10, 0, -17);
        ctx.stroke();
        ctx.fillStyle = POK_PALETTE.sage;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(6, -15, 8, 4.5, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-6, -15, 8, 4.5, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'bell': {
        // Golden brass bell cap with top ring loop
        ctx.translate(0, -r * 0.92);
        ctx.fillStyle = POK_PALETTE.brass;
        ctx.beginPath();
        ctx.arc(0, 2, r * 0.42, Math.PI, 0);
        ctx.lineTo(r * 0.56, 7);
        ctx.lineTo(-r * 0.56, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,253,245,0.6)';
        ctx.beginPath();
        ctx.arc(-5, -3, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = POK_PALETTE.brassDark;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -r * 0.44 - 1, 4.2, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
    }

    ctx.restore();

    // Extra harmony star/flower pin on upper choir members 6 & 7 when harmony is active
    if (this.state.harmonyEnabled && (blobIdx === 6 || blobIdx === 7)) {
      ctx.save();
      ctx.translate(r * 0.58, -r * 0.6);
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rad = k % 2 === 0 ? 7.5 : 3.4;
        const a = (Math.PI * k) / 5 - Math.PI / 2;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    const stateKey = `${this.state.timbre}|${this.state.activePresetIndex}|${this.state.playing ? 1 : 0}|${this.state.bpm}|${this.state.harmonyEnabled ? 1 : 0}`;

    this.app.drawStaticLayer(ctx, this.backdropCache, stateKey, (octx) => {
      fillLinenBackdrop(octx, b, 'morning');

      // 4 Timbre buttons
      TIMBRES.forEach((t, i) => {
        const tx = 116 + i * 102;
        const active = this.state.timbre === t.id;
        drawWoodPanel(octx, tx, 58, 94, 36, 13, {
          fill: active ? POK_PALETTE.ochre : POK_PALETTE.feltCream,
          shadowOffset: active ? 1 : 3,
          depth: active ? 2 : 3,
          borderWidth: 2.3,
        });
        drawCrispText(octx, t.label, tx + 47, 77, {
          size: 13.5,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      });

      // 5 Curated Melody Preset buttons
      MELODY_PRESETS.forEach((preset, i) => {
        const px = 538 + i * 118;
        const active = this.state.activePresetIndex === i;
        drawWoodPanel(octx, px, 58, 110, 36, 13, {
          fill: active ? POK_PALETTE.sage : POK_PALETTE.feltBlue,
          shadowOffset: active ? 1 : 3,
          depth: active ? 2 : 3,
          borderWidth: 2.3,
        });
        drawCrispText(octx, preset.label, px + 55, 77, {
          size: 12.5,
          weight: 800,
          font: FONT_DISPLAY,
          color: active ? '#FFFDF7' : INK,
        });
      });

      // Warm 2.5D wooden choir stage ledge under 8 blobs
      drawWoodPanel(octx, 120, 262, 1040, 32, 12, {
        fill: POK_PALETTE.woodDark,
        shadowOffset: 4,
        depth: 5,
        borderWidth: 2.6,
      });
      BLOB_SPECS.forEach((blob, i) => {
        drawCrispText(octx, blob.name, this.getBlobPos(i).x, 279, {
          size: 12.5,
          weight: 800,
          color: '#FFFDF7',
        });
      });

      // 8×8 Sequencer wooden pegboard
      drawWoodPanel(octx, 120, 304, 1040, 312, 20, {
        fill: POK_PALETTE.woodMid,
        shadowOffset: 5,
        depth: 6,
        borderWidth: 3.0,
        screws: true,
      });
      drawFeltPatch(
        octx,
        GRID_X - 8,
        GRID_Y - 4,
        CELL_W * SEQ_STEPS + 16,
        CELL_H * SEQ_ROWS + 8,
        12,
        POK_PALETTE.paper
      );

      // Beat numbers 1..8 above grid + 4+4 bar divider
      for (let c = 0; c < SEQ_STEPS; c++) {
        const cx = GRID_X + c * CELL_W + CELL_W * 0.5;
        drawCrispText(octx, `${c + 1}`, cx, 313, {
          size: 11,
          weight: 800,
          font: FONT_DISPLAY,
          color: c === 0 || c === 4 ? POK_PALETTE.walnutDeep : POK_PALETTE.inkSoft,
        });
      }
      octx.strokeStyle = 'rgba(130, 92, 54, 0.35)';
      octx.lineWidth = 2.5;
      octx.setLineDash([4, 4]);
      octx.beginPath();
      octx.moveTo(GRID_X + 4 * CELL_W, GRID_Y + 2);
      octx.lineTo(GRID_X + 4 * CELL_W, GRID_Y + CELL_H * SEQ_ROWS - 2);
      octx.stroke();
      octx.setLineDash([]);

      // Subtle horizontal separator between melody rows and percussion rows
      octx.strokeStyle = 'rgba(130, 92, 54, 0.32)';
      octx.lineWidth = 2;
      octx.beginPath();
      octx.moveTo(GRID_X + 4, GRID_Y + SEQ_MELODY_ROWS * CELL_H);
      octx.lineTo(GRID_X + CELL_W * SEQ_STEPS - 4, GRID_Y + SEQ_MELODY_ROWS * CELL_H);
      octx.stroke();

      // Left clickable audition pills + 64 peg holes
      for (let r = 0; r < SEQ_ROWS; r++) {
        const cy = GRID_Y + r * CELL_H + CELL_H * 0.5;
        const pillFill =
          r < SEQ_MELODY_ROWS
            ? POK_PALETTE.feltCream
            : r === SEQ_ROW_DRUM
              ? POK_PALETTE.feltRose
              : POK_PALETTE.feltYellow;
        drawWoodPanel(octx, 134, GRID_Y + r * CELL_H + 3, 82, CELL_H - 6, 9, {
          fill: pillFill,
          shadowOffset: 0,
          depth: 2,
          borderWidth: 1.9,
        });
        const txtColor =
          r < SEQ_MELODY_ROWS
            ? adjustHex(BLOB_SPECS[rowToBlobIndex(r)].color, 0.62)
            : r === SEQ_ROW_DRUM
              ? POK_PALETTE.terracottaDark
              : POK_PALETTE.walnutDeep;
        drawCrispText(octx, SEQ_ROW_LABELS[r], 175, cy + 1, {
          size: 13.5,
          weight: 800,
          font: FONT_DISPLAY,
          color: txtColor,
        });

        octx.fillStyle = '#D5C7B2';
        for (let c = 0; c < SEQ_STEPS; c++) {
          const cx = GRID_X + c * CELL_W + CELL_W * 0.5;
          octx.beginPath();
          octx.arc(cx, cy, 6.2, 0, Math.PI * 2);
          octx.fill();
        }
      }

      // 5 Bottom control buttons (y = 626..672)
      drawWoodPanel(octx, 140, 626, 158, 46, 15, {
        fill: this.state.playing ? POK_PALETTE.sage : POK_PALETTE.ochre,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.5,
      });
      drawCrispText(octx, this.state.playing ? 'Tạm dừng' : 'Phát nhạc', 219, 650, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: this.state.playing ? '#FFFDF7' : INK,
      });

      drawWoodPanel(octx, 314, 626, 162, 46, 15, {
        fill: POK_PALETTE.feltCream,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.5,
      });
      drawCrispText(octx, this.tempoLabel(), 395, 650, {
        size: 15.5,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      drawWoodPanel(octx, 492, 626, 182, 46, 15, {
        fill: this.state.harmonyEnabled ? POK_PALETTE.lavender : POK_PALETTE.feltCream,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.5,
      });
      drawCrispText(
        octx,
        this.state.harmonyEnabled ? 'Hòa âm: BẬT' : 'Hòa âm: TẮT',
        583,
        650,
        {
          size: 15,
          weight: 800,
          font: FONT_DISPLAY,
          color: this.state.harmonyEnabled ? '#FFFDF7' : INK,
        }
      );

      drawWoodPanel(octx, 690, 626, 204, 46, 15, {
        fill: POK_PALETTE.ochre,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.5,
      });
      drawCrispText(octx, 'Sáng tác vui', 792, 650, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      drawWoodPanel(octx, 910, 626, 158, 46, 15, {
        fill: POK_PALETTE.feltRose,
        shadowOffset: 3,
        depth: 4,
        borderWidth: 2.5,
      });
      drawCrispText(octx, 'Xoá ghim', 989, 650, {
        size: 15.5,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Subtle drag-stretch hint text between top bar and stage
    if (this.draggingBlob >= 0) {
      drawCrispText(ctx, 'Kéo lên hát cao • Kéo xuống hát trầm', 640, 118, {
        size: 14,
        weight: 800,
        font: FONT_DISPLAY,
        color: POK_PALETTE.walnutDeep,
      });
    }

    // 8 Clay-shaded squishy Musical Blobs with feet, timbre hats & vertical stretch physics
    const beatSwayFreq = (this.state.bpm / 60) * Math.PI;
    BLOB_SPECS.forEach((blob, i) => {
      const p = this.getBlobPos(i);
      const jump = Math.sin(this.state.blobJump[i] * Math.PI) * 24;
      const stretch = this.state.blobStretch[i];
      const pulse = Math.sin(this.state.blobPulse[i] * Math.PI) * 0.14;
      const scaleY = Math.max(0.65, 1 + stretch * 0.34 + pulse);
      const scaleX = 1 / Math.sqrt(scaleY);
      const breathe = Math.sin(time * 2.1 + i * 0.8) * 2.0;
      const sway = this.state.playing ? Math.sin(time * beatSwayFreq + i * 0.65) * 0.045 : 0;
      const mouth = this.state.blobMouth[i];
      const footLift = this.state.playing && Math.sin(time * beatSwayFreq * 2 + i) > 0.6 ? 2.5 : 0;

      drawContactShadow(ctx, p.x, 264, blob.radius * (0.86 - jump * 0.008), 7, 0.22);

      ctx.save();
      ctx.translate(p.x, p.y - jump + breathe - stretch * 14);
      ctx.rotate(sway);
      ctx.scale(scaleX, scaleY);

      // Tiny wooden feet
      ctx.fillStyle = adjustHex(blob.color, 0.72);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, -blob.radius * 0.42, blob.radius * 0.74 - footLift, blob.radius * 0.34, 12, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, blob.radius * 0.08, blob.radius * 0.74, blob.radius * 0.34, 12, 6);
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
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, blob.radius, blob.radius * 1.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clay curved top highlight sheen
      ctx.fillStyle = 'rgba(255,253,247,0.34)';
      ctx.beginPath();
      ctx.ellipse(
        -blob.radius * 0.3,
        -blob.radius * 0.44,
        blob.radius * 0.28,
        blob.radius * 0.15,
        -0.5,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Pointer-tracking eyes
      const dx = this.app.pointerX - p.x;
      const dy = this.app.pointerY - p.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ex = (dx / dist) * 3.2;
      const ey = (dy / dist) * 2.3;
      const eyeOffset = blob.radius * 0.27;
      for (const ox of [-eyeOffset, eyeOffset]) {
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(ox, -8, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ox + ex, -8 + ey, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rosy cheeks
      ctx.fillStyle = 'rgba(255,220,210,0.45)';
      ctx.beginPath();
      ctx.ellipse(-blob.radius * 0.44, 4, 5.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(blob.radius * 0.44, 4, 5.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive mouth (opens taller when stretched or singing!)
      if (mouth > 0.12 || Math.abs(stretch) > 0.2) {
        const openAmt = Math.max(mouth, Math.abs(stretch));
        ctx.fillStyle = '#6E3335';
        ctx.beginPath();
        ctx.ellipse(0, 9, 7.5 + openAmt * 5, 4.5 + openAmt * 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 7, 7, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }

      // Timbre instrument accessory hat
      this.drawTimbreHat(ctx, blob.radius, blob.color, i);
      ctx.restore();
    });

    // Live playhead highlight column + glowing wooden LED dot at top of column
    if (this.state.playing) {
      const colX = GRID_X + this.state.currentStep * CELL_W;
      ctx.save();
      ctx.fillStyle = 'rgba(242, 193, 78, 0.28)';
      roundRectPath(ctx, colX + 4, GRID_Y - 1, CELL_W - 8, CELL_H * SEQ_ROWS + 2, 10);
      ctx.fill();
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(colX + CELL_W * 0.5, 313, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, `${this.state.currentStep + 1}`, colX + CELL_W * 0.5, 313.5, {
        size: 10.5,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
      });
      ctx.restore();
    }

    // Active lit pegs only (cached glossy spheres!)
    for (let r = 0; r < SEQ_ROWS; r++) {
      const cy = GRID_Y + r * CELL_H + CELL_H * 0.5;
      for (let c = 0; c < SEQ_STEPS; c++) {
        if (!this.state.grid[r][c]) continue;
        const cx = GRID_X + c * CELL_W + CELL_W * 0.5;
        const isNow = c === this.state.currentStep && this.state.playing;
        const rad = isNow ? 14.5 : 12.2;
        if (r < SEQ_MELODY_ROWS) {
          drawGlossySphere(ctx, cx, cy, rad, BLOB_SPECS[rowToBlobIndex(r)].color, 'wood');
        } else if (r === SEQ_ROW_DRUM) {
          drawGlossySphere(ctx, cx, cy, rad, POK_PALETTE.terracottaDark, 'rubber');
        } else {
          drawGlossySphere(ctx, cx, cy, rad, POK_PALETTE.ochre, 'glass');
        }
      }
    }
  }
}
