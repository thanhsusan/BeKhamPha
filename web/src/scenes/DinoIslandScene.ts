import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText } from '../graphics/uiKit';
import { POK_PALETTE, RoomMood, drawWoodPanel } from '../graphics/pokArt';
import {
  bakeIslandTerrainCanvas,
  drawBoulder,
  drawCaveMouth,
  drawCloudWithRain,
  drawDinoCreature,
  drawDottedTracePath,
  drawEggNest,
  drawFishCritter,
  drawFossilRock,
  drawMushroom,
  drawSeaCreature,
  drawTarPitOverlay,
  drawToadAndCentipede,
  drawTreeOrBush,
  drawVolcanoOverlay,
  drawWaterfallAndSwampWaves,
} from '../graphics/dinoArt';
import {
  CAVE_PAIR,
  DinoIslandState,
  MAX_ZOOM,
  MIN_ZOOM,
  SEA_BAY_CENTER,
  WORLD_H,
  WORLD_W,
  activateCloudRain,
  appendTracePoint,
  clampCamera,
  createDinoIslandState,
  cycleIslandTimeOfDay,
  finishTracePath,
  hitTestDino,
  moveCloud,
  panCamera,
  pushBoulder,
  shakeTree,
  startTracePath,
  stepDinoIsland,
  tapCentipede,
  tapDino,
  tapEggNest,
  tapFossilRock,
  tapMushroom,
  tapTarBone,
  tapToad,
  triggerSeaCreature,
  triggerVolcanoEruption,
  zoomCamera,
} from '../toys/dinoIslandLogic';

type ActivePointerMode =
  | { kind: 'pan'; lastX: number; lastY: number; lastTime: number; vx: number; vy: number }
  | { kind: 'trace'; dinoId: number; startX: number; startY: number; moved: boolean }
  | { kind: 'boulder'; boulderId: number; lastX: number; lastY: number; vx: number; vy: number }
  | { kind: 'cloud'; cloudId: number; offsetX: number; offsetY: number };

const HUD_BTNS: Array<{ id: 'mood' | 'zoomOut' | 'zoomIn' | 'center'; x: number; y: number; r: number }> = [
  { id: 'mood', x: 1068, y: 672, r: 22 },
  { id: 'zoomOut', x: 1122, y: 672, r: 22 },
  { id: 'zoomIn', x: 1176, y: 672, r: 22 },
  { id: 'center', x: 1230, y: 672, r: 22 },
];

export class DinoIslandScene implements Scene {
  id: SceneId = 'dinoisland';
  title = 'Đảo Khủng Long';

  private app!: GameApp;
  private state: DinoIslandState = createDinoIslandState();
  private terrainCanvas: HTMLCanvasElement | null = null;
  private terrainMood: RoomMood | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private primaryMode: { pointerId: number; mode: ActivePointerMode } | null = null;
  private pinchPrevDist: number | null = null;
  private pinchPrevMid: { x: number; y: number } | null = null;
  private lastNarrationMs = 0;

  // Fireflies ambient positions for night mood
  private fireflies = Array.from({ length: 24 }, (_, i) => ({
    x: 420 + ((i * 197) % 2100),
    y: 440 + ((i * 131) % 1050),
    phase: i * 1.13,
  }));

  enter(app: GameApp): void {
    this.app = app;
    this.pointers.clear();
    this.primaryMode = null;
    this.pinchPrevDist = null;
    this.pinchPrevMid = null;
    this.ensureTerrainCanvas();
    store.recordDiscovery('island', 1);
    if (!app.hasSeenScene('dinoisland')) {
      app.markSceneSeen('dinoisland');
      narration.speak(
        'Đảo Khủng Long kỳ thú! Con vẽ đường dẫn các bạn khủng long đi chơi, ấp trứng và khám phá núi lửa nha!',
        { clipId: 'pok_toy_dino_island', priority: 'intro' }
      );
      this.lastNarrationMs = this.nowMs();
    }
  }

  exit(): void {
    this.pointers.clear();
    this.primaryMode = null;
    if (this.terrainCanvas) {
      this.terrainCanvas.width = 0;
      this.terrainCanvas.height = 0;
      this.terrainCanvas = null;
    }
    this.terrainMood = null;
  }

