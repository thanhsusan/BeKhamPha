import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText } from '../graphics/uiKit';
import { POK_PALETTE, RoomMood, drawWoodPanel } from '../graphics/pokArt';
import {
  bakeIslandTerrainCanvas,
  drawAtmosphericGlow,
  drawBeachCrabsAndStarfish,
  drawBoulder,
  drawButterflies,
  drawCampfire,
  drawCaveMouth,
  drawCloudWithRain,
  drawCoralReef,
  drawCrystalCluster,
  drawDinoCreature,
  drawDottedTracePath,
  drawDragonfly,
  drawDriftwood,
  drawEggNest,
  drawFishCritter,
  drawFossilRock,
  drawGeyser,
  drawGiantBloom,
  drawHollowLog,
  drawJellyfish,
  drawMantaRay,
  drawMushroom,
  drawPearlClam,
  drawSeaCreature,
  drawSeaTurtle,
  drawStoneTotem,
  drawTarPitOverlay,
  drawToadAndCentipede,
  drawTreeOrBush,
  drawVolcanoOverlay,
  drawWaterfallAndSwampWaves,
  drawWeatherZones,
  drawWhirlpool,
} from '../graphics/dinoArt';
import {
  CAVE_PAIR,
  CRYSTAL_POOL_CENTER,
  DinoIslandState,
  MAX_ZOOM,
  MIN_ZOOM,
  SEA_BAY_CENTER,
  SOUTH_ISLAND_CENTER,
  VolcanoEruptionStyle,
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
  pushDriftwood,
  shakeTree,
  startTracePath,
  stepDinoIsland,
  tapBeachCrab,
  tapCampfire,
  tapCentipede,
  tapCoralReef,
  tapCrystalCluster,
  tapDino,
  tapDragonfly,
  tapEggNest,
  tapFossilRock,
  tapGeyser,
  tapGiantBloom,
  tapHollowLog,
  tapJellyfish,
  tapMantaRay,
  tapMushroom,
  tapPearlClam,
  tapSeaTurtle,
  tapStarfish,
  tapStoneTotem,
  tapTarBone,
  tapToad,
  tapWhirlpool,
  toggleWeatherZone,
  triggerSeaCreature,
  triggerVolcanoEruption,
  zoomCamera,
} from '../toys/dinoIslandLogic';