  getRepeatInstruction(): string {
    return 'Đảo Khủng Long kỳ thú! Con vẽ đường dẫn các bạn khủng long đi chơi, ấp trứng và khám phá núi lửa nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_dino_island';
  }

  private nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  private speakDiscovery(clipId: string, text: string, priority: 'essential' | 'chatter' = 'chatter'): void {
    const now = this.nowMs();
    if (now - this.lastNarrationMs < 8200) return;
    this.lastNarrationMs = now;
    narration.speak(text, { clipId, priority, interrupt: true });
  }

  private screenToIslandWorld(sx: number, sy: number): { x: number; y: number } {
    const cam = this.state.camera;
    return {
      x: (sx - LOGICAL_W * 0.5) / cam.zoom + cam.x,
      y: (sy - LOGICAL_H * 0.5) / cam.zoom + cam.y,
    };
  }

  private ensureTerrainCanvas(): void {
    if (this.terrainCanvas && this.terrainMood === this.state.timeOfDay) return;
    if (this.terrainCanvas) {
      this.terrainCanvas.width = 0;
      this.terrainCanvas.height = 0;
    }
    this.terrainCanvas = bakeIslandTerrainCanvas(this.state.timeOfDay);
    this.terrainMood = this.state.timeOfDay;
  }

  onWheel(deltaY: number, sx: number, sy: number): void {
    const before = this.screenToIslandWorld(sx, sy);
    const factor = deltaY > 0 ? 0.9 : 1.11;
    zoomCamera(this.state, this.state.camera.zoom * factor, before.x, before.y);
  }

  update(dt: number): void {
    this.ensureTerrainCanvas();

    // Auto edge-pan when tracing a dinosaur near the viewport edge
    if (this.primaryMode?.mode.kind === 'trace') {
      const p = this.pointers.get(this.primaryMode.pointerId);
      if (p) {
        const edge = 95;
        let px = 0;
        let py = 0;
        if (p.x < edge) px = -(1 - p.x / edge);
        else if (p.x > LOGICAL_W - edge) px = (p.x - (LOGICAL_W - edge)) / edge;
        if (p.y < edge) py = -(1 - p.y / edge);
        else if (p.y > LOGICAL_H - edge) py = (p.y - (LOGICAL_H - edge)) / edge;
        if (px !== 0 || py !== 0) {
          const panSpd = 380 / this.state.camera.zoom;
          panCamera(this.state, px * panSpd * dt, py * panSpd * dt);
          const worldPt = this.screenToIslandWorld(p.x, p.y);
          appendTracePoint(this.state, this.primaryMode.mode.dinoId, worldPt);
        }
      }
    }

    const ev = stepDinoIsland(this.state, dt);

    // Subtle real foley audio mapped directly to simulation events
    for (const s of ev.steps) {
      const w = s.isBaby ? 'light' : s.species === 'brachio' || s.species === 'trex' ? 'heavy' : 'medium';
      soundEngine.playDinoStep(w, s.surface);
    }
    for (const e of ev.eaten) {
      soundEngine.playChomp();
      this.app.particles.emitJuice(
        this.toScreenX(e.x),
        this.toScreenY(e.y),
        '#DC7558',
        5
      );
    }
    for (const _b of ev.tarBubbles) {
      // Soft ambient tar plop occasionally when tar pit is visible on screen
      if (this.isWorldVisible(_b.x, _b.y) && Math.random() < 0.35) {
        soundEngine.playTarBubble();
      }
    }
    for (const fj of ev.fishJumps) {
      if (this.isWorldVisible(fj.x, fj.y)) {
        soundEngine.playSplash();
      }
    }
    for (const _st of ev.steamPuffs) {
      if (this.isWorldVisible(_st.x, _st.y)) {
        soundEngine.playSizzle();
      }
    }
    if (ev.volcanoErupted) {
      soundEngine.playVolcanoRumble();
      this.speakDiscovery('dino_volcano', 'Ù ù! Núi lửa thức giấc phun dung nham rồi, các bạn khủng long né ra nha!');
    }
    for (const sp of ev.lavaSplashes) {
      if (sp.inWater && this.isWorldVisible(sp.x, sp.y)) {
        soundEngine.playSizzle();
      }
    }
    for (const _ce of ev.caveExits) {
      soundEngine.playCaveEcho();
      this.speakDiscovery('dino_cave', 'Ú òa! Bạn khủng long chui hang xuyên qua bên kia núi rồi nè!');
    }
    for (const ts of ev.tarStucks) {
      soundEngine.playDinoStep('medium', 'tar');
      if (!this.state.tarHintShownForDino.has(ts.dinoId)) {
        this.state.tarHintShownForDino.add(ts.dinoId);
        this.speakDiscovery('dino_tar', 'Ui da, hố nhựa đường dính quá! Con vẽ đường giúp bạn bước ra nha!');
      }
    }
    for (const _fr of ev.fossilRevealed) {
      soundEngine.playBellChime(4, 0.25);
      this.app.particles.burstStars(this.toScreenX(_fr.x), this.toScreenY(_fr.y), 10);
      this.speakDiscovery('dino_fossil', 'Tuyệt quá! Con tìm thấy hóa thạch cổ đại lấp lánh rồi nè!');
    }
    for (const bh of ev.boulderHits) {
      if (bh.kind === 'tree') soundEngine.playLeafRustle();
      else if (bh.kind === 'fossil') soundEngine.playFossilChime(1);
      else if (bh.kind === 'water') soundEngine.playSplash();
    }
    if (ev.seaEmerged) {
      soundEngine.playSeaCreatureCall();
      this.app.particles.burstHearts(
        this.toScreenX(SEA_BAY_CENTER.x),
        this.toScreenY(SEA_BAY_CENTER.y - 40),
        5
      );
      this.speakDiscovery('dino_sea', 'Oa! Bạn khủng long biển ngoi lên chào con kìa!');
    }
    for (const _ps of ev.poopSprouts) {
      soundEngine.playPop(1.25);
    }
  }