type ActivePointerMode =
  | { kind: 'pan'; lastX: number; lastY: number; lastTime: number; vx: number; vy: number }
  | { kind: 'trace'; dinoId: number; startX: number; startY: number; moved: boolean }
  | { kind: 'boulder'; boulderId: number; lastX: number; lastY: number; vx: number; vy: number }
  | { kind: 'driftwood'; woodId: number; lastX: number; lastY: number; vx: number; vy: number }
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

  private fireflies = Array.from({ length: 38 }, (_, i) => ({
    x: 420 + ((i * 211) % 2140),
    y: 440 + ((i * 157) % 1820),
    phase: i * 1.13,
  }));

  private triggerVolcanoFeedback(style: VolcanoEruptionStyle, sx: number, sy: number): void {
    soundEngine.playVolcanoFun(style);
    if (style === 'lava_fountain') {
      this.app.particles.emitChimeRing(sx, sy, '#F28E3A');
      this.speakDiscovery('dino_volcano_lava', 'Ù ù bùm! Núi lửa phun dung nham ấm rồi nè!');
    } else if (style === 'bubble_party') {
      this.app.particles.emitFoam(sx, sy - 16, 10);
      this.speakDiscovery('dino_volcano_bubbles', 'Bụp bụp bụp! Ôi, núi lửa phun toàn bong bóng xà phòng dễ thương quá!');
    } else if (style === 'confetti_fireworks') {
      this.app.particles.burstStars(sx, sy - 12, 16);
      this.speakDiscovery('dino_volcano_fireworks', 'Đoàng! Pháo hoa giấy rực rỡ nổ trên núi lửa vui quá trời!');
    } else if (style === 'fruit_rain') {
      this.app.particles.emitChimeRing(sx, sy, '#EC8F6A');
      this.speakDiscovery('dino_volcano_fruit', 'Rào rào! Mưa trái cây ngọt rơi từ núi lửa cho các bạn khủng long ăn nè!');
    } else if (style === 'music_notes') {
      this.app.particles.emitNote(sx, sy - 14, '#9B89C0');
      this.app.particles.emitNote(sx + 18, sy - 22, '#F2C14E');
      this.speakDiscovery('dino_volcano_music', 'Tùng tùng tùng! Núi lửa đang hát vang nốt nhạc vui nhộn kìa!');
    } else {
      this.app.particles.emitFoam(sx, sy - 18, 9);
      this.speakDiscovery('dino_volcano_sneeze', 'Hắt xì! Núi lửa hắt hơi ra toàn bông tuyết lấp lánh rồi nè!');
    }
  }

  setInitialCameraPreset(preset: string): void {
    if (preset === 'overview') {
      this.state.camera.x = 1520;
      this.state.camera.y = 1320;
      this.state.camera.zoom = 0.46;
      toggleWeatherZone(this.state, 'south_blossom');
      const wz = this.state.weatherZones.find((w) => w.id === 'south_blossom');
      if (wz) wz.intensity = 0.85;
    } else if (preset === 'south') {
      this.state.camera.x = SOUTH_ISLAND_CENTER.x;
      this.state.camera.y = SOUTH_ISLAND_CENTER.y - 40;
      this.state.camera.zoom = 0.84;
      toggleWeatherZone(this.state, 'south_blossom');
      const wz = this.state.weatherZones.find((w) => w.id === 'south_blossom');
      if (wz) wz.intensity = 0.9;
      for (const cc of this.state.crystalClusters) cc.glow = 0.9;
    } else if (preset === 'volcano_bubbles') {
      this.state.camera.x = 700;
      this.state.camera.y = 580;
      this.state.camera.zoom = 1.05;
      triggerVolcanoEruption(this.state, 'bubble_party');
      for (let i = 0; i < 14; i++) stepDinoIsland(this.state, 0.03);
    } else if (preset === 'volcano_fireworks') {
      this.state.camera.x = 700;
      this.state.camera.y = 580;
      this.state.camera.zoom = 1.05;
      triggerVolcanoEruption(this.state, 'confetti_fireworks');
      for (let i = 0; i < 14; i++) stepDinoIsland(this.state, 0.03);
    } else if (preset === 'volcano_music') {
      this.state.camera.x = 700;
      this.state.camera.y = 580;
      this.state.camera.zoom = 1.05;
      triggerVolcanoEruption(this.state, 'music_notes');
      for (let i = 0; i < 14; i++) stepDinoIsland(this.state, 0.03);
    } else if (preset === 'volcano_snow') {
      this.state.camera.x = 700;
      this.state.camera.y = 580;
      this.state.camera.zoom = 1.05;
      triggerVolcanoEruption(this.state, 'snow_crystals');
      for (let i = 0; i < 14; i++) stepDinoIsland(this.state, 0.03);
    } else if (preset === 'west') {
      this.state.camera.x = 860;
      this.state.camera.y = 840;
      this.state.camera.zoom = 0.88;
      toggleWeatherZone(this.state, 'volcano_ash');
    } else if (preset === 'east') {
      this.state.camera.x = 2160;
      this.state.camera.y = 920;
      this.state.camera.zoom = 0.9;
      toggleWeatherZone(this.state, 'swamp_rain');
      const wz = this.state.weatherZones.find((w) => w.id === 'swamp_rain');
      if (wz) {
        wz.intensity = 1;
        wz.rainbowAlpha = 0.92;
      }
    } else if (preset === 'sea') {
      this.state.camera.x = 1800;
      this.state.camera.y = 1280;
      this.state.camera.zoom = 0.82;
      triggerSeaCreature(this.state);
      this.state.seaCreature.emerge = 1.0;
      for (const cl of this.state.pearlClams) {
        cl.open = true;
        cl.openProgress = 1;
      }
    } else if (preset === 'night') {
      this.state.camera.x = 1120;
      this.state.camera.y = 940;
      this.state.camera.zoom = 0.82;
      this.state.timeOfDay = 'night';
      toggleWeatherZone(this.state, 'rock_snow');
      for (const d of this.state.dinos) {
        if (d.path.length === 0) d.state = 'sleeping';
      }
      for (const jf of this.state.jellyfishes) jf.glowBoost = 0.9;
      const cf = this.state.campfires[0];
      if (cf) cf.lit = true;
    }
    clampCamera(this.state);
  }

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

    for (const s of ev.steps) {
      const w = s.isBaby ? 'light' : s.species === 'brachio' || s.species === 'trex' ? 'heavy' : 'medium';
      soundEngine.playDinoStep(w, s.surface);
    }
    for (const e of ev.eaten) {
      soundEngine.playChomp();
      this.app.particles.emitJuice(this.toScreenX(e.x), this.toScreenY(e.y), '#DC7558', 5);
    }
    for (const tb of ev.tarBubbles) {
      if (this.isWorldVisible(tb.x, tb.y) && Math.random() < 0.35) {
        soundEngine.playTarBubble();
      }
    }
    for (const fj of ev.fishJumps) {
      if (this.isWorldVisible(fj.x, fj.y)) soundEngine.playSplash();
    }
    for (const st of ev.steamPuffs) {
      if (this.isWorldVisible(st.x, st.y)) {
        soundEngine.playSizzle();
        this.app.particles.emitSteam(this.toScreenX(st.x), this.toScreenY(st.y), 2);
      }
    }
    if (ev.volcanoErupted) {
      const style = ev.volcanoStyle ?? this.state.volcano.eruptionStyle;
      this.triggerVolcanoFeedback(
        style,
        this.toScreenX(this.state.volcano.x),
        this.toScreenY(this.state.volcano.y)
      );
    }
    for (const cc of ev.crystalChimes) {
      soundEngine.playCrystalHarp(cc.noteIndex);
      if (this.isWorldVisible(cc.x, cc.y)) {
        this.app.particles.emitChimeRing(this.toScreenX(cc.x), this.toScreenY(cc.y), '#8CD8E8');
      }
    }
    for (const sp of ev.lavaSplashes) {
      if (sp.inWater && this.isWorldVisible(sp.x, sp.y)) soundEngine.playSizzle();
    }
    for (const _ce of ev.caveExits) {
      soundEngine.playCaveEcho();
      this.speakDiscovery('dino_cave', 'Ú òa! Bạn khủng long chui hang xuyên qua bên kia núi rồi nè!');
    }
    for (const _bt of ev.boulderCaveTeleport) {
      soundEngine.playCaveEcho();
    }
    for (const ts of ev.tarStucks) {
      soundEngine.playDinoStep('medium', 'tar');
      if (!this.state.tarHintShownForDino.has(ts.dinoId)) {
        this.state.tarHintShownForDino.add(ts.dinoId);
        this.speakDiscovery('dino_tar', 'Ui da, hố nhựa đường dính quá! Con vẽ đường giúp bạn bước ra nha!');
      }
    }
    for (const fr of ev.fossilRevealed) {
      soundEngine.playBellChime(4, 0.25);
      this.app.particles.burstStars(this.toScreenX(fr.x), this.toScreenY(fr.y), 10);
      this.speakDiscovery('dino_fossil', 'Tuyệt quá! Con tìm thấy hóa thạch cổ đại lấp lánh rồi nè!');
    }
    for (const bh of ev.boulderHits) {
      if (bh.kind === 'tree') soundEngine.playLeafRustle();
      else if (bh.kind === 'fossil') soundEngine.playFossilChime(1);
      else if (bh.kind === 'water') soundEngine.playSplash();
      else if (bh.kind === 'boulder') soundEngine.playStoneRoll();
      else if (bh.kind === 'totem') soundEngine.playStoneChime(bh.noteIndex ?? 0);
      else if (bh.kind === 'whirlpool') soundEngine.playWhirlpoolSwirl();
    }
    if (ev.seaEmerged) {
      soundEngine.playSeaCreatureCall();
      this.app.particles.burstHearts(this.toScreenX(SEA_BAY_CENTER.x), this.toScreenY(SEA_BAY_CENTER.y - 40), 5);
      this.speakDiscovery('dino_sea', 'Oa! Bạn khủng long biển ngoi lên chào con kìa!');
    }
    for (const dg of ev.dinoGreetings) {
      this.app.particles.burstHearts(this.toScreenX(dg.x), this.toScreenY(dg.y), 3);
      soundEngine.playPop(1.28);
    }
    for (const mc of ev.mushroomChain) {
      soundEngine.playMushroomBoing();
      this.app.particles.emitNote(this.toScreenX(mc.x), this.toScreenY(mc.y - 10), mc.color);
    }
    for (const g of ev.geyserErupts) {
      soundEngine.playGeyserHiss();
      this.app.particles.emitFoam(this.toScreenX(g.x), this.toScreenY(g.y - 18), 5);
    }
    for (const _cf of ev.campfireLitEvents) {
      soundEngine.playPop(1.0);
    }
    for (const _ce of ev.campfireExtinguished) {
      soundEngine.playSizzle();
    }
    for (const _wp of ev.whirlpoolSwirls) {
      soundEngine.playWhirlpoolSwirl();
    }
    for (const _ls of ev.lightningStrikes) {
      soundEngine.playSoftThunder();
    }
    if (ev.rainbowAppeared) {
      soundEngine.playBellChime(5, 0.2);
      this.speakDiscovery('dino_rainbow', 'Oa! Sau cơn mưa có cầu vồng bảy sắc vắt qua thác nước đẹp quá nè!');
    }
    for (const tc of ev.totemChimes) {
      soundEngine.playStoneChime(tc.noteIndex);
    }
    for (const ld of ev.logDrums) {
      soundEngine.playHollowLogDrum(ld.pitch);
    }
    for (const _cs of ev.crabSnaps) {
      soundEngine.playCrabSnap();
    }
    for (const _sn of ev.snowSneezes) {
      soundEngine.playSneeze();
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

    if (this.pointers.size >= 2) {
      const pts = Array.from(this.pointers.values());
      this.pinchPrevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.pinchPrevMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      if (this.primaryMode?.mode.kind === 'trace') finishTracePath(this.state);
      this.primaryMode = null;
      return;
    }

    // 1. Bottom-right wooden control dock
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

    // 2. Regional weather cluster sky badges!
    for (const wz of this.state.weatherZones) {
      if (Math.hypot(w.x - wz.triggerX, w.y - wz.triggerY) <= 44) {
        const active = toggleWeatherZone(this.state, wz.id);
        if (active) {
          if (wz.id === 'swamp_rain') {
            soundEngine.playRainShower();
            this.speakDiscovery('dino_rain', 'Mưa rào mát quá, cỏ cây hoa lá xanh tươi nở rộ luôn nè!');
          } else if (wz.id === 'rock_snow') {
            soundEngine.playWindGust();
            this.speakDiscovery('dino_snow', 'Lạnh mát quá! Trên đỉnh núi đá có bông tuyết trắng rơi kìa con!');
          } else if (wz.id === 'sea_squall') {
            soundEngine.playSoftThunder();
          } else if (wz.id === 'volcano_ash') {
            soundEngine.playVolcanoRumble();
          } else if (wz.id === 'south_blossom') {
            soundEngine.playWindGust();
            this.speakDiscovery('dino_blossom', 'Ôi, mưa cánh hoa hồng bay khắp Đảo Pha Lê đẹp quá con ơi!');
          } else {
            soundEngine.playWindGust();
          }
          this.app.particles.emitChimeRing(ev.x, ev.y, POK_PALETTE.ochre);
        } else {
          soundEngine.playPop(0.88);
        }
        return;
      }
    }

    // 3. Draggable rain clouds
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

    // 4. Dinosaurs (trace-a-path OR tap)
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

    // 5. Egg nests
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

    // 6. Volcano crater (cycles through 6 fun eruption styles & playful sounds!)
    if (Math.hypot(w.x - this.state.volcano.x, w.y - this.state.volcano.y) <= this.state.volcano.craterR + 28) {
      if (triggerVolcanoEruption(this.state)) {
        this.triggerVolcanoFeedback(this.state.volcano.eruptionStyle, ev.x, ev.y);
      }
      return;
    }

    // 7. Rollable boulders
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

    // 8. Draggable floating ocean driftwoods
    for (const dw of this.state.driftwoods) {
      if (Math.hypot(w.x - dw.x, w.y - dw.y) <= dw.length * 0.55) {
        dw.dragging = true;
        dw.vx = 0;
        dw.vy = 0;
        soundEngine.playSplash();
        this.primaryMode = {
          pointerId: ev.id,
          mode: { kind: 'driftwood', woodId: dw.id, lastX: w.x, lastY: w.y, vx: 0, vy: 0 },
        };
        return;
      }
    }

    // 9. New Land Objects: Geysers, Giant Blooms, Hollow Logs, Stone Totems, Campfires
    for (const g of this.state.geysers) {
      if (Math.hypot(w.x - g.x, w.y - g.y) <= 36 * g.scale) {
        if (tapGeyser(this.state, g.id)) {
          soundEngine.playGeyserHiss();
          this.app.particles.emitFoam(ev.x, ev.y - 16, 6);
          this.speakDiscovery('dino_geyser', 'Phụt! Suối nước nóng phun hơi ấm lên cao quá kìa!');
        }
        return;
      }
    }
    for (const bl of this.state.giantBlooms) {
      if (Math.hypot(w.x - bl.x, w.y - bl.y) <= 34 * bl.scale) {
        tapGiantBloom(this.state, bl.id);
        soundEngine.playPop(1.24);
        this.app.particles.burstStars(ev.x, ev.y, 4);
        return;
      }
    }
    for (const hl of this.state.hollowLogs) {
      if (Math.hypot(w.x - hl.x, w.y - hl.y) <= 44) {
        const res = tapHollowLog(this.state, hl.id);
        if (res.hit) soundEngine.playHollowLogDrum(res.pitch);
        return;
      }
    }
    for (const st of this.state.stoneTotems) {
      if (Math.hypot(w.x - st.x, w.y - st.y + 10) <= 38) {
        const note = tapStoneTotem(this.state, st.id);
        if (note !== null) {
          soundEngine.playStoneChime(note);
          this.app.particles.emitChimeRing(ev.x, ev.y, '#8CD8E8');
        }
        return;
      }
    }
    for (const cc of this.state.crystalClusters) {
      if (Math.hypot(w.x - cc.x, w.y - cc.y + 8) <= 36 * cc.scale) {
        const note = tapCrystalCluster(this.state, cc.id);
        if (note !== null) {
          soundEngine.playCrystalHarp(note);
          this.app.particles.burstStars(ev.x, ev.y - 10, 6);
          this.speakDiscovery('dino_crystal', 'Leng keng! Cụm pha lê phát sáng ngân nga nghe thật hay!');
        }
        return;
      }
    }
    for (const mr of this.state.mantaRays) {
      if (Math.hypot(w.x - mr.x, w.y - mr.y) <= 44 * mr.scale) {
        tapMantaRay(this.state, mr.id);
        soundEngine.playSplash();
        this.app.particles.emitFoam(ev.x, ev.y, 4);
        this.speakDiscovery('dino_manta', 'Bạn cá đuối manta lượn sóng ngoài biển sâu thật là êm!');
        return;
      }
    }
    for (const df of this.state.dragonflies) {
      if (Math.hypot(w.x - df.x, w.y - df.y) <= 28) {
        tapDragonfly(this.state, df.id);
        soundEngine.playDragonflyZip();
        this.app.particles.burstStars(ev.x, ev.y, 3);
        return;
      }
    }
    for (const cf of this.state.campfires) {
      if (Math.hypot(w.x - cf.x, w.y - cf.y) <= 34) {
        const lit = tapCampfire(this.state, cf.id);
        if (lit) {
          soundEngine.playPop(1.02);
          this.app.particles.emitFlame(ev.x, ev.y - 8);
        } else {
          soundEngine.playSizzle();
          this.app.particles.emitSteam(ev.x, ev.y - 8, 3);
        }
        return;
      }
    }

    // 10. New Ocean Objects: Pearl Clams, Sea Turtles, Jellyfishes, Coral Reefs, Crabs, Starfish, Whirlpools
    for (const cl of this.state.pearlClams) {
      if (Math.hypot(w.x - cl.x, w.y - cl.y) <= 34 * cl.scale) {
        const opened = tapPearlClam(this.state, cl.id);
        if (opened) {
          soundEngine.playShellChime();
          this.app.particles.burstStars(ev.x, ev.y - 8, 6);
          this.speakDiscovery('dino_pearl', 'Lấp lánh quá! Con mở được vỏ sò có viên ngọc trai sáng ngời rồi nè!');
        } else {
          soundEngine.playWoodClack(0.5, 1.3);
        }
        return;
      }
    }
    for (const tu of this.state.seaTurtles) {
      if (Math.hypot(w.x - tu.x, w.y - tu.y) <= 34 * tu.scale) {
        tapSeaTurtle(this.state, tu.id);
        soundEngine.playSplash();
        this.speakDiscovery('dino_turtle', 'Bạn rùa biển đang bơi chậm rãi ngoài khơi kìa!');
        return;
      }
    }
    for (const jf of this.state.jellyfishes) {
      if (Math.hypot(w.x - jf.x, w.y - jf.y) <= 32) {
        const note = tapJellyfish(this.state, jf.id);
        if (note !== null) {
          soundEngine.playJellyChime(note);
          this.app.particles.emitNote(ev.x, ev.y - 12, jf.color);
        }
        return;
      }
    }
    for (const cr of this.state.coralReefs) {
      if (Math.hypot(w.x - cr.x, w.y - cr.y) <= 44 * cr.scale) {
        tapCoralReef(this.state, cr.id);
        soundEngine.playBubble();
        this.app.particles.emitFoam(ev.x, ev.y, 4);
        this.speakDiscovery('dino_coral', 'Ôi, rạn san hô đẹp quá! Đàn cá nhỏ đang bơi tung tăng kìa con!');
        return;
      }
    }
    for (const cb of this.state.beachCrabs) {
      if (Math.hypot(w.x - cb.x, w.y - cb.y) <= 28) {
        tapBeachCrab(this.state, cb.id);
        soundEngine.playCrabSnap();
        return;
      }
    }
    for (const sf of this.state.starfishes) {
      if (Math.hypot(w.x - sf.x, w.y - sf.y) <= 26) {
        tapStarfish(this.state, sf.id);
        soundEngine.playPop(1.3);
        return;
      }
    }
    for (const wp of this.state.whirlpools) {
      if (Math.hypot(w.x - wp.x, w.y - wp.y) <= wp.r * 0.9) {
        tapWhirlpool(this.state, wp.id);
        soundEngine.playWhirlpoolSwirl();
        return;
      }
    }

    // 11. Tar bones, Fossils, Mushrooms, Toads, Centipedes, Trees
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
    for (const m of this.state.mushrooms) {
      if (Math.hypot(w.x - m.x, w.y - m.y) <= 32 * m.scale) {
        tapMushroom(this.state, m.id);
        soundEngine.playMushroomBoing();
        this.app.particles.emitNote(ev.x, ev.y - 10, m.color);
        return;
      }
    }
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
    for (const t of this.state.trees) {
      if (Math.hypot(w.x - t.x, w.y - t.y) <= 44 * t.scale) {
        const dropped = shakeTree(this.state, t.id);
        soundEngine.playLeafRustle();
        if (dropped) soundEngine.playPop(1.18);
        return;
      }
    }

    // 12. Hidden sea creature bay ripple
    if (Math.hypot(w.x - SEA_BAY_CENTER.x, w.y - SEA_BAY_CENTER.y) <= 130) {
      if (triggerSeaCreature(this.state)) {
        soundEngine.playSeaCreatureCall();
        this.app.particles.burstHearts(ev.x, ev.y - 24, 5);
        this.speakDiscovery('dino_sea', 'Oa! Bạn khủng long biển ngoi lên chào con kìa!');
      } else {
        soundEngine.playSplash();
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
    if (mode.kind === 'driftwood') {
      const dw = this.state.driftwoods.find((x) => x.id === mode.woodId);
      if (dw) {
        mode.vx = (w.x - mode.lastX) * 22;
        mode.vy = (w.y - mode.lastY) * 22;
        dw.x = Math.max(90, Math.min(WORLD_W - 90, w.x));
        dw.y = Math.max(90, Math.min(WORLD_H - 90, w.y));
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
    if (mode.kind === 'driftwood') {
      const dw = this.state.driftwoods.find((x) => x.id === mode.woodId);
      if (dw) {
        dw.dragging = false;
        pushDriftwood(this.state, dw.id, mode.vx, mode.vy);
        if (Math.hypot(mode.vx, mode.vy) > 40) soundEngine.playSplash();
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
    ctx.fillStyle =
      this.state.timeOfDay === 'night'
        ? '#182840'
        : this.state.timeOfDay === 'sunset'
          ? '#364E70'
          : '#367292';
    ctx.fillRect(b.left, b.top, b.width, b.height);

    ctx.save();
    ctx.translate(LOGICAL_W * 0.5, LOGICAL_H * 0.5);
    ctx.scale(this.state.camera.zoom, this.state.camera.zoom);
    ctx.translate(-this.state.camera.x, -this.state.camera.y);

    // 1. Painterly dual-island terrain canvas
    if (this.terrainCanvas) {
      ctx.drawImage(this.terrainCanvas, 0, 0, WORLD_W, WORLD_H);
    }

    // 2. Ocean ecosystem layer
    for (const cr of this.state.coralReefs) drawCoralReef(ctx, cr, time);
    for (const wp of this.state.whirlpools) drawWhirlpool(ctx, wp);
    for (const cl of this.state.pearlClams) drawPearlClam(ctx, cl, time);
    for (const mr of this.state.mantaRays) drawMantaRay(ctx, mr, time);
    for (const tu of this.state.seaTurtles) drawSeaTurtle(ctx, tu, time);
    for (const jf of this.state.jellyfishes) drawJellyfish(ctx, jf, time, this.state.timeOfDay);
    for (const fi of this.state.fishes) drawFishCritter(ctx, fi);
    for (const dw of this.state.driftwoods) drawDriftwood(ctx, dw);
    drawSeaCreature(ctx, this.state.seaCreature);

    // 3. Waterfall, waves, ripples & footprints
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

    // 4. Tar pit, volcano & hot geysers
    drawTarPitOverlay(ctx, this.state.tarPit);
    drawVolcanoOverlay(ctx, this.state.volcano, time);
    for (const g of this.state.geysers) drawGeyser(ctx, g, time);

    // 5. Land details: flowers, poops, foods, giant blooms, crabs & starfish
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
    for (const bl of this.state.giantBlooms) drawGiantBloom(ctx, bl, time);
    drawBeachCrabsAndStarfish(ctx, this.state.beachCrabs, this.state.starfishes, time);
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
      const r = f.kind === 'coconut' ? 9.5 : 8;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,253,247,0.55)';
      ctx.beginPath();
      ctx.arc(f.x - 2.5, f.y - 2.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Interactive land landmarks
    for (const cf of this.state.campfires) drawCampfire(ctx, cf, time);
    for (const nest of this.state.nests) drawEggNest(ctx, nest, time);
    for (const hl of this.state.hollowLogs) drawHollowLog(ctx, hl, time);
    for (const st of this.state.stoneTotems) drawStoneTotem(ctx, st, time);
    for (const cc of this.state.crystalClusters) drawCrystalCluster(ctx, cc, time, this.state.timeOfDay);
    for (const fr of this.state.fossilRocks) drawFossilRock(ctx, fr);
    for (const ci of [0, 1] as const) {
      const hasInside = this.state.dinos.some((d) => d.state === 'in_cave' && d.caveExitIndex === (ci === 0 ? 1 : 0));
      drawCaveMouth(ctx, ci, hasInside, time);
    }
    for (const bo of this.state.boulders) drawBoulder(ctx, bo);
    for (const m of this.state.mushrooms) drawMushroom(ctx, m);
    drawToadAndCentipede(ctx, this.state.toads, this.state.centipedes);

    // 7. Trace paths & ground dinos
    for (const d of this.state.dinos) drawDottedTracePath(ctx, d, time);
    const groundDinos = this.state.dinos.filter((d) => d.species !== 'ptero').sort((a, b2) => a.y - b2.y);
    for (const d of groundDinos) drawDinoCreature(ctx, d, time);

    // 8. Trees & canopies
    const sortedTrees = [...this.state.trees].sort((a, b2) => a.y - b2.y);
    for (const t of sortedTrees) drawTreeOrBush(ctx, t, time, this.state.timeOfDay);

    // 9. Airborne layer: butterflies, dragonflies, Pteranodons, clouds & regional weather clusters
    drawButterflies(ctx, this.state.butterflies);
    for (const df of this.state.dragonflies) drawDragonfly(ctx, df, time);
    for (const d of this.state.dinos) {
      if (d.species === 'ptero') drawDinoCreature(ctx, d, time);
    }
    for (const c of this.state.clouds) drawCloudWithRain(ctx, c, time);
    drawWeatherZones(ctx, this.state.weatherZones, time);

    // 10. Atmospheric sunset/night glow & fireflies
    drawAtmosphericGlow(ctx, this.state, time);
    if (this.state.timeOfDay === 'night') {
      ctx.save();
      for (const ff of this.fireflies) {
        const fx = ff.x + Math.sin(time * 0.9 + ff.phase) * 28;
        const fy = ff.y + Math.cos(time * 0.7 + ff.phase) * 22;
        const glow = 0.42 + Math.sin(time * 3.4 + ff.phase) * 0.38;
        ctx.fillStyle = `rgba(255, 232, 138, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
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