  private toScreenX(wx: number): number {
    return (wx - this.state.camera.x) * this.state.camera.zoom + LOGICAL_W * 0.5;
  }

  private toScreenY(wy: number): number {
    return (wy - this.state.camera.y) * this.state.camera.zoom + LOGICAL_H * 0.5;
  }

  private isWorldVisible(wx: number, wy: number): boolean {
    const sx = this.toScreenX(wx);
    const sy = this.toScreenY(wy);
    return sx >= -100 && sx <= LOGICAL_W + 100 && sy >= -100 && sy <= LOGICAL_H + 100;
  }

  onPointerDown(ev: PointerEventData): void {
    this.pointers.set(ev.id, { x: ev.x, y: ev.y });

    // 2-finger pinch zoom takeover
    if (this.pointers.size >= 2) {
      const pts = Array.from(this.pointers.values());
      this.pinchPrevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.pinchPrevMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      if (this.primaryMode?.mode.kind === 'trace') finishTracePath(this.state);
      this.primaryMode = null;
      return;
    }

    // 1. Minimal bottom-right wooden control dock
    for (const btn of HUD_BTNS) {
      if (Math.hypot(ev.x - btn.x, ev.y - btn.y) <= btn.r + 4) {
        soundEngine.playWoodClack(0.65, 1.15);
        narration.triggerHaptic(8);
        if (btn.id === 'mood') {
          const next = cycleIslandTimeOfDay(this.state);
          this.ensureTerrainCanvas();
          soundEngine.playBellChime(next === 'morning' ? 5 : next === 'sunset' ? 2 : 0, 0.16);
          if (next === 'night') {
            this.speakDiscovery('dino_night', 'Trời tối có đom đóm rồi, các bạn khủng long cuộn tròn đi ngủ nha!');
          }
        } else if (btn.id === 'zoomOut') {
          zoomCamera(this.state, this.state.camera.zoom - 0.18);
        } else if (btn.id === 'zoomIn') {
          zoomCamera(this.state, this.state.camera.zoom + 0.18);
        } else {
          this.state.camera.x = 1080;
          this.state.camera.y = 920;
          this.state.camera.zoom = 0.9;
          clampCamera(this.state);
        }
        return;
      }
    }

    const w = this.screenToIslandWorld(ev.x, ev.y);
    this.state.camera.vx = 0;
    this.state.camera.vy = 0;

    // 2. Draggable rain clouds
    for (const c of this.state.clouds) {
      if (Math.hypot(w.x - c.x, w.y - c.y) <= 58 * c.scale) {
        c.dragging = true;
        activateCloudRain(this.state, c.id);
        soundEngine.playRainShower();
        this.speakDiscovery('dino_rain', 'Mưa rào mát quá, cỏ cây hoa lá xanh tươi nở rộ luôn nè!');
        this.primaryMode = {
          pointerId: ev.id,
          mode: { kind: 'cloud', cloudId: c.id, offsetX: c.x - w.x, offsetY: c.y - w.y },
        };
        return;
      }
    }

    // 3. Dinosaurs (trace-a-path OR tap!)
    const hitDino = hitTestDino(this.state, w.x, w.y);
    if (hitDino) {
      soundEngine.playPop(1.1);
      narration.triggerHaptic(8);
      this.primaryMode = {
        pointerId: ev.id,
        mode: { kind: 'trace', dinoId: hitDino.id, startX: ev.x, startY: ev.y, moved: false },
      };
      return;
    }

    // 4. Egg nests (tap to crack & hatch!)
    for (const nest of this.state.nests) {
      for (const idx of [0, 1] as const) {
        const egg = nest.eggs[idx];
        const ex = nest.x + egg.offsetX;
        const ey = nest.y + egg.offsetY - 8;
        if (!egg.hatched && Math.hypot(w.x - ex, w.y - ey) <= 28) {
          const res = tapEggNest(this.state, nest.id, idx);
          if (res.hatchedDino) {
            soundEngine.playEggCrack();
            soundEngine.playDinoSpeciesCall('baby');
            this.app.particles.burstStars(ev.x, ev.y, 12);
            store.recordDiscovery('island', 1);
            this.speakDiscovery('dino_hatch', 'Tách tách! Ôi, bạn khủng long con vừa nở ra dễ thương quá nè!', 'essential');
          } else if (res.cracked) {
            soundEngine.playEggCrack();
            this.app.particles.puffDust(ev.x, ev.y, 3);
          }
          return;
        }
      }
    }

    // 5. Volcano crater (tap to erupt!)
    if (Math.hypot(w.x - this.state.volcano.x, w.y - this.state.volcano.y) <= this.state.volcano.craterR + 28) {
      if (triggerVolcanoEruption(this.state)) {
        soundEngine.playVolcanoRumble();
        this.app.particles.emitChimeRing(ev.x, ev.y, '#F28E3A');
        this.speakDiscovery('dino_volcano', 'Ù ù! Núi lửa thức giấc phun dung nham rồi, các bạn khủng long né ra nha!');
      }
      return;
    }

    // 6. Rollable boulders
    for (const b of this.state.boulders) {
      if (Math.hypot(w.x - b.x, w.y - b.y) <= b.r + 16) {
        b.dragging = true;
        b.vx = 0;
        b.vy = 0;
        soundEngine.playStoneRoll();
        this.primaryMode = {
          pointerId: ev.id,
          mode: { kind: 'boulder', boulderId: b.id, lastX: w.x, lastY: w.y, vx: 0, vy: 0 },
        };
        return;
      }
    }

    // 7. Tar pit playable xylophone bones
    for (let i = 0; i < this.state.tarPit.bones.length; i++) {
      const bone = this.state.tarPit.bones[i];
      if (Math.hypot(w.x - bone.x, w.y - bone.y) <= 32) {
        const note = tapTarBone(this.state, i);
        if (note !== null) {
          soundEngine.playFossilChime(note);
          this.app.particles.emitNote(ev.x, ev.y - 12, '#F5ECD8');
        }
        return;
      }
    }

    // 8. Ancient fossil rocks
    for (const fr of this.state.fossilRocks) {
      if (Math.hypot(w.x - fr.x, w.y - fr.y) <= 38) {
        const res = tapFossilRock(this.state, fr.id);
        if (res.revealed) {
          soundEngine.playBellChime(4, 0.25);
          this.app.particles.burstStars(ev.x, ev.y, 12);
          store.recordDiscovery('island', 1);
          this.speakDiscovery('dino_fossil', 'Tuyệt quá! Con tìm thấy hóa thạch cổ đại lấp lánh rồi nè!');
        } else if (res.hit) {
          soundEngine.playFossilChime(0);
          this.app.particles.puffDust(ev.x, ev.y, 3);
        }
        return;
      }
    }

    // 9. Bouncy mushrooms
    for (const m of this.state.mushrooms) {
      if (Math.hypot(w.x - m.x, w.y - m.y) <= 32 * m.scale) {
        tapMushroom(this.state, m.id);
        soundEngine.playMushroomBoing();
        this.app.particles.emitNote(ev.x, ev.y - 10, m.color);
        return;
      }
    }

    // 10. Toads & centipedes
    for (const t of this.state.toads) {
      if (Math.hypot(w.x - t.x, w.y - t.y) <= 28) {
        tapToad(this.state, t.id);
        soundEngine.playFrogRibbit();
        return;
      }
    }
    for (const c of this.state.centipedes) {
      if (Math.hypot(w.x - c.x, w.y - c.y) <= 26) {
        tapCentipede(this.state, c.id);
        soundEngine.playPop(1.35);
        return;
      }
    }

    // 11. Trees / berry bushes shake
    for (const t of this.state.trees) {
      if (Math.hypot(w.x - t.x, w.y - t.y) <= 44 * t.scale) {
        const dropped = shakeTree(this.state, t.id);
        soundEngine.playLeafRustle();
        if (dropped) soundEngine.playPop(1.18);
        return;
      }
    }

    // 12. South bay hidden sea creature ripple
    if (Math.hypot(w.x - SEA_BAY_CENTER.x, w.y - SEA_BAY_CENTER.y) <= 130) {
      if (triggerSeaCreature(this.state)) {
        soundEngine.playSeaCreatureCall();
        this.app.particles.burstHearts(ev.x, ev.y - 24, 5);
        this.speakDiscovery('dino_sea', 'Oa! Bạn khủng long biển ngoi lên chào con kìa!');
      }
      return;
    }

    // 13. Pan open-world camera
    this.primaryMode = {
      pointerId: ev.id,
      mode: { kind: 'pan', lastX: ev.x, lastY: ev.y, lastTime: this.nowMs(), vx: 0, vy: 0 },
    };
  }

  onPointerMove(ev: PointerEventData): void {
    this.pointers.set(ev.id, { x: ev.x, y: ev.y });

    // Multi-touch pinch-to-zoom + 2-finger pan
    if (this.pointers.size >= 2) {
      const pts = Array.from(this.pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      if (this.pinchPrevDist && this.pinchPrevMid && dist > 10) {
        const worldMid = this.screenToIslandWorld(this.pinchPrevMid.x, this.pinchPrevMid.y);
        const nextZ = this.state.camera.zoom * (dist / this.pinchPrevDist);
        zoomCamera(this.state, nextZ, worldMid.x, worldMid.y);
        panCamera(
          this.state,
          (this.pinchPrevMid.x - mid.x) / this.state.camera.zoom,
          (this.pinchPrevMid.y - mid.y) / this.state.camera.zoom
        );
      }
      this.pinchPrevDist = dist;
      this.pinchPrevMid = mid;
      return;
    }

    if (!this.primaryMode || this.primaryMode.pointerId !== ev.id) return;
    const mode = this.primaryMode.mode;
    const w = this.screenToIslandWorld(ev.x, ev.y);

    if (mode.kind === 'cloud') {
      moveCloud(this.state, mode.cloudId, w.x + mode.offsetX, w.y + mode.offsetY);
      return;
    }

    if (mode.kind === 'boulder') {
      const b = this.state.boulders.find((x) => x.id === mode.boulderId);
      if (b) {
        mode.vx = (w.x - mode.lastX) * 28;
        mode.vy = (w.y - mode.lastY) * 28;
        b.x = Math.max(70, Math.min(WORLD_W - 70, w.x));
        b.y = Math.max(70, Math.min(WORLD_H - 70, w.y));
        mode.lastX = w.x;
        mode.lastY = w.y;
      }
      return;
    }

    if (mode.kind === 'trace') {
      if (!mode.moved && Math.hypot(ev.x - mode.startX, ev.y - mode.startY) >= 14) {
        mode.moved = true;
        startTracePath(this.state, mode.dinoId, w);
      } else if (mode.moved) {
        appendTracePoint(this.state, mode.dinoId, w);
      }
      return;
    }

    if (mode.kind === 'pan') {
      const now = this.nowMs();
      const dt = Math.max(0.008, (now - mode.lastTime) / 1000);
      const dxW = (mode.lastX - ev.x) / this.state.camera.zoom;
      const dyW = (mode.lastY - ev.y) / this.state.camera.zoom;
      panCamera(this.state, dxW, dyW);
      mode.vx = dxW / dt;
      mode.vy = dyW / dt;
      mode.lastX = ev.x;
      mode.lastY = ev.y;
      mode.lastTime = now;
    }
  }

  onPointerUp(ev: PointerEventData): void {
    this.pointers.delete(ev.id);
    if (this.pointers.size < 2) {
      this.pinchPrevDist = null;
      this.pinchPrevMid = null;
    }

    if (!this.primaryMode || this.primaryMode.pointerId !== ev.id) return;
    const mode = this.primaryMode.mode;
    this.primaryMode = null;

    if (mode.kind === 'cloud') {
      const c = this.state.clouds.find((x) => x.id === mode.cloudId);
      if (c) c.dragging = false;
      return;
    }
    if (mode.kind === 'boulder') {
      const b = this.state.boulders.find((x) => x.id === mode.boulderId);
      if (b) {
        b.dragging = false;
        pushBoulder(this.state, b.id, mode.vx, mode.vy);
        if (Math.hypot(mode.vx, mode.vy) > 40) soundEngine.playStoneRoll();
      }
      return;
    }
    if (mode.kind === 'trace') {
      finishTracePath(this.state);
      if (!mode.moved) {
        const d = tapDino(this.state, mode.dinoId);
        if (d) {
          soundEngine.playDinoSpeciesCall(d.isBaby ? 'baby' : d.species);
          this.speakDiscovery(d.clipId, d.nameVi, 'essential');
        }
      }
      return;
    }
    if (mode.kind === 'pan') {
      this.state.camera.vx = Math.max(-780, Math.min(780, mode.vx * 0.6));
      this.state.camera.vy = Math.max(-780, Math.min(780, mode.vy * 0.6));
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    // Deep ocean fill covering full tablet ultrawide viewport margins
    ctx.fillStyle =
      this.state.timeOfDay === 'night'
        ? '#243A56'
        : this.state.timeOfDay === 'sunset'
          ? '#526E90'
          : '#5292AE';
    ctx.fillRect(b.left, b.top, b.width, b.height);

    ctx.save();
    ctx.translate(LOGICAL_W * 0.5, LOGICAL_H * 0.5);
    ctx.scale(this.state.camera.zoom, this.state.camera.zoom);
    ctx.translate(-this.state.camera.x, -this.state.camera.y);

    // 1. Pre-baked dual-island terrain canvas
    if (this.terrainCanvas) {
      ctx.drawImage(this.terrainCanvas, 0, 0, WORLD_W, WORLD_H);
    }

    // 2. Animated waterfall, ocean glints, water ripples & footprints
    drawWaterfallAndSwampWaves(ctx, time, this.state.timeOfDay);

    for (const rp of this.state.ripples) {
      if (rp.alpha <= 0.01) continue;
      ctx.save();
      ctx.strokeStyle = `rgba(255,253,247,${rp.alpha.toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const fp of this.state.footprints) {
      if (fp.alpha <= 0.01) continue;
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.angle);
      ctx.globalAlpha = fp.alpha;
      ctx.fillStyle = fp.isTar ? '#262124' : '#73604B';
      ctx.beginPath();
      ctx.ellipse(0, -6 * fp.scale, 6 * fp.scale, 4 * fp.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 6 * fp.scale, 6 * fp.scale, 4 * fp.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Tar pit & volcano
    drawTarPitOverlay(ctx, this.state.tarPit);
    drawVolcanoOverlay(ctx, this.state.volcano, time);

    // 4. Flowers, poops, dropped berries
    for (const fl of this.state.flowers) {
      ctx.save();
      ctx.translate(fl.x, fl.y);
      ctx.scale(fl.bloom, fl.bloom);
      ctx.fillStyle = fl.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FFF3C4';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of this.state.poops) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = '#7D5A3D';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -3, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const f of this.state.foods) {
      ctx.save();
      ctx.fillStyle = f.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,253,247,0.55)';
      ctx.beginPath();
      ctx.arc(f.x - 2.5, f.y - 2.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Fishes & hidden sea creature
    for (const fi of this.state.fishes) drawFishCritter(ctx, fi);
    drawSeaCreature(ctx, this.state.seaCreature);

    // 6. Egg nests, fossil rocks, caves, boulders, mushrooms
    for (const nest of this.state.nests) drawEggNest(ctx, nest, time);
    for (const fr of this.state.fossilRocks) drawFossilRock(ctx, fr);
    for (const ci of [0, 1] as const) {
      const hasInside = this.state.dinos.some((d) => d.state === 'in_cave' && d.caveExitIndex === (ci === 0 ? 1 : 0));
      drawCaveMouth(ctx, ci, hasInside, time);
    }
    for (const bo of this.state.boulders) drawBoulder(ctx, bo);
    for (const m of this.state.mushrooms) drawMushroom(ctx, m);
    drawToadAndCentipede(ctx, this.state.toads, this.state.centipedes);

    // 7. Dotted Montessori trace paths (drawn beneath dinosaurs)
    for (const d of this.state.dinos) drawDottedTracePath(ctx, d, time);

    // 8. Ground dinosaurs sorted by Y for natural overlap
    const groundDinos = this.state.dinos.filter((d) => d.species !== 'ptero').sort((a, b2) => a.y - b2.y);
    for (const d of groundDinos) drawDinoCreature(ctx, d, time);

    // 9. Foliage & trees
    const sortedTrees = [...this.state.trees].sort((a, b2) => a.y - b2.y);
    for (const t of sortedTrees) drawTreeOrBush(ctx, t, time, this.state.timeOfDay);

    // 10. Flying Pteranodons above canopies
    for (const d of this.state.dinos) {
      if (d.species === 'ptero') drawDinoCreature(ctx, d, time);
    }

    // 11. Draggable clouds & rain
    for (const c of this.state.clouds) drawCloudWithRain(ctx, c, time);

    // 12. Soft glowing fireflies at night
    if (this.state.timeOfDay === 'night') {
      ctx.save();
      for (const ff of this.fireflies) {
        const fx = ff.x + Math.sin(time * 0.9 + ff.phase) * 28;
        const fy = ff.y + Math.cos(time * 0.7 + ff.phase) * 22;
        const glow = 0.4 + Math.sin(time * 3.4 + ff.phase) * 0.38;
        ctx.fillStyle = `rgba(255, 232, 138, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();

    // 13. Minimal wooden bottom-right control dock (does NOT overlap chrome buttons!)
    this.renderControlDock(ctx);
  }

  private renderControlDock(ctx: CanvasRenderingContext2D): void {
    drawWoodPanel(ctx, 1038, 642, 222, 60, 26, {
      fill: 'rgba(251, 247, 240, 0.92)',
      shadowOffset: 3,
      depth: 3,
      borderWidth: 2.5,
    });

    const moodGlyph = this.state.timeOfDay === 'morning' ? '☀' : this.state.timeOfDay === 'sunset' ? '◐' : '☾';
    const moodFill =
      this.state.timeOfDay === 'morning'
        ? POK_PALETTE.feltYellow
        : this.state.timeOfDay === 'sunset'
          ? '#F2C7A2'
          : '#C6D4EA';

    const specs: Array<{ x: number; y: number; fill: string; label: string; disabled?: boolean }> = [
      { x: HUD_BTNS[0].x, y: HUD_BTNS[0].y, fill: moodFill, label: moodGlyph },
      { x: HUD_BTNS[1].x, y: HUD_BTNS[1].y, fill: POK_PALETTE.woodLight, label: '−', disabled: this.state.camera.zoom <= MIN_ZOOM + 0.02 },
      { x: HUD_BTNS[2].x, y: HUD_BTNS[2].y, fill: POK_PALETTE.woodLight, label: '+', disabled: this.state.camera.zoom >= MAX_ZOOM - 0.02 },
      { x: HUD_BTNS[3].x, y: HUD_BTNS[3].y, fill: POK_PALETTE.feltSage, label: '◎' },
    ];

    for (const sp of specs) {
      ctx.save();
      ctx.globalAlpha = sp.disabled ? 0.55 : 1;
      ctx.fillStyle = sp.fill;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawCrispText(ctx, sp.label, sp.x, sp.y + 1, {
        size: 20,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
      ctx.restore();
    }
  }
}

export { CAVE_PAIR };
